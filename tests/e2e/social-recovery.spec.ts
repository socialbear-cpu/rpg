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

test('ORG-09 friends isolates invitations and retries without repeating a response', async ({ page }) => {
  let reads = 0, answers = 0, failed = false;
  await page.route('**/api/v1/me/friends', route => {
    reads++;
    return route.fulfill({ json: { friends: [], incoming_requests: [], outgoing_requests: [] } });
  });
  await page.route('**/api/v1/me/social-invitations', route => route.fulfill(failed
    ? { status: 503, json: { error: 'Falha simulada' } }
    : { json: { owner_approvals: [], recipient_invitations: answers ? [] : [
      { id: 'qa-invite', username: 'aurora', system_name: 'Torre', status: 'pending' },
    ] } }));
  await page.route('**/api/v1/social-invitations/qa-invite/respond', route => {
    expect(route.request().postDataJSON().decision).toBe('decline');
    answers++;
    failed = true;
    return route.fulfill({ json: { status: 'declined' } });
  });
  await page.goto('/friends');
  await page.locator('#friend-search').fill('aurora');
  const requests = page.locator('#friends-tab-requests');
  await requests.click();
  await expect(page.getByText('Tudo em dia por aqui')).toBeVisible();
  await requests.press('ArrowRight');
  const tab = page.locator('#friends-tab-invitations');
  const decline = page.getByRole('button', { name: 'Recusar', exact: true });
  await decline.click();
  await expect(page.getByText('Convite recusado.')).toBeVisible();
  await expect(page.getByText(/Não foi possível carregar os convites/)).toBeVisible();
  await expect(decline).toHaveCount(0);
  await expect(tab).toBeFocused();
  await tab.press('ArrowLeft');
  await expect(page.getByText('Tudo em dia por aqui')).toBeVisible();
  await requests.press('ArrowRight');
  failed = false;
  await page.getByRole('button', { name: 'Tentar novamente' }).press('Enter');
  await expect(page.getByText('A próxima aventura vem aí')).toBeVisible();
  await expect(tab).toBeFocused();
  await expect(page.locator('#friend-search')).toHaveValue('aurora');
  expect([answers, reads]).toEqual([1, 1]);
});

test('ORG-09 friends keeps accepted chat available while requests recover', async ({ page }) => {
  let failed = true, answers = 0, inboxReads = 0;
  await page.route('**/api/v1/me/friends', route => route.fulfill(failed
    ? { status: 503, json: { error: 'Falha simulada' } }
    : { json: { friends: [], outgoing_requests: [], incoming_requests: answers ? [] : [
      { id: 'qa-request', username: 'lume', user_id: 'qa-player', display_name: 'Lume' },
    ] } }));
  await page.route('**/api/v1/me/social-invitations', route => {
    inboxReads++;
    return route.fulfill({ json: { owner_approvals: [], recipient_invitations: [
      { id: 'qa-chat', username: 'aurora', system_name: 'Torre', chat_id: 'qa-room', chat_name: 'Ponte', status: 'accepted' },
    ] } });
  });
  await page.route('**/api/v1/friend-requests/qa-request/respond', route => {
    expect(route.request().postDataJSON().decision).toBe('accept');
    answers++;
    return route.fulfill({ json: { status: 'accepted' } });
  });
  await page.goto('/friends');
  const requests = page.locator('#friends-tab-requests');
  await requests.click();
  const retry = page.getByRole('button', { name: 'Tentar novamente' });
  await expect(retry).toBeVisible();
  await expect(page.getByText('Tudo em dia por aqui')).toHaveCount(0);
  await requests.press('ArrowRight');
  const resume = page.getByRole('button', { name: 'Continuar no chat' });
  await expect(resume).toBeVisible();
  await requests.click();
  failed = false;
  await retry.click();
  await page.getByRole('button', { name: 'Aceitar', exact: true }).press('Enter');
  await expect(page.getByText('Pedido aceito.')).toBeVisible();
  await expect(page.getByText('Tudo em dia por aqui')).toBeVisible();
  await expect(requests).toBeFocused();
  await requests.press('ArrowRight');
  await expect(resume).toBeVisible();
  expect([answers, inboxReads]).toEqual([1, 1]);
});

for (const width of [360, 1440]) test('ORG-09 messages notification and drafts ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 850 });
  let lists = 0, writes = 0;
  const histories: string[] = [];
  let incoming = false;
  const people = ['Ayla', 'Lume'].map((name, i) => ({
    id: 'dm' + i, user_id: name, sender_user_id: name, display_name: name, username: name.toLowerCase(),
    content: 'Olá de ' + name, created_at: '2026-12-20T12:00:00Z',
  }));
  await page.route('**/api/v1/direct-messages', route => {
    lists++;
    return route.fulfill({ json: { conversations: people } });
  });
  await page.route('**/api/v1/direct-messages/*', route => {
    const id = route.request().url().split('/').at(-1)!;
    if (route.request().method() === 'POST') {
      expect(id).toBe('Lume');
      writes++;
      return route.fulfill({ json: { status: 'sent' } });
    }
    histories.push(id);
    const messages = people.filter(person => person.user_id === id);
    if (incoming && id === 'Lume') messages.push({ ...messages[0], id: 'new', content: 'Cheguei', created_at: '2026-12-20T12:05:00Z' });
    return route.fulfill({ json: { messages } });
  });
  const bell = page.getByRole('button', { name: /^(Abrir )?[Nn]otificações$/ }).first();
  await bell.click();
  await page.getByRole('button', { name: 'Mensagem de Lume' }).click();
  const dialog = page.getByRole('dialog');
  const text = dialog.getByRole('textbox', { name: 'Mensagem para Lume' });
  await expect(text).toBeVisible();
  await expect(dialog.locator('.messages-timeline')).toContainText('Olá de Lume');
  expect(histories).toEqual(['Lume']);
  await text.fill('Rascunho');
  incoming = true;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(dialog.locator('.messages-timeline')).toContainText('Cheguei');
  await expect(text).toHaveValue('Rascunho');
  const back = dialog.getByRole('button', { name: 'Voltar às conversas' });
  if (width === 360) await back.click();
  await dialog.locator('.messages-inbox-row').filter({ hasText: 'Ayla' }).click();
  const other = dialog.getByRole('textbox', { name: 'Mensagem para Ayla' });
  await expect(other).toHaveValue('');
  await other.fill('Outro');
  if (width === 360) await back.click();
  const lume = dialog.locator('.messages-inbox-row').filter({ hasText: 'Lume' });
  await expect(lume).toContainText('Rascunho');
  await lume.click();
  await expect(text).toHaveValue('Rascunho');
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const before = lists;
  await text.press('Shift+Enter');
  expect(writes).toBe(0);
  await text.press('Enter');
  await expect(text).toHaveValue('');
  await expect(text).toBeEditable();
  expect([writes, lists]).toEqual([1, before]);
  await text.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(bell).toBeFocused();
  const closed = histories.length;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  people.push({ ...people[0], id: 'new-person', user_id: 'Nova', sender_user_id: 'Nova', display_name: 'Nova', username: 'nova' });
  await bell.click();
  const fresh = page.getByRole('button', { name: 'Mensagem de Nova' });
  await expect(fresh).toBeVisible();
  expect(histories).toHaveLength(closed);
  await expect(page.getByRole('button', { name: 'Mensagem de Lume' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mensagem de Ayla' })).toHaveCount(0);
  await fresh.click();
  await expect(dialog.getByRole('textbox', { name: 'Mensagem para Nova' })).toBeVisible();
  expect(histories.slice(closed)).toEqual(['Nova']);
});

test('ORG-09 trading counter and system switch reset selection', async ({ page }) => {
  const mine = { id: 'mine', character_name: 'Aurora', is_mine: true, owner_display_name: 'Lua' };
  const other = { id: 'other', character_name: 'Bruma', is_mine: false, owner_display_name: 'Sol' };
  const offer = { id: 'counter', status: 'pending', game_system_id: 'world', expires_at: '2030-01-01',
    sender_character: other, recipient_character: mine, sender_lines: [], recipient_lines: [] };
  await page.route('**/api/v1/me/trading/systems', route => route.fulfill({
    json: ['world', 'moon'].map(id => ({ system: { id, name: id, is_active: true }, characters: [mine] })),
  }));
  await page.route('**/api/v1/me/trade-offers?*', route => route.fulfill({ json: { offers: [offer] } }));
  await page.route('**/trading/characters', route => route.fulfill({ json: { characters: [mine, other] } }));
  await page.route('**/trading/characters/*/inventory', route => route.fulfill({ json: { stacks: [
    { stack_id: 's', item_id: 'i', item_name: 'Espada', metadata: {}, quantity: 3 },
  ] } }));
  await page.goto('/trading');
  const quantity = page.getByRole('spinbutton', { name: /Oferecer: Espada/ });
  await quantity.fill('2');
  await page.getByRole('button', { name: 'Contrapropor' }).click();
  await expect(page.getByRole('heading', { name: 'Contraproposta', exact: true })).toBeFocused();
  await expect(quantity).not.toHaveValue('2');
  await quantity.fill('1');
  await page.getByRole('button', { name: 'Enviar contraproposta' }).click();
  const review = page.getByRole('heading', { name: 'Revisar proposta' });
  await expect(review).toBeFocused();
  await page.getByRole('button', { name: 'Sair da contraproposta' }).click();
  await expect(review).toHaveCount(0);
  await quantity.fill('2');
  await page.locator('#trade-system').selectOption('moon');
  await expect(quantity).toBeVisible();
  await expect(quantity).not.toHaveValue('2');
  await expect(page.getByRole('button', { name: 'Enviar oferta', exact: true })).toBeDisabled();
  await page.route('**/game-systems/world/trading/characters', route => route.fulfill({
    json: { characters: [mine, { ...other, id: 'substitute', character_name: 'Outro' }] },
  }));
  await page.getByRole('button', { name: 'Contrapropor' }).click();
  await expect(page.getByText(/Os personagens da contraproposta não estão disponíveis/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar contraproposta' })).toBeDisabled();
  await expect(page.locator('.trade-counter-note')).not.toContainText('Outro');
});

for (const width of [360, 1440]) test('ORG-09 inbox scale ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 840 });
  const reads: string[] = [];
  await page.route('**/api/v1/direct-messages', route => route.fulfill({ json: { conversations: [] } }));
  await page.route('**/api/v1/me/message-summaries/*', route => {
    const origin = route.request().url().split('/').at(-1)!;
    reads.push(origin);
    const group = origin === 'group';
    return route.fulfill({ json: { entries: Array.from({ length: group ? 100 : 200 }, (_, i) => ({
      id: origin + i, name: (group ? 'Grupo ' : 'Sala ') + String(i).padStart(3, '0'),
      preview: 'Última mensagem', updatedAt: '2026-12-20T12:00:00Z',
      incomingAt: i === 0 ? '2026-12-20T12:00:00Z' : null,
      ...(group ? {} : { systemId: 'world-' + (i % 10), systemName: 'Mundo ' + (i % 10) }),
    })) } });
  });
  await page.getByRole('button', { name: 'Abrir mensagens' }).click();
  const dialog = page.getByRole('dialog');
  const list = dialog.getByRole('list', { name: 'Conversas recentes' });
  const rows = list.getByRole('button');
  await expect(rows).toHaveCount(50);
  await dialog.getByRole('button', { name: 'Mostrar mais conversas (50 de 300)' }).press('Enter');
  await expect(rows).toHaveCount(100);
  await expect(rows.nth(50)).toBeFocused();
  const search = dialog.getByRole('searchbox');
  await search.fill('Sala 199');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Mundo 9');
  await search.clear();
  await dialog.getByRole('button', { name: 'Filtrar conversas' }).click();
  await dialog.getByLabel('Não lidas neste navegador').check();
  await expect(rows).toHaveCount(2);
  expect(reads.sort()).toEqual(['group', 'system']);
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('ORG-09 inbox scale keeps only the active room mounted and restores its character and draft', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  const rooms = ['Norte', 'Sul', 'Leste'].map(name => ({
    name, id: name, systemId: 'world', systemName: 'Vale', updatedAt: '2026-12-20T12:00:00Z', incomingAt: null, preview: '',
    permissions: { view: true, enter: true, write: true }, is_member: true, has_player_seat: true, can_manage: false,
  }));
  await page.route('**/api/v1/direct-messages', route => route.fulfill({ json: { conversations: [] } }));
  await page.route('**/api/v1/me/message-summaries/*', route => route.fulfill({
    json: { entries: route.request().url().endsWith('/system') ? rooms : [] },
  }));
  await page.route('**/game-systems/world/characters', route => route.fulfill({ json: {
    characters: [{ id: 'mine', character_name: 'Bruma', status: 'active', game_system_id: 'world' }],
  } }));
  await page.route('**/me/characters/mine/chats', route => route.fulfill({ json: { chats: rooms } }));
  await page.route('**/me/characters/mine/chats/*/messages', route => route.fulfill({ json: { messages: [], commands: [], participants: [] } }));
  await page.getByRole('button', { name: 'Abrir mensagens' }).click();
  const panel = page.locator('.messages-system-conversation');
  const character = page.locator('#messages-character');
  for (const name of ['Norte', 'Sul', 'Leste', 'Norte']) {
    await page.locator('.messages-inbox-row').filter({ hasText: name }).click();
    await expect(panel).toHaveCount(1);
    await expect(character).toBeVisible();
    if (name === 'Norte' && await character.inputValue() === 'mine') {
      await expect(panel.locator('textarea')).toHaveValue('Mapa da ponte');
      return;
    }
    await expect(character).toHaveValue('');
    if (name === 'Norte') {
      await character.selectOption('mine');
      await panel.locator('textarea').fill('Mapa da ponte');
    }
  }
  throw new Error('A escolha de personagem não foi restaurada.');
});

for (const width of [360, 1440]) test('ORG-09 messages screen reader navigation ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 840 });
  const people = Array.from({ length: 52 }, (_, index) => ({
    id: 'm' + index, user_id: 'p' + index, display_name: 'Pessoa ' + String(index).padStart(2, '0'),
    username: 'player' + index, content: 'Convite para jogar', created_at: '2026-12-20T12:00:00Z',
    sender_user_id: index === 50 || index === 51 ? 'p' + index : 'me',
  }));
  await page.route('**/api/v1/direct-messages', route => route.fulfill({ json: { conversations: people } }));
  await page.route('**/api/v1/me/message-summaries/*', route => route.fulfill({ json: { entries: [] } }));
  await page.route('**/api/v1/direct-messages/*', route => route.fulfill({
    json: { messages: people.filter(person => route.request().url().endsWith('/' + person.user_id)) },
  }));
  const trigger = page.getByRole('button', { name: 'Abrir mensagens', exact: true });
  await trigger.press('Enter');
  const panel = page.getByRole('dialog');
  await expect(panel.getByRole('status').filter({ hasText: '2 conversas não lidas.' })).toBeAttached();
  await panel.getByRole('button', { name: /Mostrar mais conversas/ }).press('Enter');
  const first = panel.getByRole('button', { name: 'Pessoa 50, Não lida, Mensagem direta', exact: true });
  await expect(first).toBeFocused();
  await expect(first).toHaveAccessibleDescription('Convite para jogar');
  await page.keyboard.press('Enter');
  await expect(panel.getByRole('heading', { name: 'Pessoa 50', exact: true })).toBeFocused();
  await expect(panel.getByRole('list', { name: 'Histórico de Pessoa 50' })).toBeVisible();
  const back = panel.getByRole('button', { name: 'Voltar às conversas' });
  await back.press('Enter');
  await expect(panel.getByRole('button', { name: 'Pessoa 50, Mensagem direta', exact: true })).toBeFocused();
  await expect(panel.getByRole('status').filter({ hasText: '1 conversa não lida.' })).toBeAttached();
  await panel.getByRole('button', { name: 'Filtrar conversas' }).press('Enter');
  await panel.getByLabel('Não lidas neste navegador').press('Space');
  await panel.getByRole('button', { name: /Pessoa 51, Não lida/ }).press('Enter');
  await expect(panel.getByRole('list', { name: 'Histórico de Pessoa 51' })).toBeVisible();
  await back.press('Enter');
  await expect(panel.getByRole('searchbox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
