import { readdirSync } from 'node:fs';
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
  const visited: string[] = [];
  const capture = process.env.P1_CAPTURE === '1';
  const httpErrors = new Set<string>();
  page.on('response', response => {
    if (response.status() >= 400 && ['fetch', 'xhr'].includes(response.request().resourceType())) {
      const path = new URL(response.url()).pathname.replace(/[0-9a-f-]{36}/gi, ':id');
      httpErrors.add(response.status() + ' ' + path);
    }
  });
  async function check(path: string, route = path.split('?')[0]!.replace(system, '[systemId]')) {
    visited.push(route);
    httpErrors.clear();
    await test.step(path, async () => {
      const response = await page.goto(path);
      expect(response?.ok(), path).toBeTruthy();
      await page.waitForLoadState('networkidle');
      if (path === '/messages') await expect(page).toHaveURL(/\/dashboard$/);
      else if (path.endsWith('/master') || path.endsWith('/rooms')) await expect(page).toHaveURL(/manage#localities$/);
      else expect.soft(new URL(page.url()).pathname, path).toBe(new URL(path, page.url()).pathname);
      await expect.soft(page.locator('body'), path).not.toContainText(/Application error|Internal Server Error|This page could not be found/);
      expect.soft([...httpErrors].filter(issue => issue.startsWith('5')), path).toEqual([]);
      if (capture) {
        const file = route.slice(1).replaceAll('/', '-') || 'index';
        await page.screenshot({ path: '.test-tools/p1-coverage-final/' + width + '/' + file + '.png', animations: 'disabled' });
        const alerts = (await page.getByRole('alert').allTextContents()).filter(text => text.trim()).length;
        const headings = await page.getByRole('heading', { level: 1 }).count();
        console.log('P1_ROUTE', JSON.stringify({ route, width, alerts, headings, httpErrors: [...httpErrors] }));
      }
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
  ]) {
    if (path === home) await check(path, '/systems/[systemId]/home/[characterId]');
    else if (path.startsWith('/players/')) await check(path, '/players/[username]');
    else await check(path);
  }
  const pages = readdirSync('frontend/app', { recursive: true, encoding: 'utf8' })
    .map(file => file.replaceAll('\\', '/'))
    .filter(file => file === 'page.tsx' || file.endsWith('/page.tsx'))
    .map(file => '/' + file.slice(0, -'page.tsx'.length).replace(/\/$/, ''));
  expect(visited.sort()).toEqual(pages.sort());
});

const memberSystem = 'd2000000-0000-4000-8000-000000000002';
const modSystem = 'd2000000-0000-4000-8000-000000000003';

test('P1 access checks legacy links for owners, moderators and players', async ({ page }) => {
  await login(page);
  for (const id of [system, modSystem, memberSystem]) {
    for (const link of ['rooms', 'master', 'lobby-settings']) {
      await test.step(id + '/' + link, async () => {
        await page.goto('/systems/' + id + '/' + link);
        if (link === 'lobby-settings') {
          await expect(page.getByRole('heading', { name: id === system ? 'Ajustes do sistema' : 'Acesso restrito' })).toBeVisible();
        } else {
          await expect(page).toHaveURL('/dashboard/systems/' + id + '/manage#localities');
          if (id === memberSystem) {
            await expect(page.getByRole('heading', { name: 'Você não pode gerenciar este sistema' })).toBeVisible();
          } else {
            await expect(page.getByLabel('Buscar chat', { exact: true })).toBeVisible();
          }
          await expect(page.getByRole('button', { name: 'Criar chat', exact: true })).toHaveCount(id === system ? 1 : 0);
        }
      });
    }
  }
});

test('P1 access rechecks an open Codex after a demotion and revocation', async ({ page }) => {
  await login(page);
  const manage = '/dashboard/systems/' + system + '/manage';
  await page.goto(manage + '#localities');
  const createChat = page.getByRole('button', { name: 'Criar chat', exact: true });
  await createChat.click();
  const editor = page.getByRole('region', { name: 'Criar chat' });
  await editor.getByLabel('Nome', { exact: true }).fill('Rascunho administrativo');
  let role = 'owner';
  const endpoint = '/api/v1/game-systems/' + system + '/management';
  await page.route('**' + endpoint, async route => {
    if (role === 'revoked') return route.fulfill({ status: 403, json: { error: 'Acesso revogado' } });
    const response = await route.fetch();
    const context = await response.json();
    if (role === 'mod') {
      context.capabilities = { enter: true, manageSettings: false, configureRooms: true, organizeLocalities: false };
      context.access.memberships = [{ game_system_id: system, role: 'mod' }];
    }
    return route.fulfill({ response, json: context });
  });
  const check = async () => {
    const response = page.waitForResponse(r => r.url().endsWith(endpoint), { timeout: 5000 });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await response;
  };
  await check();
  await expect(editor.getByLabel('Nome', { exact: true })).toHaveValue('Rascunho administrativo');
  role = 'mod';
  await check();
  await expect(editor).toHaveCount(0);
  await expect(createChat).toHaveCount(0);
  await expect(page.getByLabel('Buscar chat', { exact: true })).toBeVisible();
  role = 'revoked';
  await check();
  const denied = page.getByRole('heading', { name: 'Você não pode gerenciar este sistema' });
  await expect(denied).toBeVisible();
  await page.goto('/dashboard');
  await page.goBack();
  await expect(denied).toBeVisible();
  await expect(page.getByLabel('Buscar chat', { exact: true })).toHaveCount(0);
});

test('P1 access rechecks lobby settings when the owner loses membership', async ({ page }) => {
  await login(page);
  await page.goto('/systems/' + system + '/lobby-settings');
  const heading = page.getByRole('heading', { name: 'Ajustes do sistema' });
  await expect(heading).toBeVisible();
  await page.route('**/api/v1/me/system-memberships', route => route.fulfill({
    json: { is_platform_admin: false, memberships: [{ game_system_id: modSystem, role: 'owner' }] },
  }));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('heading', { name: 'Acesso restrito' })).toBeVisible();
  await expect(heading).toHaveCount(0);
});

test('P1 isolation keeps rooms, balances and permissions scoped to the selected system', async ({ page }) => {
  await login(page);
  const campaigns = [
    { id: system, label: /Órbita de Aço/, hero: 'Runa', room: 'Ponte de cobre', coin: 'Marcas', balance: '71', owner: true },
    { id: memberSystem, label: /Lunar/, hero: 'Nara', room: 'Torre do lago', coin: 'Pérolas', balance: '23', owner: false },
  ].map((entry, index) => ({
    ...entry, character: 'd5000000-0000-4000-8000-00000000000' + (index + 1),
    chatId: 'd3000000-0000-4000-8000-00000000000' + (index + 1),
  }));
  const reads: string[] = [];
  for (const campaign of campaigns) {
    const { id, hero, room, character, chatId, coin, balance, owner } = campaign;
    const base = '**/api/v1/game-systems/' + id;
    await page.route(base + '/characters', route => route.fulfill({ json: { characters: [
      { id: character, game_system_id: id, character_name: hero, attributes: {}, status: 'active', sheet_revision: 1 },
    ] } }));
    await page.route(base + '/character-sheet?*', route => route.fulfill({ json: {
      game_system_id: id, definition: { version: 1, layout_mode: 'single_page', steps: [
        { key: 'identity', label: 'Identidade', position: 0, components: [] },
      ] },
    } }));
    await page.route(base + '/characters/*/lobby', route => {
      const pathname = new URL(route.request().url()).pathname;
      reads.push(pathname);
      return route.fulfill({ json: { can_manage: owner, messages: [], rooms: [{
        chat: { id: chatId, name: room, game_system_id: id, description: null, status: 'active',
          created_at: '2026-12-19T13:00:00Z', max_players: null, player_count: 1, is_member: true,
          has_player_seat: true, can_manage: owner, permissions: { view: true, enter: true, write: true } },
        kind: 'locality', featured: false, host_name: 'Mestre',
      }] } });
    });
    await page.route(base + '/characters/*/wallet?*', route => {
      reads.push(new URL(route.request().url()).pathname);
      return route.fulfill({ json: { status: 'ok', currencies: [{
        id: chatId, name: coin, symbol: null, precision: 0, balance, code: 'primary', active: true, revision: 1,
      }], rates: [], entries: [], has_more: false } });
    });
  }
  await page.getByRole('navigation', { name: 'Biblioteca' }).getByText('Meus personagens').click();
  await expect(page).toHaveURL('/dashboard#characters');
  for (const index of [0, 1, 0]) {
    const current = campaigns[index]!, other = campaigns[1 - index]!;
    const link = page.getByRole('link', { name: 'Entrar com ' + current.hero });
    const trigger = page.getByRole('button', { name: current.label });
    await expect(trigger).toBeVisible();
    if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click();
    await link.click();
    await expect(page).toHaveURL('/systems/' + current.id + '/home/' + current.character);
    await expect(page.getByRole('button', { name: new RegExp(current.room) })).toBeVisible();
    await expect(page.getByText(other.room, { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Gerenciar Chat', exact: true })).toHaveCount(current.owner ? 1 : 0);
    await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Ficha do personagem' });
    await expect(sheet.getByRole('heading', { name: current.hero, exact: true })).toBeVisible();
    await expect(sheet.getByText(other.hero, { exact: true })).toHaveCount(0);
    await sheet.getByText('Carteira', { exact: true }).click();
    const wallet = page.getByRole('region', { name: 'Carteira do personagem' });
    await expect(wallet).toContainText(current.coin);
    await expect(wallet.getByText(current.balance, { exact: true })).toBeVisible();
    await expect(wallet).not.toContainText(other.coin);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await page.goBack();
    await expect(page).toHaveURL('/dashboard#characters');
    await expect(page.getByRole('navigation', { name: 'Biblioteca' })).toBeVisible();
  }
  await page.goto('/systems/' + memberSystem + '/home/' + campaigns[0]!.character);
  await expect(page.getByRole('heading', { name: 'Personagem indisponível' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Abrir ficha' })).toHaveCount(0);
  for (const path of reads) {
    expect(campaigns.some(c => path.startsWith('/api/v1/game-systems/' + c.id + '/characters/' + c.character + '/'))).toBe(true);
  }
});

for (const voice of [false, true]) test('ORG-11 encontro com duas contas em ' + (voice ? 'Mesa' : 'Chat'), async ({ page, browser, request }) => {
  test.setTimeout(65_000);
  const qa = 'http://127.0.0.1:41901/__qa/';
  const field = { type: 'number', required: true, width: 'full', show_on_card: false, default_value: 3 };
  const definition = {
    version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [
      { ...field, key: 'vigor', label: 'Vigor', position: 0 },
      { ...field, key: 'secret', label: 'Segredo', position: 1, access: { read: 'master', write: 'master' } },
    ] }],
    resources: [{ key: 'energy', label: 'Energia', minimum: 0, initial: 5, maximum: 10, edit_mode: 'player', spend_amount: 2 }],
    actions: [{ key: 'dash', label: 'Investida', resource_key: 'energy', uses_per_rest: 1, recharge_minutes: 1,
      roll: { quantity: 1, faces: 6, modifier: 0, attribute_key: 'vigor' } }],
    effects: [{ key: 'focus', label: 'Foco', activate_on: { event: 'action_used', action_key: 'dash' } }],
  };
  for (const [p_action, expected_revision] of [['save_draft', 1], ['publish', 2]] as const) {
    const response = await request.post(qa + 'sheet', { data: { p_action, p_payload: { expected_revision, definition } } });
    expect(await response.json(), p_action).toMatchObject({ status: 'ok' });
  }
  const guest = await browser.newPage({ viewport: { width: 360, height: 850 } });
  const room = voice ? table : chat;
  const timestamp = '2026-12-18T10:00:00Z';
  const participants: { character_id: string; character_name: string; joined_at: string }[] = [];
  const players = [[page, 'qa', 'Bruma'], [guest, 'ayla', 'Luar']] as const;
  try {
    for (const [client, account, name] of players) {
      await login(client, account);
      await create(client, name);
      await client.getByRole('button', { name: 'Entrar com ' + name }).click();
      await expect(client).toHaveURL(/\/home\//);
      participants.push({ character_id: new URL(client.url()).pathname.split('/').at(-1)!, character_name: name, joined_at: timestamp });
    }
    expect(participants[0]!.character_id).not.toBe(participants[1]!.character_id);
    const encounter = {
      id: 'd5000000-0000-4000-8000-000000000001', title: 'Travessia', status: 'active', revision: 3,
      started_at: timestamp, ended_at: null, participants, history: [],
      combat: { mode: 'turns', initiative: 'none', round: 1, turn: 1, active_character_id: participants[0]!.character_id },
    };
    const sheet = (client: Page) => client.getByRole('dialog', { name: 'Ficha do personagem' });
    const actions = (client: Page) => sheet(client).getByRole('region', { name: 'Ações do personagem' });
    const execute = (client: Page) => actions(client).getByRole('button', { name: 'Executar Investida' });
    for (const [client, , name] of players) {
      const owner = client === page;
      await client.route('**/rooms/' + room + '/encounter', route =>
        route.fulfill({ json: { can_manage: owner, room_open: true, candidates: [], encounter } }));
      if (!voice) await client.route('**/characters/*/lobby', route => route.fulfill({ json: {
        can_manage: owner, messages: [], rooms: [{
          chat: { id: chat, name: 'Bosque', game_system_id: system, description: null, status: 'active',
            created_at: timestamp, max_players: null, player_count: 2, is_member: true, has_player_seat: true,
            can_manage: owner, permissions: { view: true, enter: true, write: true } },
          kind: 'locality', featured: false, host_name: 'Mestre',
        }],
      } }));
      await client.goto(client.url().split('?')[0] + (voice ? '?mode=voice&tableId=' : '?chatId=') + room);
      const panel = client.locator('.room-encounter');
      await panel.locator('summary').first().click();
      await expect(panel.getByRole('heading', { name: 'Travessia' })).toBeVisible();
      await expect(panel).toContainText('Rodada 1 · Turno 1 · Bruma');
      await expect(panel).toContainText('Luar');
      await expect(panel.getByRole('button', { name: 'Avançar turno' })).toHaveCount(owner ? 1 : 0);
      await client.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
      await expect(sheet(client).getByRole('heading', { name, exact: true })).toBeVisible();
      await sheet(client).getByRole('button', { name: 'Ficha compacta' }).click();
      await expect(sheet(client).getByRole('group', { name: 'Atributos em jogo' })).toContainText('Vigor');
      await expect(sheet(client)).not.toContainText('Segredo');
      await expect(actions(client)).toContainText('Custo de 2 de Energia');
      await expect(actions(client)).toContainText('1 / 1 usos por ciclo');
      await expect(execute(client)).toBeEnabled();
    }
    const state = async (index: number) => (await request.get(qa + 'action-state?character=' + participants[index]!.character_id)).json();
    const untouched = { receipts: [], balances: { energy: 5 }, effects: {}, uses: {}, deadlines: {} };
    expect(await state(0)).toEqual(untouched);
    expect(await state(1)).toEqual(untouched);
    const commands: { request_id: string }[] = [];
    const results: unknown[] = [];
    await page.route('**/characters/*/actions/dash', async route => {
      commands.push(route.request().postDataJSON());
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      results.push(await response.json());
      if (commands.length === 1) await route.abort();
      else await route.fulfill({ response });
    });
    await execute(page).click();
    await expect(actions(page).getByRole('alert')).toBeVisible();
    const committed = await state(0);
    expect(commands[0]!.request_id).toBeTruthy();
    expect(results[0]).toMatchObject({ action_key: 'dash', cost: 2,
      roll: { rolls: [6], attribute_key: 'vigor', attribute_modifier: 3, total: 9 } });
    expect(committed).toMatchObject({ receipts: [commands[0]!.request_id], balances: { energy: 3 },
      effects: { focus: { active: true, revision: 1 } }, uses: { dash: 1 }, deadlines: { dash: expect.any(Number) } });
    expect(committed.deadlines.dash).toBeGreaterThan(Date.now());
    await execute(page).click();
    await expect(actions(page)).toContainText('Investida executada. Consumo de 2 de Energia.');
    expect(commands).toEqual([commands[0], commands[0]]);
    expect(results).toEqual([results[0], results[0]]);
    expect(await state(0)).toEqual(committed);
    await expect(execute(page)).toBeDisabled();
    await expect(actions(page)).toContainText('Recarga em andamento');
    await expect(execute(guest)).toBeEnabled();
    await expect(actions(guest)).not.toContainText('Investida executada');
    expect(await state(1)).toEqual(untouched);
    await expect(actions(page)).toContainText('1 / 1 usos por ciclo', { timeout: 12_000 });
    await expect(execute(page)).toBeEnabled();
    expect(Date.now()).toBeGreaterThanOrEqual(committed.deadlines.dash);
    expect(await state(0)).toEqual(committed);
    expect(await state(1)).toEqual(untouched);
    expect(commands).toHaveLength(2);
  } finally { await guest.close(); }
});
