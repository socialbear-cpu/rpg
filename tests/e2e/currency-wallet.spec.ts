import { expect, test } from '@playwright/test';
import type { CurrencyExchangeInput, CurrencyRate, CurrencyRateInput, SystemCurrency, SystemCurrencyInput } from '@rpg/contracts/http/currencies';

const system = 'd2000000-0000-4000-8000-000000000001';
const primary = 'd5000000-0000-4000-8000-000000000011';
const ruby = 'd5000000-0000-4000-8000-000000000012';

test('configures a currency and converts a character balance from the sheet', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  const coins: SystemCurrency[] = [{
    id: primary, code: 'primary', name: 'Créditos', symbol: 'C', precision: 2, active: true,
    revision: 1, image_url: null, balance: '10',
  }];
  const rates: CurrencyRate[] = [];
  let exchanged = false;
  await page.route(new RegExp('/api/v1/(?:owner/)?game-systems/' + system + '/(?:currencies|currency-rates|characters/[^/]+/wallet(?:/exchanges)?)(?:\\?|$)'), async route => {
    const url = new URL(route.request().url());
    if (route.request().method() === 'PUT') {
      if (url.pathname.endsWith('/currencies')) {
        const { expected_revision, ...input } = route.request().postDataJSON() as SystemCurrencyInput;
        expect(expected_revision).toBe(0);
        coins.push({ ...input, id: ruby, revision: 1, balance: '0' });
      } else {
        const { expected_revision, ...input } = route.request().postDataJSON() as CurrencyRateInput;
        expect(input).toMatchObject({ from_currency_id: primary, to_currency_id: ruby, rate: '1.23456' });
        expect(expected_revision).toBe(0);
        rates.push({ ...input, revision: 1 });
      }
      return route.fulfill({ json: { status: 'ok', revision: 1 } });
    }
    if (url.pathname.endsWith('/exchanges')) {
      const input = route.request().postDataJSON() as CurrencyExchangeInput;
      expect(input).toMatchObject({ from_currency_id: primary, to_currency_id: ruby, amount: '2.35', rate_revision: 1 });
      expect(input.request_id).toMatch(/^[0-9a-f-]{36}$/);
      exchanged = true;
      coins[0].balance = '7.65';
      coins[1].balance = '2.901';
      return route.fulfill({ json: { status: 'exchanged', exchange_id: ruby, debited: '2.35', credited: '2.901', from_balance: '7.65', to_balance: '2.901' } });
    }
    const entries = exchanged ? [{
      id: ruby, currency_id: ruby, amount: '2.901', balance_after: '2.901', source_type: 'exchange_credit',
      source_id: ruby, currency_name_snapshot: 'Rubis', item_name_snapshot: null, created_at: '2026-12-18T10:00:00Z',
    }] : [];
    return route.fulfill({ json: { status: 'ok', currencies: coins, rates, entries, has_more: false } });
  });

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/dashboard/systems/' + system + '/manage#game');
  await page.getByRole('button', { name: 'Economia', exact: true }).click();
  await page.getByRole('button', { name: 'Moedas', exact: true }).click();
  const creation = page.getByRole('group', { name: 'Criar moeda' });
  await creation.getByLabel('Código', { exact: true }).fill('ruby');
  await creation.getByLabel('Nome', { exact: true }).fill('Rubis');
  await creation.getByLabel('Casas decimais').fill('3');
  await creation.getByRole('button', { name: 'Salvar moeda' }).click();
  await expect(page.getByRole('combobox', { name: 'Moeda', exact: true })).toHaveValue('ruby');

  const quote = page.getByRole('group', { name: 'Taxa de conversão' });
  await quote.getByLabel('Moeda de origem').selectOption(primary);
  await quote.getByLabel('Moeda de destino').selectOption(ruby);
  await quote.getByLabel('Unidades de destino por unidade de origem').fill('1,23456');
  const savedRate = page.waitForResponse(response => response.url().endsWith('/currency-rates') && response.request().method() === 'PUT');
  await quote.getByRole('button', { name: 'Salvar taxa' }).click();
  expect((await savedRate).ok()).toBe(true);

  await page.goto('/systems/' + system + '/characters');
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Cambista');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Cambista' }).click();
  await expect(page).toHaveURL(/\/home\//);
  const voiceLobby = new URL(page.url());
  voiceLobby.searchParams.set('mode', 'voice');
  await page.goto(voiceLobby.toString());
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await page.getByRole('dialog', { name: 'Ficha do personagem' }).getByText('Carteira', { exact: true }).click();
  const wallet = page.getByRole('region', { name: 'Carteira do personagem' });
  await wallet.getByRole('combobox', { name: 'Conversão', exact: true }).selectOption(primary + ruby);
  await wallet.getByLabel('Valor de origem').fill('2,35');
  await wallet.getByRole('button', { name: 'Converter', exact: true }).click();
  await expect(wallet.getByRole('status').filter({ hasText: 'Crédito de 2,901 Rubis.' })).toBeVisible();
  const filtered = page.waitForResponse(response => response.url().includes('currency_id=' + ruby));
  await wallet.getByLabel('Extrato por moeda').selectOption(ruby);
  expect((await filtered).ok()).toBe(true);
  await expect(wallet.getByText('2,901 Rubis', { exact: true })).toBeVisible();
});
