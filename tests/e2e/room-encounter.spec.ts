import { expect, test } from '@playwright/test';
import type { RoomEncounterCommand, RoomEncounterState } from '@rpg/contracts/http/encounters';

const system = 'd2000000-0000-4000-8000-000000000001';
const table = 'd3000000-0000-4000-8000-000000000003';
const character = 'd3000000-0000-4000-8000-000000000004';
const encounterId = 'd5000000-0000-4000-8000-000000000001';
const timestamp = '2026-12-18T10:00:00Z';
const ally = { character_id: character, character_name: 'Aliada da mesa' };

test('manages a room encounter from the voice table', async ({ page, request }) => {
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
        history: [{ action: 'start', revision: 1, recorded_at: timestamp, character_name: null }],
      };
      state.candidates = [ally];
      return route.fulfill({ status: 201, json: state });
    }
    const encounter = state.encounter!;
    if (command.action === 'add_participant') {
      encounter.participants.push({ ...ally, joined_at: timestamp });
      state.candidates = [];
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
  await page.goto(page.url() + `?mode=voice&tableId=${table}`);
  await expect(page.getByRole('heading', { name: 'Mesa de voz sintética' })).toBeVisible();
  const icon = page.locator('svg.ui-icon use').first();
  await expect.poll(() => icon.evaluate((element: SVGUseElement) => element.getBBox().width)).toBeGreaterThan(0);
  await page.getByText('Encontro', { exact: true }).click();
  const panel = page.locator('.room-encounter');
  await panel.getByLabel('Nome do encontro').fill('Portão da floresta');
  await panel.getByRole('button', { name: 'Iniciar', exact: true }).click();
  await expect(panel.getByRole('heading', { name: 'Portão da floresta' })).toBeVisible();
  await panel.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Remover Aliada da mesa' })).toBeVisible();
  await panel.getByRole('button', { name: 'Pausar', exact: true }).click();
  await expect(panel.getByText('Pausado', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Encerrar', exact: true }).click();
  await expect(panel.getByText('Encerrado', { exact: true })).toBeVisible();
  await panel.getByText('Histórico do encontro', { exact: true }).click();
  await expect(panel.getByRole('list', { name: '' }).last().getByRole('listitem')).toHaveCount(4);
  expect(commands).toEqual([
    { action: 'start', title: 'Portão da floresta' },
    { action: 'add_participant', encounter_id: encounterId, expected_revision: 1, character_id: character },
    { action: 'pause', encounter_id: encounterId, expected_revision: 2 },
    { action: 'end', encounter_id: encounterId, expected_revision: 3 },
  ]);
});
