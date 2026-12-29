import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
});

test('social recovery for friends preserves the search', async ({ page }) => {
  let failed = true;
  await page.route('**/api/v1/me/friends', route => route.fulfill(failed
    ? { status: 503, json: { error: 'Indisponível' } }
    : { json: { friends: [], incoming_requests: [], outgoing_requests: [] } }));
  await page.goto('/friends');
  const search = page.locator('#friend-search');
  await search.fill('aurora');
  const retry = page.getByRole('button', { name: 'Tentar novamente' });
  await expect(retry).toBeVisible();
  await expect(page.getByText('Sua lista começa aqui')).toHaveCount(0);
  failed = false;
  await retry.press('Enter');
  await expect(page.getByText('Sua lista começa aqui')).toBeVisible();
  await expect(search).toHaveValue('aurora');
});

test('social recovery after direct message delivery never resends the text', async ({ page }) => {
  const id = 'd4000000-0000-4000-8000-000000000001';
  await page.route('**/api/v1/social/search?*', route => route.fulfill({
    json: { results: [{ user_id: id, username: 'ayla', display_name: 'Ayla', avatar_url: null }] },
  }));
  let writes = 0;
  let failRead = false;
  await page.route('**/api/v1/direct-messages/' + id, route => {
    if (route.request().method() === 'POST') {
      writes++;
      if (writes === 1) return route.fulfill({ status: 503, json: { error: 'Não enviada' } });
      failRead = true;
      return route.fulfill({ json: { status: 'ok', id: 'sent' } });
    }
    if (failRead) {
      failRead = false;
      return route.fulfill({ status: 503, json: { error: 'Falha de leitura' } });
    }
    return route.fulfill({ json: { messages: [] } });
  });
  await page.getByRole('button', { name: 'Abrir mensagens' }).click();
  await page.getByLabel('Buscar conversas ou jogadores').fill('ayla');
  await page.getByRole('button', { name: /Ayla.*Conversar/ }).click();
  const draft = page.getByRole('textbox', { name: 'Mensagem para Ayla' });
  await draft.fill('Até amanhã');
  const send = page.getByRole('button', { name: 'Enviar mensagem', exact: true });
  await send.click();
  await expect(page.getByText('Não enviada', { exact: false })).toBeVisible();
  await expect(draft).toHaveValue('Até amanhã');
  await send.click();
  await expect(page.getByText(/Mensagem enviada\. Não foi possível atualizar/)).toBeVisible();
  await expect(draft).toHaveValue('');
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(draft).toBeEnabled();
  await expect(draft).toHaveValue('');
  expect(writes).toBe(2);
});

test('social recovery retries only the failed trade inventory before review', async ({ page }) => {
  const base = '**/api/v1/';
  const mine = { id: 'mine', character_name: 'Aurora', is_mine: true };
  const other = { id: 'other', character_name: 'Bruma', is_mine: false };
  await page.route(base + 'me/trading/systems', route => route.fulfill({
    json: [{ system: { id: 'world', name: 'Mundo', is_active: true }, characters: [mine] }],
  }));
  await page.route(base + 'me/trade-offers?*', route => route.fulfill({ json: { offers: [] } }));
  await page.route('**/trading/characters', route => route.fulfill({ json: { characters: [mine, other] } }));
  let reads = 0;
  await page.route('**/trading/characters/mine/inventory', route => {
    reads++;
    return route.fulfill({ json: { stacks: [{ stack_id: 's', item_id: 'i', item_name: 'Espada', metadata: {}, quantity: 3 }] } });
  });
  let failed = true;
  await page.route('**/trading/characters/other/inventory', route => route.fulfill(failed
    ? { status: 503, json: { error: 'Inventário indisponível' } } : { json: { stacks: [] } }));
  await page.goto('/trading');
  const quantity = page.getByRole('spinbutton', { name: /Oferecer: Espada/ });
  await quantity.fill('2');
  const review = page.getByRole('button', { name: 'Enviar oferta' });
  await expect(review).toBeDisabled();
  const retry = page.getByRole('button', { name: 'Tentar novamente' });
  await expect(retry).toBeVisible();
  failed = false;
  await retry.click();
  await expect(review).toBeEnabled();
  await expect(quantity).toHaveValue('2');
  expect(reads).toBe(1);
  await review.press('Enter');
  await expect(page.getByRole('heading', { name: 'Revisar proposta' })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('social recovery distinguishes a failed trade inbox from an empty one', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**/api/v1/me/trading/systems', route => route.fulfill({
    json: [{ system: { id: 'world', name: 'Mundo', is_active: true }, characters: [{ id: 'mine' }] }],
  }));
  await page.route('**/trading/characters', route => route.fulfill({ json: { characters: [] } }));
  let failed = true;
  await page.route('**/api/v1/me/trade-offers?*', route => {
    const sent = new URL(route.request().url()).searchParams.get('box') === 'sent';
    return route.fulfill(sent && failed
      ? { status: 503, json: { error: 'Caixa indisponível' } } : { json: { offers: [] } });
  });
  await page.goto('/trading');
  const empty = page.getByText('Não há ofertas nesta caixa.');
  await expect(empty).toBeVisible();
  await page.getByRole('tab', { name: 'Recebidas' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Enviadas' })).toBeFocused();
  await expect(page.getByText('Caixa indisponível')).toBeVisible();
  await expect(empty).toHaveCount(0);
  failed = false;
  await page.getByRole('button', { name: 'Tentar novamente' }).press('Enter');
  await expect(empty).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Enviadas' })).toHaveAttribute('aria-selected', 'true');
});
