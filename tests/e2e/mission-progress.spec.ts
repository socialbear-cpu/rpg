import { expect, test } from '@playwright/test';
import type { Mission, MissionRun, MissionSaveInput } from '@rpg/contracts/http/missions';

const system = 'd2000000-0000-4000-8000-000000000001';
const missionId = 'd5000000-0000-4000-8000-000000000031';
const runId = 'd5000000-0000-4000-8000-000000000032';

test('configures a mission, accepts it and reviews its recorded progress', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  let mission: Mission | undefined;
  let run: MissionRun | undefined;
  await page.route(new RegExp('/api/v1/(?:owner/)?game-systems/' + system + '/(?:characters/[^/]+/)?missions(?:/|$)'), async route => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    if (method === 'PUT') {
      const { expected_revision, ...details } = route.request().postDataJSON() as MissionSaveInput;
      expect(expected_revision).toBe(0);
      expect(details.minimum_level).toBe(1);
      expect(details.objectives).toEqual([{ title: 'Abrir os portões', source: 'rule_event', key: 'gate_opened', required: 1, targeted: false }]);
      mission = { ...details, id: missionId, revision: 1, location_name: null, npc_name: null,
        completion_mode: 'approval', reward_plan: null };
      return route.fulfill({ json: { status: 'ok', id: missionId, revision: 1 } });
    }
    if (method === 'POST' && pathname.endsWith('/accept')) {
      run = { id: runId, mission_id: missionId, state: 'accepted', revision: 1, deadline: null,
        accepted_at: '2026-12-19T13:00:00Z', period: null, participants: [],
        completion_mode: 'approval', reward_snapshot: null, reward_blocked: false, reward_grants: [],
        objectives: mission!.objectives.map(stage => ({ ...stage, progress: 0 })) };
      return route.fulfill({ json: { status: 'ok', run_id: runId, state: run.state, revision: run.revision } });
    }
    if (method === 'POST' && pathname.endsWith('/transitions')) {
      expect(route.request().postDataJSON()).toEqual({ action: 'complete', run_id: runId, expected_revision: 2 });
      run = { ...run!, state: 'completed', revision: 3 };
      return route.fulfill({ json: { status: 'ok', run_id: runId, state: run.state, revision: run.revision } });
    }
    return route.fulfill({ json: { status: 'ok', missions: mission ? [mission] : [], runs: run ? [run] : [],
      options: pathname.includes('/owner/') ? { rule_events: [{ key: 'gate_opened', label: 'Portão aberto' }] } : {} } });
  });

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  const management = '/dashboard/systems/' + system + '/manage#game';
  await page.goto(management);
  await page.getByRole('button', { name: 'Campanha', exact: true }).click();
  await page.getByRole('button', { name: 'Missões', exact: true }).click();
  await page.getByLabel('Nome da missão').fill('Guarda dos portões');
  await page.getByLabel('Nível mínimo').fill('1');
  const stage = page.getByRole('group', { name: 'Etapa 1' });
  await stage.getByLabel('Objetivo', { exact: true }).fill('Abrir os portões');
  await stage.getByRole('combobox', { name: 'Fonte do progresso' }).selectOption('rule_event');
  await stage.getByRole('combobox', { name: 'Gatilho' }).selectOption('gate_opened');
  await page.getByRole('button', { name: 'Salvar missão' }).click();
  await expect(page.getByRole('group', { name: 'Editar missão' })).toBeVisible();

  await page.goto('/systems/' + system + '/characters');
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Guardião');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Guardião' }).click();
  await expect(page).toHaveURL(/\/home\//);
  const voice = new URL(page.url());
  voice.searchParams.set('mode', 'voice');
  await page.goto(voice.toString());
  const sheet = page.getByRole('button', { name: 'Abrir ficha', exact: true });
  await expect(sheet).toHaveCount(1);
  await sheet.click();
  await page.getByRole('dialog', { name: 'Ficha do personagem' }).getByText('Missões', { exact: true }).click();
  const log = page.getByRole('region', { name: 'Missões do personagem' });
  await log.getByRole('button', { name: 'Aceitar missão', exact: true }).click();
  await expect(log.getByText('Aceita', { exact: true })).toBeVisible();
  await expect(log.getByText('0/1', { exact: true })).toBeVisible();
  run = { ...run!, state: 'awaiting_review', revision: 2, objectives: [{ ...run!.objectives[0]!, progress: 1 }] };
  await log.getByRole('button', { name: 'Atualizar missões' }).click();
  await expect(log.getByText('Aguardando aprovação', { exact: true })).toBeVisible();
  await expect(log.getByText('1/1', { exact: true })).toBeVisible();

  await page.goto(management);
  await page.getByRole('button', { name: 'Campanha', exact: true }).click();
  await page.getByRole('button', { name: 'Missões', exact: true }).click();
  await page.getByRole('combobox', { name: 'Missão para editar' }).selectOption(missionId);
  await page.getByRole('combobox', { name: 'Resultado' }).selectOption('complete');
  await page.getByRole('button', { name: 'Registrar resultado' }).click();
  await expect(page.getByText('Concluída', { exact: true })).toBeVisible();
});
