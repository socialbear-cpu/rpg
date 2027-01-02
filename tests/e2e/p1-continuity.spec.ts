import { captureLayout, viewportPng, zoomTest } from './zoom-fixture';
import { readdirSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';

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
          await expect(page.getByRole('link', { name: 'Gerenciar salas e permissões' })).toHaveCount(id === memberSystem ? 0 : 1);
          await expect(page.getByRole('button', { name: 'Criar chat', exact: true })).toHaveCount(id === system ? 1 : 0);
          await expect(page.locator('#lobby-events')).toHaveCount(id === system ? 1 : 0);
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
    await expect(page.getByRole('link', { name: 'Entrar com ' + other.hero })).toBeVisible();
    await expect(link).toHaveAttribute('href', '/systems/' + current.id + '/home/' + current.character);
    await link.click();
    await expect(page).toHaveURL('/systems/' + current.id + '/home/' + current.character);
    await expect(page.getByRole('button', { name: new RegExp(current.room) })).toBeVisible();
    await expect(page.getByText(other.room, { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Mais ações', exact: true }).click();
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

for (const width of [360, 390, 768, 1024, 1440]) test('ORG-09 saguão e teclado ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 850 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const capture = async (mode: string) => {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect.soft(overflow, mode).toBeLessThanOrEqual(1);
    if (process.env.ORG09_CAPTURE) await page.screenshot({
      path: '.test-tools/' + process.env.ORG09_CAPTURE + '/' + width + '-' + mode + '.png',
      animations: 'disabled', caret: 'hide', fullPage: true,
    });
  };
  await login(page);
  await expect(page.getByRole('button', { name: 'Jogar no sistema Órbita de Aço' })).toBeVisible();
  await capture('painel');
  await create(page, 'Guardiã da Passagem do Norte');
  await page.getByRole('button', { name: 'Entrar com Guardiã da Passagem do Norte' }).click();
  const draft = page.getByRole('textbox', { name: 'Mensagem para o sistema' });
  await draft.fill('Rascunho da travessia');
  await expect(draft).toHaveValue('Rascunho da travessia');
  const home = page.url();
  const expand = page.getByRole('button', { name: 'Ampliar', exact: true });
  for (const mode of ['normal', 'ampliado', 'voz']) {
    if (mode === 'ampliado') {
      await expand.press('Enter');
      await expect(page.getByRole('button', { name: 'Voltar ao saguão' })).toBeVisible();
    }
    if (mode === 'voz') {
      await page.goto(home + '?mode=voice&tableId=' + table);
      await expect(page.getByRole('heading', { name: 'Mesa de voz sintética' })).toBeVisible();
    }
    const sheet = page.getByRole('button', { name: 'Abrir ficha', exact: true });
    await expect(sheet).toHaveCount(1);
    await expect(sheet).toBeVisible();
    await capture(mode);
    await sheet.press('Tab');
    const inventory = page.getByRole('button', { name: 'Abrir inventário', exact: true });
    await expect(inventory).toBeFocused();
    const focus = await inventory.evaluate(button => {
      const style = getComputedStyle(button);
      return { visible: button.matches(':focus-visible'), outline: style.outlineStyle,
        width: parseFloat(style.outlineWidth), height: button.getBoundingClientRect().height };
    });
    expect.soft(focus.visible, mode).toBe(true);
    expect.soft(focus.outline, mode).not.toBe('none');
    expect.soft(focus.width, mode).toBeGreaterThanOrEqual(2);
    if (mode === 'voz') {
      expect.soft(focus.height).toBeGreaterThanOrEqual(44);
      const shortcuts = page.getByRole('button', { name: /^Abrir (ficha|inventário|loja)$/ });
      await expect(shortcuts).toHaveCount(3);
      const boxes = await shortcuts.evaluateAll(buttons => buttons.map(button => {
        const { top, width, height } = button.getBoundingClientRect();
        return { top, width, height };
      }));
      expect(new Set(boxes.map(box => box.top)).size).toBe(1);
      expect(boxes.every(box => box.width >= 44 && box.height >= 44)).toBe(true);
      await expect(page.getByRole('button', { name: 'Voltar ao saguão' })).toBeVisible();
    }
    await page.keyboard.press('Shift+Tab');
    await expect(sheet).toBeFocused();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Ficha do personagem' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Guardiã da Passagem do Norte' })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect.soft(dialog.locator(':focus'), mode).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(sheet).toBeFocused();
    if (mode === 'ampliado') {
      await expect(page.getByRole('button', { name: 'Voltar ao saguão' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(expand).toBeFocused();
      await expect(draft).toHaveValue('Rascunho da travessia');
    }
  }
});

for (const [width, zoom] of [[360, 1], [1440, 1], [1440, 2], [1280, 4]] as const) {
  zoomTest('ORG-09 painéis ' + width + ' zoom ' + zoom, async ({ zoomPage }) => {
    const page = await zoomPage(width, zoom);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await login(page);
    await create(page, 'Aurora da Passagem do Norte');
    await page.getByRole('button', { name: 'Entrar com Aurora da Passagem do Norte' }).click();
    await expect(page.getByRole('button', { name: 'Abrir ficha', exact: true })).toBeVisible();
    const character = page.url().split('/home/')[1]!.split('?')[0]!;
    const item = { item_id: invitation, item_name: 'Amuleto da passagem entre os mundos', item_type: 'equipment' };
    const inventory = '**/me/characters/' + character + '/inventory';
    const store = '**/game-systems/' + system + '/store?character_id=*';
    const sheet = '**/game-systems/' + system + '/character-sheet?character_id=*';
    await page.route(inventory, r => r.fulfill({ json: { character: { id: character, game_system_id: system },
      stacks: [{ ...item, stack_id: invitation, quantity: 2, description: 'Item de teste', metadata: {}, rules_data: {} }] } }));
    await page.route(store, r => r.fulfill({ json: { character_id: character, balance: 50, currency_name: 'Rubis',
      offers: [{ ...item, store_product_id: invitation, price: 12, is_available: true }] } }));
    const writes: string[] = [];
    page.on('request', r => { if (r.method() === 'POST' && /purchase|consume/.test(r.url())) writes.push(r.url()); });
    for (const [tool, title, path] of [
      ['ficha', 'Ficha do personagem', sheet],
      ['inventário', 'Inventário', inventory],
      ['loja', 'Loja do sistema', store],
    ] as const) {
      const trigger = page.getByRole('button', { name: 'Abrir ' + tool, exact: true });
      const dialog = page.getByRole('dialog', { name: title, exact: true });
      const checkScroll = async () => {
        if (zoom === 1) return;
        const remaining = () => dialog.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop);
        await page.keyboard.press('Control+Home');
        await expect.poll(() => dialog.evaluate(el => el.scrollTop)).toBeLessThan(2);
        const distance = await remaining();
        if (distance <= 1) return;
        await page.keyboard.press('PageDown');
        await expect.poll(remaining).toBeLessThan(distance);
        await page.keyboard.press('Control+End');
        await expect.poll(remaining).toBeLessThan(2);
        if (tool !== 'loja') {
          await expect(dialog.getByRole('tab', { selected: true, name: tool === 'ficha' ? /^Ficha$/ : /^Inventário/ })).toBeFocused();
        }
        await checkRenderedText(page, dialog, [width, zoom, tool, 'fim'].join('-'));
      };
      const checkFocus = async () => {
        const focused = dialog.locator(':focus');
        await expect(focused).toHaveCount(1);
        const visible = await focused.evaluate(control => {
          const rect = control.getBoundingClientRect();
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return control.contains(hit) && control.matches(':focus-visible') &&
            getComputedStyle(control).outlineStyle !== 'none';
        });
        expect.soft(visible, title + ' · foco visível').toBe(true);
        const name = await focused.getAttribute('aria-label') || (await focused.innerText()).replace(/\s+/g, ' ').trim();
        await checkOutline(page, focused, [width, zoom, tool, name].join('-'));
        if (zoom === 1 && await focused.locator('svg').count()) await checkIcon(page, name, focused);
      };
      const check = async (state: string) => {
        const label = width + '-' + zoom + '-' + tool + '-' + state;
        const geometry = await dialog.evaluate(element => {
          const rect = element.getBoundingClientRect();
          const overflow = [element, ...element.querySelectorAll<HTMLElement>('.bifrost-modal-body, [role=tabpanel], .store-card')]
            .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className + ':' + (el.scrollWidth - el.clientWidth));
          return { outside: rect.left < -1 || rect.right > innerWidth + 1 || rect.top < -1 || rect.bottom > innerHeight + 1, overflow };
        });
        expect.soft(geometry, label).toEqual({ outside: false, overflow: [] });
        const contrast = await dialog.evaluate(root => {
          const rgb = (color: string) => color.match(/[\d.]+/g)?.map(Number) ?? [];
          const luminance = (channels: number[]) => channels.slice(0, 3).reduce((sum, c, i) => {
            const v = c / 255;
            return sum + [0.2126, 0.7152, 0.0722][i]! * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          }, 0);
          const ratios: number[] = [];
          const failures: string[] = [];
          for (const el of root.querySelectorAll<HTMLElement>('*')) {
            if (!el.offsetWidth || !el.offsetHeight || el.matches(':disabled,option') ||
              !Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent?.trim())) continue;
            const style = getComputedStyle(el);
            const ink = rgb(style.color);
            if (ink.length !== 3) continue;
            // Sample only opaque solid surfaces. Gradients need visual review.
            for (let p: HTMLElement | null = el; p; p = p.parentElement) {
              const layer = getComputedStyle(p);
              if (layer.backgroundImage !== 'none' || layer.opacity !== '1') break;
              const bg = rgb(layer.backgroundColor);
              if (bg[3] === 0) continue;
              if (bg.length !== 3) break;
              const a = luminance(ink), b = luminance(bg);
              const ratio = (Math.max(a,b) + 0.05) / (Math.min(a,b) + 0.05);
              ratios.push(ratio);
              const large = parseFloat(style.fontSize) >= (Number(style.fontWeight) >= 700 ? 18.67 : 24);
              if (ratio < (large ? 3 : 4.5)) failures.push(el.className + ' ' + ratio.toFixed(2));
              break;
            }
          }
          return { count: ratios.length, min: Math.min(...ratios).toFixed(2), failures };
        });
        console.log('ORG09_CONTRAST', label, contrast.count, contrast.min, contrast.failures.join(', '));
        expect.soft(contrast.count, label).toBeGreaterThan(0);
        expect.soft(contrast.failures, label).toEqual([]);
        await checkRenderedText(page, dialog, label);
        await captureLayout(page, label);
      };
      await page.route(path, r => r.fulfill({ status: 503, json: { error: 'Serviço temporariamente indisponível.' } }), { times: 1 });
      await trigger.press('Enter');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('alert')).toBeVisible({ timeout: 3000 });
      await check('erro');
      if (zoom === 1 && tool !== 'loja') {
        await checkIcon(page, 'Atualizar dados', dialog.getByRole('button', { name: 'Atualizar dados' }));
      }
      const retry = dialog.getByRole('button', { name: 'Tentar novamente' });
      for (let i = 0; i < 16 && !await retry.evaluate(b => b.matches(':focus')); i++) {
        await page.keyboard.press('Tab');
      }
      await expect(retry).toBeFocused();
      await checkFocus();
      await expect.soft(retry).toBeInViewport({ ratio: 0.9 });
      await page.keyboard.press('Enter');
      await expect(dialog.getByRole('alert')).toHaveCount(0);
      if (tool === 'loja') {
        const buy = dialog.getByRole('button', { name: 'Comprar', exact: true });
        await expect(buy).toBeEnabled();
        await check('ok');
        await buy.press('Enter');
        await expect(dialog.getByRole('button', { name: 'Cancelar compra' })).toBeFocused();
        await check('confirmar');
        await checkFocus();
        await checkScroll();
        await page.keyboard.press('Enter');
        await expect(buy).toBeFocused();
        await checkFocus();
        await expect(dialog.getByRole('button', { name: 'Confirmar compra' })).toHaveCount(0);
      } else {
        await expect(dialog.getByRole('button', { name: 'Atualizar dados' })).toBeEnabled();
        const first = dialog.getByRole('tab', { name: 'Ficha', exact: true });
        const last = dialog.getByRole('tab', { name: /^Inventário/ });
        await expect(tool === 'inventário' ? last : first).toBeFocused();
        await checkFocus();
        await checkScroll();
        if (tool === 'inventário') {
          const search = dialog.getByRole('searchbox', { name: 'Buscar no inventário' });
          await expect(search).toBeVisible();
          await check('ok');
          for (let i = 0; i < 12 && !await search.evaluate(el => el.matches(':focus')); i++) await page.keyboard.press('Tab');
          await expect(search).toBeFocused();
          await search.fill('inexistente');
          await checkRenderedText(page, search, width + '-busca-inventário');
          await expect(dialog.getByText(item.item_name, { exact: true })).toHaveCount(0);
          await check('sem-resultados');
          await search.clear();
        } else await check('ok');
        await first.press('End');
        await expect(last).toBeFocused();
        await checkFocus();
        await expect(last).toHaveAttribute('aria-selected', 'true');
        await last.press('Home');
        await expect(first).toBeFocused();
        await expect(first).toHaveAttribute('aria-selected', 'true');
      }
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
    }
    expect(writes).toEqual([]);
  });
}

// Hide glyphs without changing currentColor, layout or the layers behind text.
async function checkRenderedText(page: Page, target: Locator, label: string) {
  const mask = await page.addStyleTag({ content: 'dialog, dialog *, input, textarea, ::placeholder { -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important }' });
  let png: string;
  try {
    await expect(target).toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)');
    png = await viewportPng(page);
  } finally {
    await mask.evaluate(el => el.remove());
  }
  const result = await target.evaluate(async (root, data) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0);
    const lum = (rgb: number[]) => rgb.reduce((sum, c, i) => {
      const v = c / 255;
      return sum + [0.2126, 0.7152, 0.0722][i]! * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    }, 0);
    const failures = new Set<string>();
    let count = 0, min = 21;
    function sample(el: Element, rects: DOMRect[], text: string, pseudo?: string) {
      const style = getComputedStyle(el, pseudo);
      const large = parseFloat(style.fontSize) >= (Number(style.fontWeight) >= 700 ? 18.67 : 24);
      const ink = style.color.match(/[\d.]+/g)!.map(Number);
      const alpha = (ink[3] ?? 1) * Number(style.opacity);
      for (const rect of rects) {
        for (const fraction of [0.1, 0.5, 0.9]) {
          const x = rect.left + rect.width * fraction, y = rect.top + rect.height / 2;
          if (document.elementFromPoint(x, y) !== el) continue;
          const pixel = ctx.getImageData(Math.floor(x * image.width / innerWidth), Math.floor(y * image.height / innerHeight), 1, 1);
          const bg = Array.from(pixel.data.slice(0, 3));
          const a = lum(bg), b = lum(bg.map((c, i) => c + (ink[i]! - c) * alpha));
          const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          count++;
          min = Math.min(min, ratio);
          if (ratio < (large ? 3 : 4.5)) failures.add(text.slice(0, 22) + ' ' + ratio.toFixed(2));
        }
      }
    }
    if (root instanceof HTMLInputElement || root instanceof HTMLTextAreaElement) {
      sample(root, [root.getBoundingClientRect()], root.value || root.placeholder, root.value ? undefined : '::placeholder');
    } else {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const el = node.parentElement!;
        if (!node.textContent?.trim() || el.closest('svg,option,:disabled') || !el.checkVisibility({ opacityProperty: true })) continue;
        range.selectNodeContents(node);
        sample(el, Array.from(range.getClientRects()), node.textContent.trim());
      }
    }
    return { count, min: min.toFixed(2), failures: [...failures] };
  }, png);
  console.log('ORG09_RENDERED', label, result.count, result.min, result.failures.join(', '));
  expect.soft(result.count, label).toBeGreaterThan(0);
  expect.soft(result.failures, label).toEqual([]);
}

// Compare the middle of each outline edge with the gap next to the control.
async function checkOutline(page: Page, control: Locator, label: string) {
  const png = await viewportPng(page);
  const ratios = await control.evaluate(async (el, encoded) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + encoded;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const luminance = (x: number, y: number) => {
      const pixel = context.getImageData(Math.floor(x * image.width / innerWidth),
        Math.floor(y * image.height / innerHeight), 1, 1).data;
      const linear = (c: number) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      return 0.2126 * linear(pixel[0]! / 255) + 0.7152 * linear(pixel[1]! / 255) + 0.0722 * linear(pixel[2]! / 255);
    };
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const gap = parseFloat(style.outlineOffset);
    const distance = gap + parseFloat(style.outlineWidth) / 2;
    return ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).map(([dx, dy]) => {
      const x = r.x + (1 + dx!) * r.width / 2;
      const y = r.y + (1 + dy!) * r.height / 2;
      const sample = (d: number) => luminance(x + dx * d, y + dy * d);
      const a = sample(distance);
      const b = sample(gap / 2);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
  }, png);
  console.log('ORG09_FOCUS', label, ratios.map(n => n.toFixed(2)).join(' '));
  expect.soft(Math.min(...ratios), label).toBeGreaterThanOrEqual(3);
}

// Sample rendered pixels so gradients and translucent backgrounds are included.
async function checkIcon(page: Page, name: string, control = page.getByRole('button', { name, exact: true })) {
  const icon = control.locator('svg');
  const png = await icon.screenshot({ animations: 'disabled', scale: 'css' });
  const ratio = await page.evaluate(async encoded => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + encoded;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    const linear = (v: number) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    const samples: number[] = [];
    for (let i = 0; i < pixels.length; i += 4) {
      samples.push(0.2126 * linear(pixels[i]! / 255) + 0.7152 * linear(pixels[i + 1]! / 255)
        + 0.0722 * linear(pixels[i + 2]! / 255));
    }
    samples.sort((a, b) => a - b);
    const percentile = (p: number) => samples[Math.floor(samples.length * p)]!;
    return (percentile(0.95) + 0.05) / (percentile(0.05) + 0.05);
  }, png.toString('base64'));
  console.log('ORG09_ICON', page.viewportSize()?.width, name, ratio.toFixed(2));
  expect.soft(ratio, name).toBeGreaterThanOrEqual(3);
}

for (const [width, zoom] of [[360, 1], [1440, 1], [1440, 2], [1280, 4]] as const) {
  zoomTest('ORG-09 conversas ' + width + ' zoom ' + zoom, async ({ zoomPage }) => {
    const page = await zoomPage(width, zoom);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await login(page);
    await create(page, 'Runa');
    const chats = ['Porto da Névoa', 'Salão dos viajantes'].map((name, index) => ({
      id: index ? chat.slice(0, -1) + '2' : chat, name, game_system_id: system, description: 'Encontro de viajantes',
      status: 'active', created_at: '2026-12-19T13:00:00Z', max_players: null, player_count: 2,
      permissions: { view: true, enter: true, write: true }, is_member: true, has_player_seat: true, can_manage: false,
    }));
    const messages = (name: string) => Array.from({ length: 18 }, (_, index) => ({
      id: 'd6000000-0000-4000-8000-' + String(index + 1).padStart(12, '0'),
      author_name: 'Guardiã das Passagens', character_name: 'Guardiã das Passagens',
      character_id: invitation, created_at: '2026-12-19T13:00:00Z',
      content: index === 16 ? 'Mapa da rota ' + 'norte'.repeat(29) : name + ' · relato ' + (index + 1),
    }));
    const writes: string[] = [];
    let resumed = false;
    let revoked = false;
    page.on('request', request => {
      if (request.method() === 'POST' && /\/(messages|rolls|membership)$/.test(request.url())) writes.push(request.url());
    });
    await page.route('**/characters/*/lobby', route => route.fulfill({ json: {
      can_manage: false, messages: messages('Geral'), rooms: chats.map(room => ({
        chat: room, kind: 'locality', featured: false, host_name: 'Mestre',
      })),
    } }));
    await page.route('**/me/characters/*/chats', route => route.fulfill({ json: { chats: revoked ? chats.slice(1) : chats } }));
    for (const room of chats) {
      await page.route('**/chats/' + room.id + '/messages', route => {
        if (revoked && room.id === chat) return route.fulfill({ status: 403, json: { error: 'Acesso encerrado' } });
        const feed = messages(room.name);
        if (resumed && room.id === chat) feed.at(-1)!.content = 'A balsa retornou';
        return route.fulfill({ json: { messages: feed, participants: [], commands: [] } });
      });
    }
    await page.getByRole('button', { name: 'Entrar com Runa' }).click();
    const general = page.getByRole('textbox', { name: 'Mensagem para o sistema' });
    const first = page.getByRole('textbox', { name: 'Mensagem para Porto da Névoa' });
    const second = page.getByRole('textbox', { name: 'Mensagem para Salão dos viajantes' });
    const room = page.getByRole('region', { name: 'Sala Porto da Névoa' });
    const inspect = async (mode: string) => {
      const size = await page.evaluate(() => ({
        width: innerWidth, overflow: document.documentElement.scrollWidth - innerWidth,
        lists: [...document.querySelectorAll('ol[aria-live]')].filter(el => el.clientWidth > 0)
          .map(el => el.scrollWidth - el.clientWidth),
      }));
      expect(size.width).toBe(width / zoom);
      expect.soft(size.overflow, mode).toBeLessThanOrEqual(1);
      expect.soft(size.lists, mode).toEqual([0]);
      if (zoom === 1) {
        if (mode === 'geral') {
          for (const tool of ['ficha', 'inventário', 'loja']) await checkIcon(page, 'Abrir ' + tool);
        }
        await checkIcon(page, mode === 'geral' ? 'Enviar mensagem para o sistema' : 'Enviar mensagem');
      }
      const composer = mode === 'geral' ? general : first;
      await composer.focus();
      const reachable = await composer.evaluate(el => {
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        const r = el.getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el;
      });
      expect.soft(reachable, mode).toBe(true);
      await captureLayout(page, width + '-' + zoom + '-' + mode, true);
    };
    await expect(page.getByText('Geral · relato 18', { exact: true })).toBeVisible();
    await general.focus();
    await checkRenderedText(page, general, width + '-dica-geral');
    await general.fill('Notas gerais');
    await inspect('geral');
    await page.getByRole('button', { name: /^Porto da Névoa/ }).press('Enter');
    await expect(room.getByText('Porto da Névoa · relato 18')).toBeVisible();
    await first.focus();
    await checkRenderedText(page, first, width + '-dica-sala');
    await first.fill('Notas do porto');
    await inspect('sala');
    await room.getByText('Sobre o chat e histórico', { exact: true }).press('Enter');
    const filter = room.getByRole('searchbox', { name: 'Buscar no histórico' });
    await page.keyboard.press('Tab');
    await expect(filter).toBeFocused();
    await checkRenderedText(page, filter, width + '-dica-histórico');
    await filter.fill('relato 12');
    await checkRenderedText(page, filter, width + '-busca-histórico');
    await expect(room.getByRole('listitem')).toHaveCount(1);
    await expect(room.getByText('Porto da Névoa · relato 12')).toBeVisible();
    await filter.clear();
    await expect(room.getByRole('listitem')).toHaveCount(18);
    await room.getByText('Sobre o chat e histórico', { exact: true }).press('Enter');
    await page.getByRole('button', { name: /^Salão dos viajantes/ }).press('Enter');
    await expect(second).toHaveValue('');
    await expect(page.getByText('Salão dos viajantes · relato 18')).toBeVisible();
    await second.fill('Notas do salão');
    await page.goBack();
    await expect(first).toHaveValue('Notas do porto');
    await expect(page.getByText('Salão dos viajantes · relato 18')).toHaveCount(0);
    await page.getByRole('button', { name: 'Ampliar', exact: true }).press('Enter');
    await expect(first).toHaveValue('Notas do porto');
    await inspect('ampliado');
    await page.context().setOffline(true);
    await expect(room.getByRole('alert')).toContainText('Sem conexão');
    await expect(first).toHaveValue('Notas do porto');
    resumed = true;
    await page.context().setOffline(false);
    await expect(room.getByText('A balsa retornou')).toBeVisible();
    await expect(room.getByRole('alert')).toHaveCount(0);
    await expect(first).toHaveValue('Notas do porto');
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(first).toHaveValue('Notas do porto');
    await page.getByRole('button', { name: /^Salão dos viajantes/ }).press('Enter');
    await expect(second).toHaveValue('Notas do salão');
    await page.getByRole('button', { name: 'Chat geral', exact: true }).press('Enter');
    await expect(general).toHaveValue('Notas gerais');
    await page.getByRole('button', { name: /^Porto da Névoa/ }).press('Enter');
    await expect(first).toHaveValue('Notas do porto');
    revoked = true;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(first).toHaveCount(0);
    await expect(page.getByText('A balsa retornou')).toHaveCount(0);
    expect(writes).toEqual([]);
  });
}

test('ORG-09 lobby roles refresh gallery and chat shortcuts on focus', async ({ page }) => {
  await login(page);
  await create(page, 'Lume');
  let role = 'user';
  await page.route('**/api/v1/me/system-memberships', route => route.fulfill({ json: {
    is_platform_admin: false, memberships: [{ game_system_id: system, game_system_name: 'Campanha', role }],
  } }));
  const refresh = async (next: string) => {
    role = next;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  };
  const gallery = page.getByRole('link', { name: 'Configurações de chats' });
  await expect(gallery).toBeVisible();
  const requests = page.getByRole('button', { name: 'Pedidos de criação' });
  await requests.press('Enter');
  await expect(requests).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('button', { name: 'Atualizar pedidos' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(requests).toHaveAttribute('aria-expanded', 'false');
  await expect(requests).toBeFocused();
  await refresh('user');
  await expect(gallery).toHaveCount(0);
  await refresh('mod');
  await expect(gallery).toHaveAttribute('href', '/dashboard/systems/' + system + '/manage#localities');
  await page.getByRole('button', { name: 'Entrar com Lume' }).click();
  await page.getByRole('button', { name: 'Mais ações', exact: true }).click();
  const manage = page.getByRole('link', { name: 'Gerenciar Chat', exact: true });
  await expect(manage).toBeVisible();
  await expect(page.getByRole('button', { name: 'Criar mesa' })).toHaveCount(0);
  await refresh('user');
  await expect(manage).toHaveCount(0);
  await refresh('owner');
  await expect(manage).toBeVisible();
});

test('ORG-09 lobby roles fail closed and recover settings without characters', async ({ page }) => {
  await login(page);
  let failed = true;
  let reads = 0;
  await page.route('**/api/v1/me/system-memberships', route => failed
    ? route.fulfill({ status: 503, json: { message: 'Indisponível' } })
    : route.continue());
  page.on('request', request => {
    if (request.url().includes('/game-systems/' + system + '/characters')) reads++;
  });
  await page.goto('/systems/' + system + '/lobby-settings');
  await expect(page.getByRole('heading', { name: 'Não foi possível carregar a configuração' })).toBeVisible();
  await expect(page.locator('#lobby-tools, #lobby-events')).toHaveCount(0);
  failed = false;
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.getByLabel('Nome do chat')).toBeVisible();
  expect(reads).toBe(0);
  await page.getByRole('link', { name: 'Voltar aos personagens' }).click();
  await expect(page).toHaveURL(entry);
});

for (const [role, id] of [['titular', system], ['moderador', modSystem], ['jogador', memberSystem]] as const) {
  for (const legacy of ['rooms', 'master']) test('ORG-09 legacy room return ' + role + ' ' + legacy, async ({ page }) => {
    await login(page);
    const origin = '/friends';
    const destination = '/dashboard/systems/' + id + '/manage#localities';
    const verify = async () => {
      await expect(page).toHaveURL(destination);
      if (id === memberSystem) {
        await expect(page.getByRole('heading', { name: 'Você não pode gerenciar este sistema' })).toBeVisible();
        await expect(page.getByLabel('Buscar chat', { exact: true })).toHaveCount(0);
      } else {
        await expect(page.getByLabel('Buscar chat', { exact: true })).toBeVisible();
      }
      await expect(page.getByRole('button', { name: 'Criar chat', exact: true })).toHaveCount(id === system ? 1 : 0);
    };
    await page.goto(origin);
    await page.goto('/systems/' + id + '/' + legacy);
    await verify();
    await page.goBack();
    await expect(page).toHaveURL(origin);
    await page.goForward();
    await verify();
    const exit = id === memberSystem && legacy === 'master'
      ? page.getByRole('button', { name: 'Voltar aos sistemas' })
      : page.getByRole('link', { name: /Voltar aos sistemas/ });
    await exit.press('Enter');
    await expect(page).toHaveURL('/dashboard');
    await page.goBack();
    await expect(page).toHaveURL(origin);
  });
}

test('ORG-09 legacy room draft protects fallback exit', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined, configurable: true }));
  await login(page);
  await page.goto('/friends');
  await page.goto('/systems/' + system + '/rooms');
  await page.getByRole('button', { name: 'Editar Bosque sintético', exact: true }).click();
  const limit = page.getByLabel('Máximo de jogadores');
  await limit.fill('37');
  const exit = page.getByRole('link', { name: /Voltar aos sistemas/ });
  const dialog = page.getByRole('dialog', { name: 'Alterações não salvas' });
  await exit.press('Enter');
  await dialog.getByRole('button', { name: 'Permanecer na página' }).click();
  await expect(limit).toHaveValue('37');
  await exit.press('Enter');
  await dialog.getByRole('button', { name: 'Descartar alterações' }).click();
  await expect(page).toHaveURL('/dashboard');
  await page.goBack();
  await expect(page).toHaveURL('/friends');
});
