import { expect, test, type Page } from '@playwright/test';

const system = 'd2000000-0000-4000-8000-000000000001';
const chat = 'd3000000-0000-4000-8000-000000000001';
const table = 'd3000000-0000-4000-8000-000000000003';
const invitation = 'd6000000-0000-4000-8000-000000000009';
const entry = '/systems/' + system + '/characters';

test.beforeEach(async ({ request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
});

async function login(page: Page, account = 'qa') {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill(account + '@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
}

async function create(page: Page, name: string) {
  await page.goto(entry);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill(name);
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Entrar com ' + name })).toBeVisible();
}

test('P1 duas contas mantêm fichas separadas no Chat e na Mesa', async ({ page, browser }) => {
  const guest = await browser.newPage({ viewport: { width: 360, height: 850 } });
  try {
    const players = [[page, 'qa', 'Bruma', 'Luar'], [guest, 'ayla', 'Luar', 'Bruma']] as const;
    for (const [client, account, name] of players) {
      await login(client, account);
      if (client === page) {
        await page.goto('/dashboard/systems/' + system + '/manage#sheet');
        const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
        for (const label of ['Vigor', 'Segredo']) {
          await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
          await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill(label);
          await editor.getByLabel('Valor inicial', { exact: true }).fill('3');
          if (label === 'Segredo') {
            await editor.getByText('Permissões de Segredo', { exact: true }).click();
            await editor.getByLabel('Quem pode ver o campo').selectOption('master');
          }
        }
        await page.getByRole('button', { name: 'Revisar e publicar' }).click();
        await page.getByRole('button', { name: 'Confirmar publicação' }).click();
        await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
      }
      await create(client, name);
    }
    for (const [client, , name, other] of players) {
      await client.reload();
      await client.getByRole('button', { name: 'Entrar com ' + name }).waitFor();
      await expect(client.getByRole('button', { name: 'Entrar com ' + other })).toHaveCount(0);
      await client.getByRole('button', { name: 'Entrar com ' + name }).click();
      await expect(client).toHaveURL(/\/home\//);
      const home = client.url();
      for (const voice of [false, true]) {
        if (voice) await client.goto(home + '?mode=voice&tableId=' + table);
        await client.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
        const sheet = client.getByRole('dialog', { name: 'Ficha do personagem' });
        await expect(sheet.getByRole('heading', { name, exact: true })).toBeVisible();
        await sheet.getByRole('button', { name: 'Ficha compacta' }).click();
        const attributes = sheet.getByRole('group', { name: 'Atributos em jogo' });
        await expect(attributes).toContainText('Vigor');
        await expect(attributes).not.toContainText('Segredo');
        await expect(sheet.getByRole('heading', { name: other, exact: true })).toHaveCount(0);
      }
    }
  } finally { await guest.close(); }
});

for (const width of [360, 1440]) test('P1 retorno do convite ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 850 });
  await login(page);
  await create(page, 'Aurora');
  await page.route('**/characters/*/lobby', route => route.fulfill({ json: {
    can_manage: false, messages: [], rooms: [{
      chat: { id: chat, name: 'Bosque sintético', game_system_id: system, description: null, status: 'active',
        created_at: '2026-12-19T13:00:00Z', max_players: null, player_count: 1,
        permissions: { view: true, enter: true, write: true }, is_member: true, has_player_seat: true, can_manage: false },
      kind: 'locality', featured: false, host_name: 'Mestre',
    }],
  } }));
  const responses: string[] = [];
  page.on('response', response => {
    if (response.url().endsWith('/social-invitations/' + invitation + '/respond') && response.ok())
      responses.push(response.request().postDataJSON().character_id);
  });
  await page.goto(entry + '?invitationId=' + invitation + '&chatId=' + chat);
  await page.getByRole('button', { name: 'Entrar com Aurora' }).click();
  await expect(page).toHaveURL(new RegExp('/home/[^?]+\\?chatId=' + chat + '$'));
  await expect(page.getByRole('button', { name: 'Chat geral', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Chat geral', exact: true })).toBeVisible();
  expect(responses).toEqual([new URL(page.url()).pathname.split('/').pop()]);
});

for (const width of [360, 1440]) test('P1 rotas e teclado ' + width, async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width, height: 850 });
  async function check(path: string) {
    await test.step(path, async () => {
      const response = await page.goto(path);
      expect(response?.ok(), path).toBeTruthy();
      await page.waitForLoadState('networkidle');
      if (path === '/messages') await expect(page).toHaveURL(/\/dashboard$/);
      else if (path.endsWith('/master') || path.endsWith('/rooms')) await expect(page).toHaveURL(/manage#localities$/);
      else expect.soft(new URL(page.url()).pathname, path).toBe(new URL(path, page.url()).pathname);
      await expect.soft(page.locator('body'), path).not.toContainText(/Application error|Internal Server Error|This page could not be found/);
      await page.keyboard.press('Tab');
      const { overflow, focus } = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        focus: document.activeElement !== document.body && !!document.activeElement?.getClientRects().length,
      }));
      expect.soft(overflow, path).toBeLessThanOrEqual(1);
      expect.soft(focus, path).toBe(true);
    });
  }
  for (const path of ['/', '/termos', '/privacidade']) await check(path);
  await login(page);
  await create(page, 'Névoa');
  await page.getByRole('button', { name: 'Entrar com Névoa' }).click();
  await expect(page).toHaveURL(/\/home\//);
  const home = new URL(page.url()).pathname;
  for (const path of [
    '/dashboard', '/dashboard/systems/new', '/dashboard/systems/' + system + '/manage',
    '/account-settings', '/profile', '/security?manage=1', '/friends', '/messages', '/players/qa_player', '/trading',
    entry, home, ...['rooms', 'master', 'lobby-settings'].map(route => '/systems/' + system + '/' + route),
  ]) await check(path);
});
