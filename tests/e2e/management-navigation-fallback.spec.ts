import { test, expect, type Page } from '@playwright/test';

async function openManagement(page: Page, systemName = 'Órbita de Aço') {
  await page.getByRole('button', { name: `Gerenciar ${systemName}`, exact: true }).click();
  await expect(page).toHaveURL(/manage#overview$/);
}

test.beforeEach(async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined, configurable: true }));
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
});

test('fallback protects a direct hash change and preserves the draft on failed save', async ({ page }) => {
  await openManagement(page);
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toBeVisible();
  await page.getByLabel('Nome do sistema', { exact: true }).fill('Rascunho sem Navigation API');
  await page.evaluate(() => { location.hash = '#events'; });
  const dialog = page.getByRole('dialog', { name: 'Alterações não salvas' });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/#overview$/);
  await page.route('**/api/v1/game-systems/*', route => route.request().method() === 'PUT'
    ? route.fulfill({ status: 500, json: { error: 'Falha de teste' } }) : route.continue());
  await dialog.getByRole('button', { name: 'Salvar e continuar' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/#overview$/);
  await dialog.getByRole('button', { name: 'Permanecer na página' }).click();
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toHaveValue('Rascunho sem Navigation API');
  await page.evaluate(() => { location.hash = '#events'; });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Descartar alterações' }).click();
  await expect(page).toHaveURL(/#events$/);
  await expect(page.getByRole('heading', { name: 'Eventos', exact: true })).toBeVisible();
});

test('fallback protects back to the dashboard and retains forward navigation', async ({ page }) => {
  await page.getByRole('button', { name: 'Gerenciar Órbita de Aço', exact: true }).click();
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toBeVisible();
  await page.getByLabel('Nome do sistema', { exact: true }).fill('Preservar histórico');
  await expect(page.getByText('Alterações não salvas. Salve antes de trocar de seção.')).toBeVisible();
  await page.evaluate(() => history.back());
  const dialog = page.getByRole('dialog', { name: 'Alterações não salvas' });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/manage#overview$/);
  await dialog.getByRole('button', { name: 'Permanecer na página' }).click();
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toHaveValue('Preservar histórico');
  await page.evaluate(() => history.back());
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Descartar alterações' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goForward();
  await expect(page).toHaveURL(/manage#overview$/);
  await expect(page.getByRole('heading', { name: 'Visão geral', exact: true })).toBeVisible();
});

test('fallback preserves indexed section history when staying and discarding', async ({ page }) => {
  await openManagement(page);
  await page.getByRole('button', { name: 'Comunidade', exact: true }).click();
  await page.getByRole('button', { name: 'Visão geral', exact: true }).click();
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toBeVisible();
  await page.getByLabel('Nome do sistema', { exact: true }).fill('Manter seção');
  const dialog = page.getByRole('dialog', { name: 'Alterações não salvas' });
  await page.evaluate(() => history.back());
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/#overview$/);
  await dialog.getByRole('button', { name: 'Permanecer na página' }).click();
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toHaveValue('Manter seção');
  await page.evaluate(() => history.back());
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Descartar alterações' }).click();
  await expect(page).toHaveURL(/#community$/);
  await page.goForward();
  await expect(page).toHaveURL(/#overview$/);
  await expect(page.getByRole('heading', { name: 'Visão geral', exact: true })).toBeVisible();
});

test('fallback saves before leaving through a header link', async ({ page }) => {
  await openManagement(page);
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toBeVisible();
  await page.getByLabel('Nome do sistema', { exact: true }).fill('Sistema salvo pelo fallback');
  await page.getByRole('link', { name: '← Voltar aos sistemas', exact: true }).click();
  await page.getByRole('dialog', { name: 'Alterações não salvas' }).getByRole('button', { name: 'Salvar e continuar' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await openManagement(page, 'Sistema salvo pelo fallback');
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toHaveValue('Sistema salvo pelo fallback');
  await expect(page.locator('.system-management-codex-name')).toHaveText('Sistema salvo pelo fallback');
});

test('fallback keeps native hash entries distinct from earlier sections', async ({ page }) => {
  await openManagement(page);
  await page.getByRole('button', { name: 'Comunidade', exact: true }).click();
  await page.evaluate(() => { location.hash = '#events'; });
  await expect(page.getByRole('heading', { name: 'Eventos', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Visão geral', exact: true }).click();
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toBeVisible();
  await page.getByLabel('Nome do sistema', { exact: true }).fill('Preservar depois do hash');
  await page.evaluate(() => history.go(-2));
  const dialog = page.getByRole('dialog', { name: 'Alterações não salvas' });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/#overview$/);
  await dialog.getByRole('button', { name: 'Permanecer na página' }).click();
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toHaveValue('Preservar depois do hash');
  await page.evaluate(() => history.go(-2));
  await dialog.getByRole('button', { name: 'Descartar alterações' }).click();
  await expect(page).toHaveURL(/#community$/);
  await page.goForward();
  await expect(page).toHaveURL(/#events$/);
});

test('fallback distinguishes duplicate URLs during history traversal', async ({ page }) => {
  await openManagement(page);
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toBeVisible();
  await page.evaluate(() => history.pushState({ ...history.state, testDuplicateEntry: true }, '', location.href));
  await page.getByLabel('Nome do sistema', { exact: true }).fill('Rascunho na segunda entrada');

  const dialog = page.getByRole('dialog', { name: 'Alterações não salvas' });
  await page.evaluate(() => history.back());
  await dialog.getByRole('button', { name: 'Permanecer na página' }).click();
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toHaveValue('Rascunho na segunda entrada');
  expect(await page.evaluate(() => history.state.testDuplicateEntry)).toBe(true);

  await page.evaluate(() => history.back());
  await dialog.getByRole('button', { name: 'Descartar alterações' }).click();
  await expect.poll(() => page.evaluate(() => Boolean(history.state.testDuplicateEntry))).toBe(false);

  await page.getByLabel('Nome do sistema', { exact: true }).fill('Rascunho na primeira entrada');
  await page.evaluate(() => history.forward());
  await dialog.getByRole('button', { name: 'Permanecer na página' }).click();
  expect(await page.evaluate(() => Boolean(history.state.testDuplicateEntry))).toBe(false);
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toHaveValue('Rascunho na primeira entrada');

  await page.evaluate(() => history.forward());
  await dialog.getByRole('button', { name: 'Descartar alterações' }).click();
  await expect.poll(() => page.evaluate(() => history.state.testDuplicateEntry)).toBe(true);
});

test('recovers presentation changes in this tab without saving them automatically', async ({ page }) => {
  await openManagement(page);
  const name = page.getByLabel('Nome do sistema', { exact: true });
  await name.fill('Vale da Aurora');
  await page.reload();
  await page.getByRole('button', { name: 'Recuperar alterações' }).click();
  await expect(name).toHaveValue('Vale da Aurora');
  await page.reload();
  await page.getByRole('button', { name: 'Descartar cópia local' }).click();
  await expect(name).toHaveValue('Órbita de Aço');
});
