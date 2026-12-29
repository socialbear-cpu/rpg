import { expect, test } from '@playwright/test';
import type { Storefront, StorefrontOffer, StorefrontOfferInput, StorefrontOrder } from '@rpg/contracts/http/storefronts';

const system = 'd2000000-0000-4000-8000-000000000001';
const shopId = 'd5000000-0000-4000-8000-000000000021';
const offerId = 'd5000000-0000-4000-8000-000000000022';
const currency = 'd5000000-0000-4000-8000-000000000023';

test('configures a storefront and purchases a service in its own currency', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  const stores: Storefront[] = [];
  const offers: StorefrontOffer[] = [];
  const orders: StorefrontOrder[] = [];
  let offerWrites = 0;
  let failRefresh = false;
  let requestId: string | undefined;
  await page.route(new RegExp('/api/v1/(?:owner/)?game-systems/' + system + '/(?:characters/[^/]+/)?storefronts(?:[/?]|$)'), async route => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    if (method === 'PUT' && pathname.endsWith('/offers')) {
      const body = route.request().postDataJSON() as StorefrontOfferInput;
      expect(body).toMatchObject({ store_id: shopId, currency_id: currency, service_name: 'Reparo', price: '2.125', stock: 2, expected_revision: 0 });
      if (++offerWrites === 1) return route.fulfill({ status: 409, json: { error: 'Conflito na oferta' } });
      failRefresh = true;
      offers.push({
        id: offerId, store_id: shopId, item_id: null, name: body.service_name!, description: body.service_description!,
        currency_id: currency, currency_name: 'Rubis', price: body.price, unit_price: body.price, stock: 2, active: true,
        promotion_price: null, promotion_start: null, promotion_end: null, revision: 1, balance: '5',
      });
      return route.fulfill({ json: { status: 'ok', id: offerId, revision: 1 } });
    }
    if (method === 'PUT') {
      const body = route.request().postDataJSON();
      expect(body).toMatchObject({ name: 'Armazém', access: 'members', expected_revision: 0 });
      stores.push({ ...body, id: shopId, revision: 1, location_name: null });
      return route.fulfill({ json: { status: 'ok', id: shopId, revision: 1 } });
    }
    if (method === 'POST') {
      const body = route.request().postDataJSON();
      expect(body).toMatchObject({ offer_id: offerId, currency_id: currency, expected_revision: 1, expected_unit_price: '2.125', quantity: 1 });
      if (!requestId) {
        requestId = body.request_id;
        orders.push({
          id: offerId, purchased_at: '2026-12-19T10:00:00Z', store_name: 'Armazém', offer_name: 'Reparo',
          service_description: 'Peça ao ferreiro.', currency_name: 'Rubis', quantity: 1, amount: '2.125', character_name: 'Viajor',
        });
        offers[0] = { ...offers[0]!, balance: '2.875', stock: 1, revision: 2 };
        return route.abort('failed');
      }
      expect(body.request_id).toBe(requestId);
      return route.fulfill({ json: { status: 'purchased', purchase_id: offerId, item_id: null, name: 'Reparo',
        currency_name: 'Rubis', quantity: 1, amount: '2.125', balance: '2.875' } });
    }
    if (failRefresh && pathname.includes('/owner/')) {
      failRefresh = false;
      return route.fulfill({ status: 503, json: { error: 'Falha ao atualizar a vitrine' } });
    }
    return route.fulfill({ json: { status: 'ok', stores, offers, orders, has_more: pathname.includes('/owner/'),
      items: [], locations: [], currencies: [{ id: currency, name: 'Rubis', active: true }] } });
  });

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/dashboard/systems/' + system + '/manage#store');
  await page.getByRole('button', { name: 'Lojas da campanha', exact: true }).click();
  await page.setViewportSize({ width: 360, height: 820 });
  const panel = page.getByRole('region', { name: 'Lojas da campanha' });
  await page.getByLabel('Nome da loja').fill('Armazém');
  await panel.getByRole('button', { name: 'Próxima' }).click();
  await page.getByRole('button', { name: 'Permanecer na página' }).click();
  await expect(page.getByLabel('Nome da loja')).toHaveValue('Armazém');
  await page.getByRole('button', { name: 'Salvar loja', exact: true }).click();
  const creation = page.getByRole('group', { name: 'Criar oferta da loja' });
  await creation.getByRole('combobox', { name: 'Tipo da oferta' }).selectOption('service');
  await creation.getByLabel('Nome do serviço').fill('Reparo');
  await creation.getByLabel('Entrega do serviço').fill('Peça ao ferreiro.');
  const kind = creation.getByRole('combobox', { name: 'Tipo da oferta' });
  await kind.selectOption('item');
  await expect(creation.getByLabel('Nome do serviço')).toBeHidden();
  await kind.selectOption('service');
  await expect(creation.getByLabel('Nome do serviço')).toHaveValue('Reparo');
  await expect(creation.getByLabel('Entrega do serviço')).toHaveValue('Peça ao ferreiro.');
  expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await creation.getByLabel('Preço', { exact: true }).fill('2,125');
  await creation.getByLabel('Estoque da oferta').fill('2');
  const save = creation.getByRole('button', { name: 'Salvar oferta da loja' });
  await save.click();
  await expect(panel.getByRole('alert')).toBeFocused();
  await expect(creation.getByLabel('Preço', { exact: true })).toHaveValue('2,125');
  const storeName = panel.getByLabel('Nome da loja');
  await storeName.fill('Rascunho do armazém');
  await save.click();
  await expect(panel.getByRole('alert')).toHaveText('Falha ao atualizar a vitrine');
  await expect(storeName).toHaveValue('Rascunho do armazém');
  await panel.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(storeName).toBeEnabled();
  await expect(storeName).toHaveValue('Rascunho do armazém');
  expect(offerWrites).toBe(2);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByRole('group', { name: 'Editar oferta da loja' })).toBeVisible();

  await page.goto('/systems/' + system + '/characters');
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Viajor');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Viajor' }).click();
  await expect(page).toHaveURL(/\/home\//);
  const voice = new URL(page.url());
  voice.searchParams.set('mode', 'voice');
  await page.goto(voice.toString());
  await page.getByRole('button', { name: 'Abrir loja', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Loja do sistema' });
  await dialog.getByRole('button', { name: 'Lojas da campanha', exact: true }).click();
  await dialog.getByRole('button', { name: 'Comprar Reparo' }).click();
  await dialog.getByRole('button', { name: 'Confirmar compra' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirmar compra' }).click();
  await expect(dialog.getByText('Reparo consta no histórico. Combine a entrega com o mestre.')).toBeVisible();
  await expect(dialog.getByRole('region', { name: 'Histórico das lojas' }).getByText('1 × Reparo')).toHaveCount(1);
});
