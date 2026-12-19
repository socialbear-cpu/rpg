import { expect, test } from '@playwright/test';
import type { RoomEncounterCommand, RoomEncounterState } from '@rpg/contracts/http/encounters';

const system = 'd2000000-0000-4000-8000-000000000001';
const table = 'd3000000-0000-4000-8000-000000000003';
const character = 'd3000000-0000-4000-8000-000000000004';
const encounterId = 'd5000000-0000-4000-8000-000000000001';
const timestamp = '2026-12-18T10:00:00Z';
const ally = { character_id: character, character_name: 'Aliada da mesa' };
const hero = { character_id: 'd3000000-0000-4000-8000-000000000005', character_name: 'Herói da mesa' };

test('manages an encounter and advances a full round from the voice table', async ({ page, request }) => {
  test.setTimeout(45_000);
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Mestre da mesa');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Mestre da mesa' }).click();
  await expect(page).toHaveURL(/\/home\//);

  const state: RoomEncounterState = { can_manage: true, room_open: true, candidates: [], encounter: null };
  const commands: RoomEncounterCommand[] = [];
  await page.route(`**/api/v1/game-systems/${system}/rooms/${table}/encounter`, async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: state });
    const command = route.request().postDataJSON() as RoomEncounterCommand;
    commands.push(command);
    if (command.action === 'start') {
      state.encounter = {
        id: encounterId, title: command.title, status: 'active', revision: 1,
        started_at: timestamp, ended_at: null, participants: [],
        combat: { mode: 'free', initiative: 'none', round: 0, turn: 0, active_character_id: null },
        history: [{ action: 'start', revision: 1, recorded_at: timestamp, character_name: null }],
      };
      state.candidates = [ally, hero];
      return route.fulfill({ status: 201, json: state });
    }
    const encounter = state.encounter!;
    const combat = encounter.combat!;
    if (command.action === 'configure_combat') {
      combat.mode = command.mode;
      combat.initiative = command.initiative;
    }
    if (command.action === 'add_participant') {
      const selected = state.candidates.find(candidate => candidate.character_id === command.character_id)!;
      encounter.participants.push({ ...selected, joined_at: timestamp });
      state.candidates = state.candidates.filter(candidate => candidate !== selected);
    }
    if (command.action === 'advance_combat') {
      if (combat.turn === 0 || combat.turn === encounter.participants.length) {
        combat.round += 1;
        combat.turn = 1;
      } else {
        combat.turn += 1;
      }
      combat.active_character_id = encounter.participants[combat.turn - 1]!.character_id;
    }
    if (command.action === 'pause') encounter.status = 'paused';
    if (command.action === 'end') {
      encounter.status = 'ended';
      encounter.ended_at = timestamp;
    }
    encounter.revision += 1;
    encounter.history.unshift({
      action: command.action, revision: encounter.revision, recorded_at: timestamp,
      character_name: command.action === 'add_participant' ? ally.character_name : null,
    });
    return route.fulfill({ json: state });
  });
  const voicePage = new URL(page.url());
  voicePage.searchParams.set('mode', 'voice');
  voicePage.searchParams.set('tableId', table);
  await page.goto(voicePage.href);
  await expect(page.getByRole('heading', { name: 'Mesa de voz sintética' })).toBeVisible();
  const icon = page.locator('svg.ui-icon use').first();
  await expect.poll(() => icon.evaluate((element: SVGUseElement) => element.getBBox().width)).toBeGreaterThan(0);
  await page.getByText('Encontro', { exact: true }).click();
  const panel = page.locator('.room-encounter');
  await panel.getByLabel('Nome do encontro').fill('Portão da floresta');
  await panel.getByRole('button', { name: 'Iniciar', exact: true }).click();
  await expect(panel.getByRole('heading', { name: 'Portão da floresta' })).toBeVisible();
  await panel.getByLabel('Modo de combate').selectOption({ label: 'Turnos sem iniciativa' });
  await panel.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Remover Aliada da mesa' })).toBeVisible();
  await panel.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Remover Herói da mesa' })).toBeVisible();
  for (const text of ['Rodada 1 · Turno 1 · Aliada da mesa', 'Rodada 1 · Turno 2 · Herói da mesa', 'Rodada 2 · Turno 1 · Aliada da mesa']) {
    await panel.getByRole('button', { name: 'Avançar turno' }).click();
    await expect(panel.getByText(text, { exact: true })).toBeVisible();
  }
  const reconnect = page.waitForResponse(response =>
    response.url().endsWith(`/rooms/${table}/encounter`) && response.request().method() === 'GET');
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await reconnect;
  await panel.getByRole('button', { name: 'Pausar', exact: true }).click();
  await expect(panel.getByText('Pausado', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Encerrar', exact: true }).click();
  await expect(panel.getByText('Encerrado', { exact: true })).toBeVisible();
  await panel.getByText('Histórico do encontro', { exact: true }).click();
  await expect(panel.getByRole('list', { name: '' }).last().getByRole('listitem')).toHaveCount(9);
  expect(commands).toEqual([
    { action: 'start', title: 'Portão da floresta' },
    { action: 'configure_combat', encounter_id: encounterId, expected_revision: 1, mode: 'turns', initiative: 'none' },
    { action: 'add_participant', encounter_id: encounterId, expected_revision: 2, character_id: character },
    { action: 'add_participant', encounter_id: encounterId, expected_revision: 3, character_id: hero.character_id },
    { action: 'advance_combat', encounter_id: encounterId, expected_revision: 4, request_id: expect.any(String) },
    { action: 'advance_combat', encounter_id: encounterId, expected_revision: 5, request_id: expect.any(String) },
    { action: 'advance_combat', encounter_id: encounterId, expected_revision: 6, request_id: expect.any(String) },
    { action: 'pause', encounter_id: encounterId, expected_revision: 7 },
    { action: 'end', encounter_id: encounterId, expected_revision: 8 },
  ]);
});
