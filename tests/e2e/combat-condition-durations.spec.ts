import { expect, test } from '@playwright/test';
import type { RoomEncounterCommand, RoomEncounterState } from '@rpg/contracts/http/encounters';
import type { CharacterEffects } from '@rpg/contracts/http/sheets';

const system = 'd2000000-0000-4000-8000-000000000001';
const table = 'd3000000-0000-4000-8000-000000000003';
const encounterId = 'd5000000-0000-4000-8000-000000000001';
const timestamp = '2026-12-18T10:00:00Z';

test('publishes combat durations and shows expiration after advances and a replay', async ({ page, request }) => {
  test.setTimeout(60_000);
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  const dashboardGear = page.locator('.worlds-manage svg use').first();
  await expect.poll(() => dashboardGear.evaluate(element => (element as SVGUseElement).getBBox().width)).toBeGreaterThan(0);
  await page.goto(`/dashboard/systems/${system}/manage#sheet`);
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', {name:'Efeitos e condições da ficha', exact: true }).click();
  for (const [name, unit, count] of [['Guarda', 'turn', 2], ['Fôlego', 'round', 1]] as const) {
    await editor.getByRole('button', { name: 'Adicionar condição' }).click();
    const effect = editor.getByRole('group', { name: 'Nova condição', exact: true });
    await effect.getByLabel('Duração da condição').selectOption(unit);
    await effect.getByLabel(unit === 'turn' ? 'Quantidade de turnos' : 'Quantidade de rodadas').fill(String(count));
    await effect.getByLabel('Nome da condição').fill(name);
  }
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Guardião');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Guardião' }).click();
  await expect(page).toHaveURL(/\/home\//);
  const voicePage = new URL(page.url());
  const character = voicePage.pathname.split('/').at(-1)!;
  voicePage.searchParams.set('mode', 'voice');
  voicePage.searchParams.set('tableId', table);

  // The PostgreSQL suite exercises the transitions. This fixture couples the
  // browser's encounter and sheet responses without changing the test provider.
  const remaining = new Map<string, number>();
  await page.route(new RegExp(`/characters/${character}/effects(?:/[^/?]+)?$`), async route => {
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    const state = await response.json() as CharacterEffects;
    if (route.request().method() === 'PATCH') {
      const key = new URL(route.request().url()).pathname.split('/').at(-1)!;
      const effect = state.effects.find(entry => entry.key === key)!;
      if (effect.active && effect.combat_duration) remaining.set(key, effect.combat_duration.count);
    }
    const effects = state.effects.map(effect => {
      const count = remaining.get(effect.key);
      return count === undefined ? effect : { ...effect, active: count > 0, remaining_steps: count || null };
    });
    await route.fulfill({ response, json: { ...state, effects } });
  });
  const encounter: NonNullable<RoomEncounterState['encounter']> = {
    id: encounterId, title: 'Duração em combate', status: 'active', revision: 1, started_at: timestamp, ended_at: null,
    combat: { mode: 'turns', initiative: 'none', round: 0, turn: 0, active_character_id: null },
    participants: [{ character_id: character, character_name: 'Guardião', joined_at: timestamp }], history: [],
  };
  const receipts = new Set<string>();
  const commands: Extract<RoomEncounterCommand, { action: 'advance_combat' }>[] = [];
  const encounterPath = `/api/v1/game-systems/${system}/rooms/${table}/encounter`;
  await page.route(`**${encounterPath}`, async route => {
    if (route.request().method() === 'POST') {
      const command = route.request().postDataJSON() as (typeof commands)[number];
      expect(command.action).toBe('advance_combat');
      commands.push(command);
      if (!receipts.has(command.request_id)) {
        expect(command.expected_revision).toBe(encounter.revision);
        receipts.add(command.request_id);
        if (encounter.combat!.round) {
          for (const [key, count] of remaining) if (count > 0) remaining.set(key, count - 1);
        }
        encounter.revision++;
        encounter.combat!.round++;
        encounter.combat!.turn = 1;
        encounter.combat!.active_character_id = character;
      }
    }
    await route.fulfill({ json: { can_manage: true, room_open: true, candidates: [], encounter } });
  });
  await page.goto(voicePage.href);
  const dialog = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const condition = (name: string) => dialog.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
  const openSheet = () => page.getByRole('button', { name: 'Abrir ficha', exact: true }).click();
  const closeSheet = () => dialog.getByRole('button', { name: 'Fechar', exact: true }).click();
  await openSheet();
  await condition('Guarda').getByRole('button', { name: 'Aplicar Guarda' }).click();
  await expect(condition('Guarda').getByText('Turnos restantes: 2')).toBeVisible();
  await condition('Fôlego').getByRole('button', { name: 'Aplicar Fôlego' }).click();
  await expect(condition('Fôlego').getByText('Rodadas restantes: 1')).toBeVisible();
  await closeSheet();
  await page.getByText('Encontro', { exact: true }).click();
  const advance = page.getByRole('button', { name: 'Avançar turno' });
  await advance.click();
  await expect(page.getByText('Rodada 1 · Turno 1 · Guardião')).toBeVisible();
  await openSheet();
  await expect(condition('Guarda').getByText('Turnos restantes: 2')).toBeVisible();
  await expect(condition('Fôlego').getByText('Rodadas restantes: 1')).toBeVisible();
  await closeSheet();
  await advance.click();
  await expect(page.getByText('Rodada 2 · Turno 1 · Guardião')).toBeVisible();
  const replay = await page.evaluate(async ({ path, command }) => {
    const response = await fetch(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command),
    });
    return response.json();
  }, { path: encounterPath, command: commands[1] });
  expect(replay.encounter.combat.round).toBe(2);
  await openSheet();
  await expect(condition('Guarda').getByText('Turnos restantes: 1')).toBeVisible();
  await expect(condition('Fôlego').getByText('Inativa', { exact: true })).toBeVisible();
  await closeSheet();
  await advance.click();
  await expect(page.getByText('Rodada 3 · Turno 1 · Guardião')).toBeVisible();
  await openSheet();
  await expect(condition('Guarda').getByText('Inativa', { exact: true })).toBeVisible();
});
