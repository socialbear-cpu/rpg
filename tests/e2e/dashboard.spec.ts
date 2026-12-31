import { test, expect, type Locator } from '@playwright/test';
import { zoomTest } from './zoom-fixture';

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
  await expect(page.getByLabel('Papel no sistema', { exact: true })).toHaveCount(0);
  await page.getByLabel('Buscar sistemas', { exact: true }).fill('orbita');
  await expect(page.locator('.worlds-stop')).toHaveCount(1);
  const beforePopup = await page.evaluate(() => ({ scrollY, cardTop: document.querySelector('.worlds-grid')!.getBoundingClientRect().top }));
  await page.getByLabel('Filtrar sistemas', { exact: true }).click();
  const afterPopup = await page.evaluate(() => ({ scrollY, cardTop: document.querySelector('.worlds-grid')!.getBoundingClientRect().top }));
  expect(afterPopup).toEqual(beforePopup);
  await expect(page.getByRole('dialog', { name: 'Refinar busca', exact: true })).toBeVisible();
  expect(await page.locator('.worlds-filter-panel').evaluate(element => {
    const panel = element.getBoundingClientRect();
    return panel.left >= 0 && panel.right <= window.innerWidth;
  })).toBe(true);
  await page.getByRole('checkbox', { name: 'Futurista', exact: true }).check();
  await page.getByRole('radio', { name: 'Públicos', exact: true }).check();
  await expect(page.getByRole('radio', { name: /^(Voz|Texto)$/ })).toHaveCount(0);
  await page.getByRole('radio', { name: 'Públicos', exact: true }).press('Escape');
  await expect(page.getByLabel('Filtrar sistemas', { exact: true })).toBeFocused();
  await expect(page.locator('.worlds-filter-panel')).toBeHidden();
  await expect(page.locator('.worlds-stop h2')).toHaveText('Órbita de Aço');
  await expect(page.getByRole('button', { name: 'Remover temática Futurista', exact: true })).toBeVisible();
  await page.getByLabel('Buscar sistemas', { exact: true }).fill('inexistente');
  await expect(page.locator('.worlds-stop')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Criar novo sistema', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Limpar filtros', exact: true }).click();
  await expect(page.locator('.worlds-stop')).toHaveCount(5);
  await page.getByLabel('Filtrar sistemas', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Fantasia', exact: true }).check();
  await page.getByRole('radio', { name: 'Privados', exact: true }).check();
  await expect(page.locator('.worlds-stop h2')).toHaveText(['Lunar — A jornada dos navegantes através das constelações esquecidas', 'Vozes do Norte']);
  await page.getByRole('button', { name: 'Ver resultados', exact: true }).click();
  await page.getByRole('button', { name: 'Limpar filtros', exact: true }).click();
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

test('personal destinations preserve history without mixing systems', async ({ page, request }) => {
  await request.post('http://127.0.0.1:41901/__qa/administration/reset');
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  const library = page.getByRole('navigation', { name: 'Biblioteca' });
  await library.getByText('Meus sistemas').click();
  await expect(page.getByRole('heading', { name: 'Meus sistemas', exact: true })).toBeVisible();
  await expect(page.getByText('Sem vínculo confirmado')).toHaveCount(0);
  await library.getByText('Meus personagens').click();
  await page.reload();
  await page.route('**/game-systems/*/characters', route => {
    const game_system_id = new URL(route.request().url()).pathname.split('/').at(-2);
    return route.fulfill({ json: { characters: [
      { id: 'hero', game_system_id, character_name: 'Aurora', status: 'active' },
      { id: 'invalid', game_system_id: 'other', character_name: 'Fora da campanha', status: 'active' },
    ] } });
  });
  const system = page.getByRole('button', { name: /Órbita de Aço/ });
  await system.click();
  await expect(page.getByRole('link', { name: 'Entrar com Aurora' })).toHaveAttribute('href', /\/home\/hero$/);
  await expect(page.getByText('Entrar com Fora da campanha')).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Meus sistemas', exact: true })).toBeVisible();
});

for (const [width, zoom] of [[1440, 2], [1280, 4]] as const) {
  zoomTest('ORG-09 painel de sistemas zoom ' + zoom, async ({ zoomPage }) => {
    const page = await zoomPage(width, zoom);
    await page.goto('/');
    await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    const search = page.getByLabel('Buscar sistemas', { exact: true });
    const trigger = page.getByLabel('Filtrar sistemas', { exact: true });
    const dialog = page.getByRole('dialog', { name: 'Refinar busca' });
    const press = (key: string) => page.keyboard.press(key);
    await search.fill('orbita');
    await expect(page.locator('.worlds-stop h2')).toHaveText('Órbita de Aço');
    await press('Tab');
    await expect(trigger).toBeFocused();
    await press('Enter');
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && el.scrollWidth <= el.clientWidth + 1;
    })).toBe(true);
    const theme = dialog.getByRole('checkbox', { name: 'Futurista' });
    const radios = dialog.getByRole('radio');
    const tabTo = async (target: Locator) => {
      for (let i = 0; i < 30 && !await target.evaluate(el => el.matches(':focus')); i++) await press('Tab');
      await expect(target).toBeFocused();
      await expect(target).toBeInViewport();
    };
    await tabTo(theme);
    await press('Space');
    await expect(theme).toBeChecked();
    await tabTo(radios.first());
    await press('ArrowRight');
    await expect(dialog.getByRole('radio', { name: 'Públicos' })).toBeChecked();
    await tabTo(dialog.getByRole('button', { name: 'Ver resultados' }));
    await press('Enter');
    await expect(trigger).toBeFocused();
    await expect(page.locator('.worlds-stop h2')).toHaveText('Órbita de Aço');
    await press('Enter');
    await expect(theme).toBeChecked();
    await press('Escape');
    await expect(trigger).toBeFocused();
    await search.fill('inexistente');
    await expect(page.locator('.worlds-stop')).toHaveCount(0);
    await tabTo(page.getByRole('button', { name: 'Limpar filtros', exact: true }));
    await press('Enter');
    await expect(search).toHaveValue('');
    await expect(page.locator('.worlds-stop')).toHaveCount(5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });
}
