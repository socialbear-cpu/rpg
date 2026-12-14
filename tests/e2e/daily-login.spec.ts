import { expect, test } from '@playwright/test';

const systemId = 'd2000000-0000-4000-8000-000000000001';
const characterId = 'd5000000-0000-4000-8000-000000000002';
const rewardPath = `/api/v1/game-systems/${systemId}/daily-login/rewards`;

test.beforeEach(async ({ page, request }) => {
  const reset = await request.post('http://127.0.0.1:41901/__qa/administration/reset');
  expect(reset.ok()).toBe(true);
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto(`/systems/${systemId}/home/${characterId}`);
});

test('opens the selected system reward, claims it and reads the updated state', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'Recompensa diária', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Recompensa de login diário' });
  await expect(dialog.getByText('+5 Cristais', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('combobox')).toHaveValue(characterId);
  await dialog.getByRole('button', { name: 'Resgatar recompensa' }).click();
  await expect(dialog.getByText('Recompensa entregue ao personagem. +5 Cristais.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Fechar login diário' }).click();
  await trigger.click();
  await expect(dialog.getByText('Recompensa resgatada hoje.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Resgatar recompensa' })).toHaveCount(0);
});

test('shows the loading and communication error states in the reward dialog', async ({ page }) => {
  let respond!: () => void;
  const responseReady = new Promise<void>((resolve) => { respond = resolve; });
  await page.route(`**${rewardPath}`, async (route) => {
    await responseReady;
    await route.fulfill({ status: 503, json: { error: 'Service unavailable' } });
  });
  await page.getByRole('button', { name: 'Recompensa diária', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Recompensa de login diário' });
  try {
    await expect(dialog.getByLabel('Carregando sistemas…')).toBeVisible();
  } finally {
    respond();
  }
  await expect(dialog.getByText('Não foi possível carregar a recompensa diária. Tente novamente.')).toBeVisible();
  await expect(dialog.getByText('Nenhum sistema com personagem ativo', { exact: false })).toHaveCount(0);
});
