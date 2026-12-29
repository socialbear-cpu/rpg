import { expect, test } from '@playwright/test';
import type { Mission, MissionRewardSaveInput, MissionRewardSnapshot, MissionRun } from '@rpg/contracts/http/missions';

const system = 'd2000000-0000-4000-8000-000000000001';
const missionId = 'd5000000-0000-4000-8000-000000000041';
const runId = 'd5000000-0000-4000-8000-000000000042';
const grantId = 'd5000000-0000-4000-8000-000000000043';

test('configures automatic mission rewards and presents the delivered receipt', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  let mission: Mission = {
    id: missionId, revision: 1, title: 'Sinal da fronteira', description: '', kind: 'side', participation: 'individual',
    visibility: 'members', active: true, deadline: null, image_url: null, location_id: null, npc_id: null,
    minimum_level: null, dependencies: [], location_name: null, npc_name: null,
    objectives: [{ title: 'Receber o sinal', source: 'rule_event', key: 'signal', required: 1, targeted: false }],
    completion_mode: 'approval', reward_plan: null,
  };
  let run: MissionRun | undefined;
  let paid: MissionRewardSnapshot | undefined;
  let characterId: string | undefined;
  await page.route('**/owner/game-systems/' + system + '/xp', route => route.fulfill({ json: { sources: [] } }));
  await page.route(new RegExp('/api/v1/(?:owner/)?game-systems/' + system + '/(?:characters/[^/]+/)?missions(?:/|$)'), async route => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    if (method === 'PUT' && pathname.endsWith('/rewards')) {
      const input = route.request().postDataJSON() as MissionRewardSaveInput;
      expect(input).toEqual({ completion_mode: 'automatic', expected_revision: 1, plan: {
        item_id: null, quantity: 0, currency_amount: 7.25, xp_source_id: null, ability_key: null,
      } });
      mission = { ...mission, completion_mode: 'automatic', reward_plan: input.plan, revision: 2 };
      return route.fulfill({ json: { status: 'ok', id: missionId, revision: 2 } });
    }
    if (method === 'POST' && pathname.endsWith('/accept')) {
      characterId = pathname.split('/')[6];
      paid = { ...mission.reward_plan!, currency_name: 'Créditos', item_name: null,
        xp_name: null, xp_type: null, xp_amount: 0, ability_name: null };
      run = { id: runId, mission_id: missionId, state: 'accepted', revision: 1, deadline: null, period: null,
        accepted_at: '2026-12-19T13:00:00Z', participants: [], objectives: mission.objectives.map(o => ({ ...o, progress: 0 })),
        completion_mode: 'automatic', reward_snapshot: paid, reward_blocked: false, reward_grants: [] };
      return route.fulfill({ json: { status: 'ok', run_id: runId, state: 'accepted', revision: 1 } });
    }
    return route.fulfill({ json: { status: 'ok', missions: [mission], runs: run ? [run] : [], options: {} } });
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
  await page.getByRole('button', { name: 'Configurar recompensas' }).click();
  const editor = page.getByRole('dialog', { name: 'Recompensas da missão' });
  await editor.getByRole('combobox', { name: 'Conclusão' }).selectOption('automatic');
  await editor.getByLabel('Moeda principal').fill('7.25');
  await editor.getByRole('button', { name: 'Salvar recompensas', exact: true }).click();
  await expect(editor).toBeHidden();

  await page.goto('/systems/' + system + '/characters');
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Patrulheiro');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Patrulheiro' }).click();
  await expect(page).toHaveURL(/\/home\//);
  const voice = new URL(page.url());
  voice.searchParams.set('mode', 'voice');
  await page.goto(voice.toString());
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await page.getByRole('dialog', { name: 'Ficha do personagem' }).getByText('Missões', { exact: true }).click();
  const log = page.getByRole('region', { name: 'Missões do personagem' });
  await log.getByRole('button', { name: 'Aceitar missão', exact: true }).click();
  await expect(log.getByText('Recompensa prevista · 7,25 Créditos')).toBeVisible();
  run = { ...run!, state: 'completed', revision: 2, objectives: [{ ...run!.objectives[0]!, progress: 1 }],
    reward_grants: [{ id: grantId, character_id: characterId!, character_name: 'Patrulheiro', snapshot: paid!,
      granted_at: '2026-12-19T13:01:00Z' }] };
  await log.getByRole('button', { name: 'Atualizar missões' }).click();
  await expect(log.getByText('Concluída', { exact: true })).toBeVisible();
  await expect(log.getByRole('region', { name: 'Recompensas entregues' }).getByText(/7,25 Créditos/)).toBeVisible();
});
