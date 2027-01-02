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
  await page.evaluate(() => document.fonts.ready);
  const primary = page.getByRole('navigation', { name: 'Navegação principal' });
  await expect(primary.getByRole('link')).toHaveText(['Início', 'Amigos', 'Trocas']);
  const library = page.getByRole('navigation', { name: 'Biblioteca' });
  const tabs = library.getByRole('link');
  await expect(tabs).toHaveText(['Explorar sistemas', 'Meus sistemas', 'Meus personagens']);
  const bounds = (item: Locator) => item.evaluate(el => el.getBoundingClientRect().toJSON());
  const header = await bounds(page.locator('.app-header'));
  const center = await bounds(primary.getByText('Amigos'));
  expect(Math.abs(center.x + center.width / 2 - header.x - header.width / 2)).toBeLessThan(1);
  const bar = page.locator('.worlds-search-bar');
  await expect(bar.locator(':scope > .ui-icon')).toHaveCount(0);
  const filter = bar.getByRole('button', { name: 'Filtrar sistemas' });
  await expect(filter).toHaveText('');
  await expect(filter).toHaveCSS('width', '44px');
  const triangle = () => bar.evaluate(el => getComputedStyle(el, '::after').backgroundColor);
  expect(await triangle()).toBe('rgb(198, 203, 213)');
  await page.getByLabel('Buscar sistemas', { exact: true }).focus();
  expect(await triangle()).toBe('rgb(198, 203, 213)');
  const row = await bounds(library);
  const search = await bounds(page.locator('.worlds-search-bar'));
  expect(search.top - row.bottom).toBeCloseTo(12);
  expect(search.width).toBeCloseTo(row.width);
  const before = await bounds(tabs.nth(1));
  await tabs.nth(1).hover();
  await expect(tabs.first()).toHaveAttribute('aria-current', 'page');
  expect(await bounds(tabs.nth(1))).toEqual(before);
  if (width <= 650) {
    const links = await library.getByRole('link').evaluateAll(items => items.map(item => {
      const range = document.createRange();
      range.selectNodeContents(item);
      return { top: item.getBoundingClientRect().top, lines: range.getClientRects().length };
    }));
    expect(new Set(links.map(link => link.top)).size).toBe(1);
    expect(links.every(link => link.lines <= 2)).toBe(true);
    const messages = page.getByRole('button', { name: 'Abrir mensagens' });
    const gridBottom = await page.locator('.worlds-grid').evaluate(grid => grid.getBoundingClientRect().bottom);
    expect(await messages.evaluate(button => button.getBoundingClientRect().top)).toBeGreaterThanOrEqual(gridBottom);
    await messages.click();
    await expect(page.getByRole('heading', { name: 'Mensagens', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Fechar', exact: true }).click();
    await page.evaluate(() => window.scrollTo(0, 0));
  }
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

for (const width of [320, 740, 741, 1200]) test(`global header links and account at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  const header = page.locator('.app-header');
  const nav = header.getByRole('navigation', { name: 'Navegação principal' });
  for (const [label, path] of [['Amigos', '/friends'], ['Trocas', '/trading'], ['Início', '/dashboard']]) {
    await nav.getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(nav.locator('[aria-current="page"]')).toHaveText(label);
    await expect(nav.getByRole('link')).toHaveText(['Início', 'Amigos', 'Trocas']);
    await page.evaluate(() => document.fonts.ready);
    const layout = await header.evaluate(el => {
      const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
      const bounds = el.getBoundingClientRect();
      const links = rect('.app-header-nav');
      const brand = rect('.app-header-brand');
      const actions = rect('.app-header-actions');
      return {
        offset: Math.abs((links.left + links.right - bounds.left - bounds.right) / 2),
        separate: links.top >= Math.max(brand.bottom, actions.bottom) ||
          (links.left >= brand.right && links.right <= actions.left),
      };
    });
    expect(layout.offset).toBeLessThan(1);
    expect(layout.separate).toBe(true);
  }
  const account = header.getByLabel('Abrir conta');
  await account.press('Enter');
  await expect(header.getByRole('link', { name: /Meu perfil/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(account).toBeFocused();
});

test('personal destinations preserve history without mixing systems', async ({ page, request }) => {
  await request.post('http://127.0.0.1:41901/__qa/administration/reset');
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  const library = page.getByRole('navigation', { name: 'Biblioteca' });
  await library.getByText('Meus sistemas').press('Enter');
  await expect(library.getByText('Meus sistemas')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'Meus sistemas', exact: true })).toBeVisible();
  await expect(page.getByText('Sem vínculo confirmado')).toHaveCount(0);
  await page.route('**/game-systems/*/characters', route => {
    const game_system_id = new URL(route.request().url()).pathname.split('/').at(-2);
    return route.fulfill({ json: { characters: [
      { id: 'hero-' + game_system_id, game_system_id, character_name: 'Aurora', status: 'active' },
      { id: 'invalid', game_system_id: 'other', character_name: 'Fora da campanha', status: 'active' },
    ] } });
  });
  await library.getByText('Meus personagens').click();
  await page.reload();
  const gallery = page.getByRole('group', { name: 'Seleção de personagens' });
  await expect(gallery.getByRole('link', { name: /Entrar com Aurora em/ })).toHaveCount(3);
  await expect(gallery.getByRole('link', { name: /Aurora em Órbita/ })).toHaveAttribute('href', /0001\/home\/hero-.*0001$/);
  await expect(gallery.getByRole('link', { name: /Aurora em Lunar/ })).toHaveAttribute('href', /0002\/home\/hero-.*0002$/);
  await expect(page.getByText('Fora da campanha')).toHaveCount(0);
  await expect(gallery.locator('.character-card').first()).toHaveCSS('border-image-source', /runic-frame\.svg/);
  await page.setViewportSize({ width: 390, height: 900 });
  const next = page.getByRole('button', { name: 'Mostrar próximos personagens' });
  const previous = page.getByRole('button', { name: 'Mostrar personagens anteriores' });
  const counter = page.locator('.character-carousel-controls [role="status"]');
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(counter).toHaveText('Cartão 2 de 4');
  await gallery.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  await expect(counter).toHaveText('Cartão 4 de 4');
  await expect(next).toBeDisabled();
  await previous.press('Enter');
  await expect(counter).toHaveText('Cartão 3 de 4');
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
    await expect(page.getByRole('button', { name: 'Limpar pesquisa' })).toBeFocused();
    await press('Enter');
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
    await search.fill('orbita');
    await press('Tab');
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
