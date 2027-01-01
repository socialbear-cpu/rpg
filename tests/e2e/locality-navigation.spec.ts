import { expect, test, type Locator } from '@playwright/test';
import { zoomTest } from './zoom-fixture';
import type { LocalityMapRoom, LocalityNavigationInput } from '@rpg/contracts/http/locality-navigation';
import type { LobbyRoom } from '@rpg/contracts/http/system-lobby';

const system = 'd2000000-0000-4000-8000-000000000001';
const square = 'd3000000-0000-4000-8000-000000000001';
const pass = 'd3000000-0000-4000-8000-000000000002';
const refuge = 'd3000000-0000-4000-8000-000000000003';

function place(id: string, name: string): LocalityMapRoom {
  return { id, name, parent_id: null, secret: false, minimum_level: null, entry_mode: 'free',
    entry_status: null, map_x: null, map_y: null, connections: [], revision: 0, archived: false };
}

for (const [width, zoom] of [[1440, 2], [1280, 4]] as const) {
  zoomTest('ORG-09 mapa por teclado e falha ao salvar ' + zoom, async ({ zoomPage, request }) => {
    expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
    const page = await zoomPage(width, zoom);
    const rooms = [place(square, 'Praça'), place(pass, 'Passagem'), place(refuge, 'Refúgio')];
    const writes: LocalityNavigationInput[] = [];
    const draft = { parent_id: square, connections: [refuge], entry_mode: 'connected', secret: true,
      minimum_level: 3, map_x: 0, map_y: 95, expected_revision: 0 };
    await page.route('**/game-systems/' + system + '/locality-navigation**', route => {
      if (route.request().method() === 'PUT') {
        expect(route.request().url()).toMatch(new RegExp('/' + pass + '$'));
        writes.push(route.request().postDataJSON());
        if (writes.length < 3) return route.fulfill({ status: 503, json: { error: 'Mapa indisponível' } });
        const { expected_revision, ...values } = writes[2]!;
        rooms[1] = { ...rooms[1]!, ...values, revision: expected_revision + 1 };
        return route.fulfill({ json: { status: 'ok', id: pass, revision: 1 } });
      }
      return route.fulfill({ json: { status: 'ok', rooms, current_room_id: null } });
    });
    const path = '/dashboard/systems/' + system + '/manage#localities/map';
    await page.goto(path);
    await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
    await page.getByRole('button', { name: 'Entrar', exact: true }).press('Enter');
    const editor = page.getByRole('region', { name: 'Editar mapa de chats' });
    const chat = editor.getByLabel('Chat para editar');
    const save = editor.getByRole('button', { name: 'Salvar navegação' });
    const tabTo = async (control: Locator) => {
      for (let i = 0; i < 18 && !await control.evaluate(el => el.matches(':focus')); i++) await page.keyboard.press('Tab');
      await expect(control).toBeFocused();
      await expect.soft(control).toBeInViewport({ ratio: 0.98, timeout: 800 });
    };
    await expect(chat).toBeEnabled();
    await tabTo(chat);
    await page.keyboard.press('ArrowDown');
    await expect(chat).toHaveValue(pass);
    await tabTo(editor.getByLabel('Região superior'));
    await page.keyboard.press('ArrowDown');
    await tabTo(editor.getByLabel('Rotas de saída'));
    await page.keyboard.press('End');
    await tabTo(editor.getByLabel('Deslocamento'));
    await page.keyboard.press('ArrowDown');
    await tabTo(editor.getByLabel('Nível mínimo'));
    await page.keyboard.type('3');
    await tabTo(editor.getByLabel('Chat secreto'));
    await page.keyboard.press('Space');
    await tabTo(editor.getByLabel('Horizontal (0–100)'));
    await page.keyboard.type('0');
    await tabTo(editor.getByLabel('Vertical (0–100)'));
    await page.keyboard.type('95');
    await tabTo(save);
    await page.keyboard.press('Enter');
    const alert = editor.getByRole('alert');
    await expect(alert).toBeFocused();
    await expect(alert).toBeInViewport({ ratio: 0.98 });
    expect(writes).toEqual([draft]);
    await page.keyboard.press('Escape');
    const dialog = page.getByRole('dialog', { name: 'Alterações não salvas' });
    await tabTo(dialog.getByRole('button', { name: 'Salvar e continuar' }));
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('alert')).toContainText('alterações foram mantidas');
    await expect(dialog.getByRole('alert')).toBeFocused();
    await expect.soft(dialog.getByRole('alert')).toBeInViewport({ ratio: 0.98, timeout: 800 });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(alert).toBeFocused();
    await expect(page).toHaveURL(path);
    await expect(chat).toHaveValue(pass);
    await expect(editor.getByLabel('Rotas de saída')).toHaveValues([refuge]);
    await expect(editor.getByLabel('Horizontal (0–100)')).toHaveValue('0');
    await expect(editor.getByLabel('Chat secreto')).toBeChecked();
    await tabTo(save);
    await page.keyboard.press('Enter');
    await expect(save).toBeDisabled();
    await expect(alert).toHaveCount(0);
    expect(writes).toEqual([draft, draft, draft]);
    await page.reload();
    await expect(chat).toBeEnabled();
    await tabTo(chat);
    await page.keyboard.press('ArrowDown');
    await expect(editor.getByLabel('Vertical (0–100)')).toHaveValue('95');
    await expect(save).toBeDisabled();
    expect(await editor.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  });
}

for (const [width, zoom] of [[1440, 2], [1280, 4]] as const) {
  zoomTest('ORG-09 comparar mapa e recuperar chat arquivado ' + zoom, async ({ zoomPage, request }) => {
    expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
    const page = await zoomPage(width, zoom);
    let room = place(square, 'Praça');
    const writes: LocalityNavigationInput[] = [];
    await page.route('**/game-systems/' + system + '/locality-navigation**', route => {
      if (route.request().method() === 'GET') return route.fulfill({ json: { status: 'ok', rooms: [room], current_room_id: null } });
      const input = route.request().postDataJSON() as LocalityNavigationInput;
      writes.push(input);
      if (room.archived) return route.fulfill({ status: 409, json: { code: 'archived', error: 'Chat arquivado.' } });
      if (input.expected_revision !== room.revision) return route.fulfill({ status: 409, json: { code: 'conflict', error: 'O mapa mudou.' } });
      room = { ...room, ...input, revision: room.revision + 1 };
      return route.fulfill({ json: { status: 'ok', id: square, revision: room.revision } });
    });
    await page.goto('/dashboard/systems/' + system + '/manage#localities/map');
    await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
    await page.getByRole('button', { name: 'Entrar', exact: true }).press('Enter');
    const editor = page.getByRole('region', { name: 'Editar mapa de chats' });
    const tabTo = async (control: Locator) => {
      await expect(control).toBeEnabled();
      for (let i = 0; i < 18 && !await control.evaluate(el => el.matches(':focus')); i++) await page.keyboard.press('Tab');
      await expect(control).toBeFocused();
      await expect(control).toBeInViewport({ ratio: 0.98 });
    };
    const press = async (name: string) => {
      await tabTo(editor.getByRole('button', { name, exact: true }));
      await page.keyboard.press('Enter');
    };
    const level = editor.getByLabel('Nível mínimo', { exact: true });
    await tabTo(level);
    await page.keyboard.type('4');
    await tabTo(editor.getByLabel('Chat secreto'));
    await page.keyboard.press('Space');
    room = { ...room, minimum_level: 8, revision: 1 };
    await press('Salvar navegação');
    await press('Comparar versões');
    const apply = editor.getByRole('button', { name: 'Aplicar ao rascunho' });
    await expect(apply).toBeDisabled();
    await tabTo(editor.getByRole('radio', { name: 'Versão atual (8)' }));
    await page.keyboard.press('ArrowDown');
    const mine = editor.getByRole('radio', { name: 'Meu rascunho (4)' });
    await expect(mine).toBeChecked();
    await expect(mine).toBeInViewport({ ratio: 0.98 });
    await page.keyboard.press('ArrowUp');
    await press('Aplicar ao rascunho');
    await expect(level).toHaveValue('8');
    room = { ...room, archived: true };
    await press('Salvar navegação');
    await expect(editor.getByRole('button', { name: 'Salvar navegação' })).toBeDisabled();
    await press('Verificar reativação');
    const warning = editor.getByText(/continua arquivado/);
    await expect(warning).toBeFocused();
    await expect(warning).toBeInViewport({ ratio: 0.98 });
    await expect(editor.getByLabel('Chat secreto')).toBeChecked();
    expect(writes).toHaveLength(2);
    room = { ...room, archived: false };
    await press('Verificar reativação');
    await press('Aplicar ao rascunho');
    await expect(level).toHaveValue('8');
    await expect(editor.getByLabel('Chat secreto')).toBeChecked();
    expect(writes).toHaveLength(2);
    await press('Salvar navegação');
    await expect.poll(() => room.revision).toBe(2);
    expect(room).toMatchObject({ secret: true, minimum_level: 8, archived: false });
    expect(writes.map(write => write.expected_revision)).toEqual([0, 1, 1]);
  });
}

for (const [width, zoom, archived] of [[1440, 2, true], [1280, 4, false]] as const) {
  zoomTest('ORG-09 destino de rota indisponível ' + zoom, async ({ zoomPage, request }) => {
    expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
    const page = await zoomPage(width, zoom);
    const target = place(refuge, 'Refúgio');
    const keep = place(pass, 'Passagem');
    let source = place(square, 'Praça');
    let unavailable = false;
    const writes: LocalityNavigationInput[] = [];
    await page.route('**/game-systems/' + system + '/locality-navigation**', route => {
      if (route.request().method() === 'GET') {
        const rooms = [source, keep];
        if (!unavailable || archived) rooms.push({ ...target, archived: unavailable });
        return route.fulfill({ json: { status: 'ok', rooms, current_room_id: null } });
      }
      const input = route.request().postDataJSON() as LocalityNavigationInput;
      writes.push(input);
      if (unavailable && input.connections.includes(refuge)) {
        return route.fulfill({ status: 404, json: { error: 'Chat ou personagem indisponível neste sistema.' } });
      }
      source = { ...source, ...input, revision: source.revision + 1 };
      return route.fulfill({ json: { status: 'ok', id: square, revision: source.revision } });
    });
    await page.goto('/dashboard/systems/' + system + '/manage#localities/map');
    await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
    await page.getByRole('button', { name: 'Entrar', exact: true }).press('Enter');
    const editor = page.getByRole('region', { name: 'Editar mapa de chats' });
    const routes = editor.getByLabel('Rotas de saída');
    const save = editor.getByRole('button', { name: 'Salvar navegação' });
    await routes.selectOption([pass, refuge]);
    await editor.getByLabel('Nível mínimo').fill('5');
    unavailable = true;
    await save.press('Enter');
    await expect(save).toBeDisabled();
    await expect(routes).toHaveValues([pass, refuge]);
    await editor.getByRole('button', { name: 'Revisar destinos' }).press('Enter');
    const confirm = editor.getByRole('checkbox', { name: /Retirar.*Refúgio/ });
    const apply = editor.getByRole('button', { name: 'Aplicar ao rascunho' });
    await expect(apply).toBeDisabled();
    await page.keyboard.press('Tab');
    await expect(confirm).toBeFocused();
    await expect(confirm).toBeInViewport({ ratio: 0.98 });
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await expect(apply).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(routes).toHaveValues([pass]);
    const option = routes.locator('option[value="' + refuge + '"]');
    if (archived) await expect(option).toBeDisabled();
    else await expect(option).toHaveCount(0);
    await expect(editor.getByLabel('Nível mínimo')).toHaveValue('5');
    expect(writes).toHaveLength(1);
    await save.press('Enter');
    await expect.poll(() => source.revision).toBe(1);
    expect(writes[1]).toMatchObject({ connections: [pass], minimum_level: 5, expected_revision: 0 });
  });
}

for (const scenario of ['exclusão', 'gravação negada', 'leitura negada', 'acesso revogado ao voltar'] as const) {
  test('ORG-09 mapa em edição ' + scenario, async ({ page, request }) => {
    expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
    await page.setViewportSize({ width: 360, height: 720 });
    const first = place(square, 'Praça');
    const second = { ...place(pass, 'Passagem'), minimum_level: 2 };
    let writes = 0;
    await page.route('**/game-systems/' + system + '/locality-navigation**', route => {
      if (route.request().method() === 'PUT') {
        writes++;
        expect(route.request().url()).toMatch(new RegExp('/' + square + '$'));
        if (scenario === 'gravação negada') return route.fulfill({ status: 403, json: { error: 'Acesso negado' } });
        return route.fulfill({ status: 404, json: { error: 'Chat indisponível' } });
      }
      if (writes && scenario === 'leitura negada') return route.fulfill({ status: 403, json: { error: 'Acesso negado' } });
      return route.fulfill({ json: { status: 'ok', rooms: writes ? [second] : [first, second], current_room_id: null } });
    });
    await page.goto('/dashboard/systems/' + system + '/manage#localities/map');
    await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
    await page.getByRole('button', { name: 'Entrar', exact: true }).press('Enter');
    const editor = page.getByRole('region', { name: 'Editar mapa de chats' });
    const level = editor.getByLabel('Nível mínimo', { exact: true });
    const save = editor.getByRole('button', { name: 'Salvar navegação' });
    await level.fill('9');
    if (scenario === 'acesso revogado ao voltar') {
      await page.route('**/game-systems/' + system + '/management', route => route.fulfill({ status: 403, json: {} }));
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    } else if (scenario === 'gravação negada') {
      await level.press('Escape');
      await page.getByRole('button', { name: 'Salvar e continuar' }).press('Enter');
    } else {
      await save.press('Enter');
      await editor.getByRole('button', { name: 'Revisar destinos' }).press('Enter');
    }
    if (scenario === 'exclusão') {
      await expect(editor.getByText(/Praça não está mais no mapa/)).toBeFocused();
      await expect(level).toHaveValue('9');
      await expect(save).toBeDisabled();
      await page.keyboard.press('Tab');
      await expect(editor.getByRole('button', { name: 'Descartar rascunho e atualizar mapa' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(editor.getByLabel('Chat para editar')).toHaveValue(pass);
      await expect(editor.getByRole('option', { name: 'Praça' })).toHaveCount(0);
      await expect(level).toHaveValue('2');
      await expect(save).toBeDisabled();
      await level.press('Escape');
      await expect(editor).toBeHidden();
    } else {
      const heading = scenario === 'acesso revogado ao voltar' ? 'Você não pode gerenciar este sistema' : 'Acesso ao mapa indisponível';
      await expect(page.getByRole('heading', { name: heading })).toBeFocused();
      const back = page.getByRole('button', { name: 'Voltar aos sistemas', exact: true });
      await expect(back).toBeVisible();
      await expect(editor).toHaveCount(0);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await back.press('Enter');
      await expect(page).toHaveURL('/dashboard');
    }
    expect(writes).toBe(scenario === 'acesso revogado ao voltar' ? 0 : 1);
  });
}

test('ORG-09 mapa concorrente mantém rascunho e exige escolha antes de salvar', async ({ page, context, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  let current = place(square, 'Praça');
  let failRead = false;
  const writes: LocalityNavigationInput[] = [];
  await context.route('**/game-systems/' + system + '/locality-navigation**', route => {
    if (route.request().method() === 'GET') {
      if (failRead) {
        failRead = false;
        return route.fulfill({ status: 503, json: { error: 'Mapa indisponível' } });
      }
      return route.fulfill({ json: { status: 'ok', rooms: [current, place(pass, 'Passagem')], current_room_id: null } });
    }
    const input = route.request().postDataJSON() as LocalityNavigationInput;
    writes.push(input);
    const { expected_revision, ...changes } = input;
    if (expected_revision !== current.revision) {
      failRead = writes.length === 2;
      return route.fulfill({ status: 409, json: { code: 'conflict', error: 'A navegação mudou.' } });
    }
    current = { ...current, ...changes, revision: current.revision + 1 };
    return route.fulfill({ json: { status: 'ok', id: square, revision: current.revision } });
  });
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  const other = await context.newPage();
  const path = '/dashboard/systems/' + system + '/manage#localities/map';
  for (const tab of [page, other]) {
    await tab.goto(path);
    await expect(tab.getByLabel('Nível mínimo')).toBeEnabled();
  }
  await page.getByLabel('Nível mínimo').fill('7');
  await page.getByLabel('Chat secreto').check();
  await other.getByLabel('Nível mínimo').fill('3');
  await other.getByLabel('Horizontal (0–100)').fill('0');
  await other.getByLabel('Vertical (0–100)').fill('35');
  const save = { name: 'Salvar navegação' };
  await page.getByRole('button', save).click();
  await expect.poll(() => current.revision).toBe(1);
  await other.getByRole('button', save).click();
  const compare = other.getByRole('button', { name: 'Comparar versões' });
  await expect(compare).toBeVisible();
  await expect(other.getByRole('button', save)).toBeDisabled();
  await compare.press('Enter');
  await expect(other.getByText('Mapa indisponível')).toBeFocused();
  await expect(other.getByLabel('Nível mínimo')).toHaveValue('3');
  await compare.press('Enter');
  const apply = other.getByRole('button', { name: 'Aplicar ao rascunho' });
  await expect(apply).toBeDisabled();
  await other.getByRole('radio', { name: 'Versão atual (7)' }).check();
  await apply.press('Enter');
  await expect(other.getByText('Rascunho atualizado.', { exact: false })).toBeFocused();
  await expect(other.getByLabel('Nível mínimo')).toHaveValue('7');
  await expect(other.getByLabel('Chat secreto')).toBeChecked();
  await expect(other.getByLabel('Horizontal (0–100)')).toHaveValue('0');
  expect(writes).toHaveLength(2);
  // The first editor writes again after the second has reviewed revision 1.
  await expect(page.getByLabel('Nível mínimo')).toBeEnabled();
  await page.getByLabel('Nível mínimo').fill('9');
  await page.getByRole('button', save).click();
  await expect.poll(() => current.revision).toBe(2);
  await other.getByRole('button', save).click();
  await expect(compare).toBeVisible();
  expect(current).toMatchObject({ revision: 2, minimum_level: 9, map_x: null });
  await compare.press('Enter');
  await expect(apply).toBeEnabled();
  await apply.press('Enter');
  await expect(other.getByLabel('Nível mínimo')).toHaveValue('9');
  await other.getByRole('button', save).click();
  await expect.poll(() => current.revision).toBe(3);
  expect(current).toMatchObject({ minimum_level: 9, secret: true, map_x: 0, map_y: 35 });
  expect(writes.map(write => write.expected_revision)).toEqual([0, 0, 1, 1, 2]);
});

test('edits a sublocality and travels through a visible route', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  const plaza = { ...place(square, 'Praça da fronteira'), map_x: 25, map_y: 60, connections: [pass] };
  let crossing = place(pass, 'Passagem da serra');
  const hidden = { ...place(refuge, 'Refúgio secreto'), secret: true };
  let mapWrites = 0;
  let firstLoad = true;
  let current: string | null = null;
  const movements: string[] = [];

  await page.route(new RegExp('/api/v1/(?:owner/)?game-systems/' + system + '/(?:characters/[^/]+/)?locality-navigation(?:/|$)'), async route => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    if (method === 'PUT') {
      expect(pathname.endsWith('/' + pass)).toBe(true);
      const { expected_revision, ...input } = route.request().postDataJSON() as LocalityNavigationInput;
      expect(expected_revision).toBe(0);
      expect(input).toEqual({ parent_id: square, connections: [refuge], entry_mode: 'connected',
        secret: false, minimum_level: 1, map_x: 75, map_y: 35 });
      if (++mapWrites === 1) return route.fulfill({ status: 409, json: { error: 'Conflito no mapa' } });
      crossing = { ...crossing, ...input, revision: 1 };
      return route.fulfill({ json: { status: 'ok', id: pass, revision: 1 } });
    }
    if (method === 'POST') {
      const { room_id } = route.request().postDataJSON() as { room_id: string };
      movements.push(room_id);
      current = room_id;
      return route.fulfill({ json: { status: 'ok', room_id } });
    }
    if (firstLoad && pathname.includes('/owner/')) {
      firstLoad = false;
      return route.fulfill({ status: 503, json: { error: 'Mapa indisponível' } });
    }
    const rooms = pathname.includes('/owner/') ? [plaza, crossing, hidden] : [
      { ...plaza, secret: null, entry_status: 'ok' },
      { ...crossing, secret: null, connections: [], entry_status: current === null ? 'route_required' : 'ok' },
    ];
    return route.fulfill({ json: { status: 'ok', rooms, current_room_id: current } });
  });
  await page.route(new RegExp('/api/v1/game-systems/' + system + '/characters/[^/]+/lobby(?:\\?|$)'), route => {
    const rooms: LobbyRoom[] = [plaza, crossing].map(room => ({
      chat: { id: room.id, name: room.name, game_system_id: system, description: null, status: 'active',
        created_at: '2026-12-19T13:00:00Z', max_players: null, player_count: 0,
        permissions: { view: true, enter: true, write: true }, is_member: current === room.id,
        has_player_seat: current === room.id, can_manage: false },
      kind: 'locality', featured: false, host_name: 'Mestre',
    }));
    return route.fulfill({ json: { can_manage: false, rooms, messages: [] } });
  });

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/dashboard/systems/' + system + '/manage#localities');
  await page.setViewportSize({ width: 360, height: 820 });
  const openEditor = page.getByRole('button', { name: 'Editar mapa', exact: true });
  await openEditor.press('Enter');
  const editor = page.getByRole('region', { name: 'Editar mapa de chats' });
  await expect(editor.getByRole('alert')).toBeFocused();
  await editor.getByRole('button', { name: 'Tentar novamente' }).click();
  await editor.getByRole('combobox', { name: 'Chat para editar' }).selectOption(pass);
  await editor.getByRole('combobox', { name: 'Região superior' }).selectOption(square);
  await editor.getByRole('listbox', { name: 'Rotas de saída' }).selectOption(refuge);
  await editor.getByRole('combobox', { name: 'Deslocamento' }).selectOption('connected');
  await editor.getByLabel('Nível mínimo').fill('1');
  await editor.getByLabel('Horizontal (0–100)').fill('75');
  await editor.getByLabel('Vertical (0–100)').fill('35');
  const save = editor.getByRole('button', { name: 'Salvar navegação' });
  expect(await editor.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await editor.getByLabel('Vertical (0–100)').press('Escape');
  await page.getByRole('button', { name: 'Permanecer na página' }).click();
  await save.click();
  await expect(editor.getByRole('alert')).toBeFocused();
  await expect(editor.getByLabel('Vertical (0–100)')).toHaveValue('35');
  await expect(editor.getByRole('button', { name: 'Tentar novamente' })).toHaveCount(0);
  await save.click();
  await expect(save).toBeDisabled();
  expect(mapWrites).toBe(2);
  await editor.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(editor).toBeHidden();
  await expect(openEditor).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.goto('/systems/' + system + '/characters');
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Explorador');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Explorador' }).click();
  await expect(page).toHaveURL(/\/home\//);
  const draft = page.getByRole('textbox', { name: 'Mensagem para o sistema' });
  const expand = page.getByRole('button', { name: 'Ampliar', exact: true });
  await draft.fill('Anotação antes da viagem');
  let replayed = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && /\/(messages|rolls|membership)$/.test(request.url())) replayed++;
  });
  await page.context().setOffline(true);
  await expect(draft).toHaveValue('Anotação antes da viagem');
  await page.context().setOffline(false);
  await expect(draft).toBeEnabled();
  const home = page.url();
  await page.reload();
  await expect(draft).toHaveValue('Anotação antes da viagem');
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /^Continuar aventura em / }).click({ timeout: 10000 });
  await expect(page).toHaveURL(home);
  await expect(draft).toHaveValue('Anotação antes da viagem');
  expect(replayed).toBe(0);
  for (const mode of ['normal', 'expanded']) {
    if (mode === 'expanded') await expand.click();
    for (const name of ['Abrir ficha', 'Abrir inventário', 'Abrir loja']) {
      await expect(page.getByRole('button', { name, exact: true })).toHaveCount(1);
    }
    await expect(page.getByText('Em preparação', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Perfis, guildas e conquistas', { exact: true })).toHaveCount(0);
  }
  await expect(page.getByRole('button', { name: 'Mundo', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Abrir mensagens', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(expand).toBeFocused();
  await expect(draft).toHaveValue('Anotação antes da viagem');
  const generalUrl = page.url();
  const roomUrl = new URL(generalUrl);
  roomUrl.searchParams.set('chatId', square);
  await page.getByRole('button', { name: /^Praça da fronteira/ }).click();
  await expect(page).toHaveURL(roomUrl.href);
  const general = page.getByRole('button', { name: 'Chat geral', exact: true });
  await general.click();
  await expect(page).toHaveURL(generalUrl);
  await page.goBack();
  await expect(general).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(generalUrl);
  await expect(draft).toHaveValue('Anotação antes da viagem');
  const openMap = page.getByRole('button', { name: 'Mapa de chats', exact: true });
  const map = page.getByRole('dialog', { name: 'Mapa de chats' });
  await openMap.click();
  const select = map.getByRole('combobox', { name: 'Chat no mapa' });
  await select.selectOption(pass);
  await expect(map.getByRole('button', { name: 'Deslocar para Passagem da serra' })).toBeDisabled();
  await expect(map.getByText('Acesse por uma rota a partir da posição atual.')).toBeVisible();
  await expect(map.getByRole('option', { name: 'Refúgio secreto' })).toHaveCount(0);
  await select.selectOption(square);
  await map.getByRole('button', { name: 'Deslocar para Praça da fronteira' }).click();
  await expect(map).toBeHidden();

  await openMap.click();
  await expect(map.getByText('Posição atual · Praça da fronteira')).toBeVisible();
  await select.selectOption(pass);
  await expect(map.getByRole('button', { name: 'Região · Praça da fronteira' })).toBeVisible();
  await map.getByRole('button', { name: 'Deslocar para Passagem da serra' }).click();
  await expect(map).toBeHidden();
  expect(movements).toEqual([square, pass]);
  await openMap.click();
  await expect(map.getByText('Posição atual · Passagem da serra')).toBeVisible();
  await page.keyboard.press('Escape');
  const more = page.getByRole('button', { name: 'Mais ações', exact: true });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await more.press('Enter');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'Trocar personagem', exact: true }).click();
  await expect(page).toHaveURL(/\/characters$/);
  await expect(page.getByRole('button', { name: 'Entrar com Explorador' })).toBeVisible();
});
