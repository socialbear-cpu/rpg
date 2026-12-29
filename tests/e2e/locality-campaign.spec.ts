import { expect, test } from '@playwright/test';
import type { Mission, MissionRun, MissionSaveInput } from '@rpg/contracts/http/missions';

const system = 'd2000000-0000-4000-8000-000000000001';
const camp = 'd3000000-0000-4000-8000-000000000001';
const session = 'd5000000-0000-4000-8000-000000000141';
const missionId = 'd5000000-0000-4000-8000-000000000142';
const runId = 'd5000000-0000-4000-8000-000000000143';
const campName = 'Acampamento da fronteira';
const sessionName = 'Conselho da expedição';
const missionName = 'Acender o sinal';

test('configures a session mission and accepts it from the locality map', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  let mission: Mission = {
    id: missionId, revision: 1, title: missionName, description: '', kind: 'side', participation: 'individual',
    visibility: 'members', active: true, deadline: null, image_url: null, location_id: null, npc_id: null,
    minimum_level: null, dependencies: [], location_name: null, npc_name: null, completion_mode: 'approval', reward_plan: null,
    objectives: [{ title: 'Acenda o sinal', source: 'rule_event', key: 'signal', required: 1, targeted: false }],
  };
  let run: MissionRun | undefined;
  const base = '/api/v1/(?:owner/)?game-systems/' + system;
  await page.route(new RegExp(base + '/(?:characters/[^/]+/)?missions(?:/|$)'), async route => {
    const method = route.request().method();
    if (method === 'PUT') {
      const { id, expected_revision, ...fields } = route.request().postDataJSON() as MissionSaveInput;
      expect({ id, expected_revision }).toEqual({ id: missionId, expected_revision: 1 });
      expect(fields).toMatchObject({ location_id: camp, session_id: session, require_locality: true });
      mission = { ...mission, ...fields, revision: 2, location_name: campName, session_name: sessionName };
      return route.fulfill({ json: { status: 'ok', id: missionId, revision: 2 } });
    }
    if (method === 'POST') {
      expect(new URL(route.request().url()).pathname.endsWith('/' + missionId + '/accept')).toBe(true);
      run = { id: runId, mission_id: missionId, state: 'accepted', revision: 1, deadline: null, period: null,
        accepted_at: '2026-12-19T13:00:00Z', participants: [], objectives: mission.objectives.map(objective => ({ ...objective, progress: 0 })),
        completion_mode: 'approval', reward_snapshot: null, reward_blocked: false, reward_grants: [] };
      return route.fulfill({ json: { status: 'ok', run_id: runId, revision: 1, state: 'accepted' } });
    }
    return route.fulfill({ json: { status: 'ok', missions: [mission], runs: run ? [run] : [],
      options: { locations: [{ id: camp, name: campName }], sessions: [{ id: session, name: sessionName }],
        rule_events: [{ key: 'signal', label: 'Sinal aceso' }] } } });
  });
  await page.route(new RegExp(base + '/characters/[^/]+/lobby$'), route =>
    route.fulfill({ json: { can_manage: false, rooms: [], messages: [] } }));
  await page.route(new RegExp(base + '/characters/[^/]+/locality-navigation$'), route =>
    route.fulfill({ json: { status: 'ok', rooms: [{
      id: camp, name: campName, parent_id: null, secret: null, minimum_level: null, entry_mode: 'free',
      entry_status: 'ok', map_x: 50, map_y: 50, connections: [], revision: 1, archived: false,
    }], current_room_id: camp } }));
  await page.route(new RegExp(base + '/characters/[^/]+/locality-navigation/rooms/' + camp + '/content'), route => {
    const filter = new URL(route.request().url()).searchParams.get('session');
    return route.fulfill({ json: {
      status: 'ok', sessions: [{ id: session, name: sessionName }], npcs: [{ id: camp, name: 'Sentinela' }],
      shops: [{ id: camp, name: 'Tenda de suprimentos' }], encounters: [],
      missions: filter === session ? [{ id: missionId, name: missionName }] : [],
    } });
  });

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/dashboard/systems/' + system + '/manage#game');
  await page.getByRole('button', { name: 'Campanha', exact: true }).click();
  await page.getByRole('button', { name: 'Missões', exact: true }).click();
  await page.getByRole('combobox', { name: 'Missão para editar' }).selectOption(missionId);
  await page.getByRole('combobox', { name: 'Chat', exact: true }).selectOption(camp);
  await page.getByRole('combobox', { name: 'Sessão da missão' }).selectOption(session);
  await page.getByLabel('Exigir o chat para o progresso').check();
  const saved = page.waitForResponse(response => response.url().endsWith('/missions') && response.request().method() === 'PUT');
  await page.getByRole('button', { name: 'Salvar missão', exact: true }).click();
  expect((await saved).ok()).toBe(true);

  await page.goto('/systems/' + system + '/characters');
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Batedora');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Batedora' }).click();
  await page.getByRole('button', { name: 'Mapa de chats', exact: true }).click();
  const map = page.getByRole('dialog', { name: 'Mapa de chats' });
  await map.getByText('Conteúdo do chat', { exact: true }).click();
  await expect(map.getByText('Sentinela', { exact: true })).toBeVisible();
  await expect(map.getByText('Tenda de suprimentos', { exact: true })).toBeVisible();
  await map.getByRole('combobox', { name: 'Sessão no chat' }).selectOption(session);
  await map.getByRole('button', { name: missionName, exact: true }).click();
  const ledger = map.getByRole('region', { name: 'Missões do personagem' });
  await expect(ledger.getByText('Sessão · ' + sessionName)).toBeVisible();
  await expect(ledger.getByText('O progresso exige chegar ao chat da missão.')).toBeVisible();
  await ledger.getByRole('button', { name: 'Aceitar missão', exact: true }).click();
  await expect(ledger.getByText('Aceita', { exact: true })).toBeVisible();
});
