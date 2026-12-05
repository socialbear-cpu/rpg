import { test, expect } from '@playwright/test';

for (const width of [320, 390, 768, 1024, 1440]) test(`dashboard search, roles and layout at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Explorar sistemas', exact: true })).toBeVisible();
  await expect(page.locator('.worlds-stop')).toHaveCount(5);
  await expect(page.locator('.worlds-section-heading button')).toHaveCount(0);
  await expect(page.getByText('Sem vínculo confirmado', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Papel no sistema', { exact: true })).toBeEnabled();
  await page.getByLabel('Buscar sistemas', { exact: true }).fill('orbita');
  await expect(page.locator('.worlds-stop')).toHaveCount(1);
  await page.getByLabel('Filtrar sistemas', { exact: true }).click();
  expect(await page.locator('.worlds-filter-panel').evaluate(element => {
    const panel = element.getBoundingClientRect();
    return panel.left >= 0 && panel.right <= window.innerWidth;
  })).toBe(true);
  await page.getByLabel('Papel no sistema', { exact: true }).selectOption('owner');
  await page.getByLabel('Modalidade', { exact: true }).selectOption('voice');
  await page.getByLabel('Modalidade', { exact: true }).press('Escape');
  await expect(page.getByLabel('Filtrar sistemas', { exact: true })).toBeFocused();
  await expect(page.locator('.worlds-filter-panel')).toBeHidden();
  await expect(page.locator('.worlds-stop h2')).toHaveText('Órbita de Aço');
  await page.getByLabel('Buscar sistemas', { exact: true }).fill('inexistente');
  await expect(page.locator('.worlds-stop')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Criar novo sistema', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Limpar filtros', exact: true }).click();
  await expect(page.locator('.worlds-stop')).toHaveCount(5);
  await page.getByLabel('Buscar sistemas', { exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Filtrar sistemas', { exact: true })).toBeFocused();
  const geometry = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    buttons: [...document.querySelectorAll('.worlds-enter')].map(element => element.getBoundingClientRect().height),
    covers: [...document.querySelectorAll('.worlds-cover')].map(element => element.getBoundingClientRect().height),
    centerOffset: (() => {
      const heading = document.querySelector('.worlds-section-heading')!.getBoundingClientRect();
      const search = document.querySelector('.worlds-search-bar')!.getBoundingClientRect();
      return Math.abs((heading.left + heading.right - search.left - search.right) / 2);
    })(),
  }));
  expect(geometry.overflow).toBe(false);
  expect(geometry.centerOffset).toBeLessThanOrEqual(1);
  expect(geometry.buttons.every(height => height >= 48)).toBe(true);
  expect(geometry.covers.every(height => height === 128)).toBe(true);
});
