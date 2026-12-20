import { expect, test, type Page } from '@playwright/test';

const system = 'd2000000-0000-4000-8000-000000000001';
const modules = {
  inventory: false, economy: false, store: false, trading: false, experience: false,
  daily_rewards: false, events: true, community: true, resources: false, abilities: false,
  effects: false, npcs: false, combat: true, missions: true,
};
const milestone = { key: 'agreement', label: 'Pacto do cais', choices: [{ key: 'trust', label: 'Confiança' }] };
const levelMilestone = { key: 'rank', label: 'Patente', level: 2, choices: [{ key: 'ranked', label: 'Patrulheira' }] };

async function openEvolution(page: Page) {
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  await record.getByRole('button', { name: 'Evolução', exact: true }).click();
  await expect(record.getByRole('region', { name: 'Experiência do personagem' })).toHaveCount(0);
  await expect(record.getByRole('tab', { name: /Inventário/ })).toHaveCount(0);
  const progression = record.getByRole('region', { name: 'Marcos de evolução' });
  await expect(progression.getByText('Patente', { exact: true })).toHaveCount(0);
  return progression;
}

test('plays and reviews a narrative milestone with XP and economy disabled', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  let status: 'available' | 'pending' | 'granted' = 'available';
  let characterId: string | undefined;
  const xpRequests: string[] = [];
  page.on('request', request => {
    const pathname = new URL(request.url()).pathname;
    if (/\/xp(\/|$)|\/progression\/credits$/.test(pathname)) xpRequests.push(pathname);
  });
  await page.route(/\/api\/v1\/game-systems(?:\?|$)/, async route => {
    const response = await route.fetch();
    const body = await response.json();
    for (const item of body.systems) {
      if (item.id === system) item.modules = modules;
    }
    await route.fulfill({ response, json: body });
  });
  await page.route(`**/api/v1/game-systems/${system}/management`, async route => {
    const response = await route.fetch();
    const body = await response.json();
    body.system.modules = modules;
    await route.fulfill({ response, json: body });
  });
  await page.route(new RegExp(`/api/v1/game-systems/${system}/character-sheet\\?character_id=`), async route => {
    const response = await route.fetch();
    const body = await response.json();
    body.definition.milestones = [milestone, levelMilestone];
    await route.fulfill({ response, json: body });
  });
  await page.route(new RegExp(`/api/v1/game-systems/${system}/characters/[^/]+/milestones(?:/|$)`), async route => {
    characterId = new URL(route.request().url()).pathname.split('/')[6];
    if (route.request().method() === 'POST') {
      expect(route.request().postDataJSON()).toEqual({ choice_key: 'trust' });
      status = 'pending';
      return route.fulfill({ json: { status } });
    }
    return route.fulfill({ json: { entries: [
      { key: milestone.key, status, ...(status === 'available' ? {} : { choice_key: 'trust' }) },
      { key: levelMilestone.key, status: 'locked' },
    ] } });
  });
  await page.route(new RegExp(`/api/v1/owner/game-systems/${system}/progression/milestone-reviews(?:/|$)`), async route => {
    if (route.request().method() === 'POST') {
      expect(new URL(route.request().url()).pathname).toContain(`/${characterId}/agreement`);
      expect(route.request().postDataJSON()).toEqual({ decision: 'granted' });
      status = 'granted';
      return route.fulfill({ json: { status } });
    }
    return route.fulfill({ json: { entries: status === 'pending' ? [{
      character_id: characterId, character_name: 'Vigia', milestone_key: milestone.key,
      milestone_label: milestone.label, choice_label: 'Confiança',
    }] : [] } });
  });

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Vigia');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Vigia' }).click();
  await expect(page).toHaveURL(/\/home\//);
  const home = new URL(page.url());
  home.searchParams.set('mode', 'voice');
  await page.goto(home.toString());
  let progression = await openEvolution(page);
  await progression.getByLabel('Escolha para Pacto do cais').selectOption('trust');
  await progression.getByRole('button', { name: 'Solicitar aprovação' }).click();
  await expect(progression.getByText('Em análise · Marco narrativo')).toBeVisible();

  await page.goto(`/dashboard/systems/${system}/manage#game`);
  await page.getByText('Revisão de marcos', { exact: true }).click();
  await page.getByRole('button', { name: 'Aprovar Pacto do cais' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Marco aprovado.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Experiência', exact: true })).toHaveCount(0);
  await expect(page.getByText('Crédito manual de pontos', { exact: true })).toHaveCount(0);

  await page.goto(home.toString());
  progression = await openEvolution(page);
  await expect(progression.getByText('Concedido · Marco narrativo')).toBeVisible();
  expect(xpRequests).toEqual([]);
});
