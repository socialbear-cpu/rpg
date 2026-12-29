import { expect, test } from '@playwright/test';

const profile = {
  user_id: 'd1000000-0000-4000-8000-000000000001', username: 'qa_player',
  username_change_used: false, display_name: 'QA Player', avatar_url: null, banner_url: null,
  status: null, bio: null, interests: [], phone: null,
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
});

for (const width of [360, 1440]) test('profile panel protects edits at ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 820 });
  let writes = 0;
  await page.route('**/api/v1/me/profile', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: profile });
    const patch = route.request().postDataJSON();
    expect(patch.display_name).toBe('Aurora');
    if (++writes === 1) return route.fulfill({ status: 409, json: { error: 'Falha simulada' } });
    return route.fulfill({ json: { ...profile, ...patch } });
  });
  await page.route('**/api/v1/social/profiles/qa_player', route =>
    route.fulfill({ json: { profile, systems: [] } }));
  await page.goto('/profile');
  const open = page.getByRole('button', { name: 'Editar meu perfil' });
  await open.press('Enter');
  const panel = page.getByRole('region', { name: 'Editar meu perfil' });
  await expect(panel.getByRole('heading')).toBeFocused();
  expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const name = panel.getByLabel('Nome público');
  await name.fill('Aurora');
  await name.press('Escape');
  await page.getByRole('button', { name: 'Continuar editando' }).click();
  await expect(name).toHaveValue('Aurora');
  expect(writes).toBe(0);
  const save = panel.getByRole('button', { name: 'Salvar perfil' });
  await save.click();
  await expect(panel.getByRole('alert')).toBeFocused();
  await expect(name).toHaveValue('Aurora');
  await save.click();
  await expect(open).toBeFocused();
  await open.click();
  await expect(name).toHaveValue('Aurora');
  await name.fill('Descartar');
  await panel.getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Descartar alterações', exact: true }).click();
  await expect(open).toBeFocused();
  expect(writes).toBe(2);
});

test('account panel retries loading without sending a confirmation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  let reads = 0;
  await page.route('**/api/v1/me/account', route => {
    expect(route.request().method()).toBe('GET');
    if (++reads === 1) return route.fulfill({ status: 503, json: { error: 'Conta indisponível' } });
    return route.fulfill({ json: { profile, email: 'qa@example.invalid', is_active: true,
      incoming_transfers: [], owned_systems: [] } });
  });
  await page.goto('/account-settings');
  await expect(page.getByRole('alert').filter({ hasText: 'Conta indisponível' })).toBeFocused();
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByLabel('Nome de exibição')).toHaveValue('QA Player');
  expect(reads).toBe(2);
});

test('security panel does not report disabled protection after a failed read', async ({ page }) => {
  await page.route('**/auth/v1/user', route => route.fulfill({ status: 503, json: { message: 'Falha simulada' } }), { times: 1 });
  await page.goto('/security?manage=1');
  const retry = page.getByRole('button', { name: 'Tentar novamente' });
  await expect(retry).toBeVisible();
  await expect(page.locator('.security-card [role=alert]')).toBeFocused();
  await expect(page.getByText('Proteção desativada.', { exact: true })).toHaveCount(0);
  await retry.click();
  await expect(page.getByText('Proteção desativada.', { exact: true })).toBeVisible();
});

test('profile panel retries only the failed username change', async ({ page }) => {
  const patches: unknown[] = [];
  let current = { ...profile };
  await page.route('**/api/v1/me/profile', route => {
    if (route.request().method() === 'PATCH') {
      const patch = route.request().postDataJSON();
      patches.push(patch);
      if (patches.length === 2) return route.fulfill({ status: 409, json: { error: 'Nome ocupado' } });
      current = { ...current, ...patch };
    }
    return route.fulfill({ json: current });
  });
  await page.route(/\/api\/v1\/social\/profiles\/[^/]+$/, route =>
    route.fulfill({ json: { profile: current, systems: [] } }));
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Editar meu perfil' }).click();
  const editor = page.getByRole('region', { name: 'Editar meu perfil' });
  await editor.getByLabel('Nome público').fill('Aurora');
  await editor.getByLabel('Novo @').fill('aurora');
  const save = editor.getByRole('button', { name: 'Salvar perfil' });
  await save.click();
  await expect(editor.getByRole('alert')).toContainText('Dados públicos salvos');
  await editor.getByLabel('Novo @').fill('aurora_2');
  await save.click();
  await expect(editor).toBeHidden();
  expect(patches).toEqual([expect.objectContaining({ display_name: 'Aurora' }), { username: 'aurora' }, { username: 'aurora_2' }]);
});
