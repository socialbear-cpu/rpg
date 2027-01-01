import { expect, test } from '@playwright/test';
import { zoomTest } from './zoom-fixture';

const system = 'd2000000-0000-4000-8000-000000000001';
const entry = '/systems/' + system + '/characters';
const id = 'd6000000-0000-4000-8000-000000000006';
const timestamp = '2026-12-29T12:00:00Z';

const manage = '/dashboard/systems/' + system + '/manage';
const query = '?from=sagu%C3%A3o&filter=a%26b%23c&filter=dois+termos';

test('ORG-09 retorno ao Códice com consulta sem segundo fator', async ({ page }) => {
  const destination = manage + query + '#overview/activity';
  await page.goto(destination);
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  expect(new URL(page.url()).searchParams.get('next')).toBe(destination);
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).press('Enter');
  await expect(page).toHaveURL(destination);
  await expect(page.getByRole('button', { name: 'Atividade do sistema', exact: true })).toHaveAttribute('aria-current', 'location');
});

for (const [width, zoom, map] of [[1440, 2, false], [1280, 4, false], [1440, 2, true], [1280, 4, true]] as const) {
  zoomTest('ORG-09 login com autenticador de reserva ' + zoom + (map ? ' mapa com consulta' : ''), async ({ zoomPage, request }) => {
    expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
    const page = await zoomPage(width, zoom);
    const destination = manage + (map ? query + '#localities/map' : '#localities');
    const factors = ['Principal', 'Reserva'].map(name => ({
      id: name.toLowerCase(), friendly_name: name, factor_type: 'totp', status: 'verified',
    }));
    const user = { id: 'd1000000-0000-4000-8000-000000000001', factors };
    const calls: string[] = [];
    await page.route('**/auth/v1/token?grant_type=password', async route => {
      const response = await route.fetch();
      const session = await response.json();
      await route.fulfill({ json: { access_token: session.access_token, user } });
    });
    await page.route('**/auth/v1/user', route => route.fulfill({ json: user }));
    await page.route('**/auth/v1/factors/**', route => {
      const path = new URL(route.request().url()).pathname.split('/factors/')[1]!;
      calls.push(path);
      if (path.endsWith('/challenge')) return route.fulfill({ json: { id: 'qa' } });
      if (path === 'principal/verify') return route.fulfill({ status: 400, json: { message: 'Código inválido' } });
      return route.continue();
    });
    await page.goto(destination);
    await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
    await page.getByRole('button', { name: 'Entrar', exact: true }).press('Enter');
    const selector = page.getByRole('combobox', { name: 'Autenticador' });
    const code = page.getByLabel('Código do autenticador');
    await expect(selector).toHaveValue('principal');
    expect(new URL(page.url()).searchParams.get('next')).toBe(destination);
    await expect(selector).toBeFocused();
    await expect(selector).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press('Tab');
    await expect(code).toBeFocused();
    await page.keyboard.type('123456');
    await page.keyboard.press('Enter');
    await expect(page.locator('#totp-error')).toBeInViewport({ ratio: 0.99 });
    await expect(code).toBeFocused();
    await expect(code).toHaveValue('');
    await page.keyboard.press('Shift+Tab');
    await expect(selector).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(selector).toHaveValue('reserva');
    await expect(page.locator('#totp-error')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await expect(code).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.type('654321');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(destination);
    if (map) {
      const editor = page.getByRole('region', { name: 'Editar mapa de chats' });
      await expect(editor).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(editor).toBeHidden();
      await expect(page).toHaveURL(manage + query + '#localities');
      await page.goBack();
      await expect(page).toHaveURL(destination);
      await expect(editor).toBeVisible();
    } else await expect(page.getByLabel('Buscar chat', { exact: true })).toBeVisible();
    expect(calls).toEqual(['principal/challenge', 'principal/verify', 'reserva/challenge', 'reserva/verify']);
  });
}

for (const [width, zoom] of [[1440, 2], [1280, 4]] as const) {
  zoomTest('ORG-09 link expirado e avisos ' + zoom, async ({ zoomPage }) => {
    const page = await zoomPage(width, zoom);
    let requests = 0;
    await page.route('**/auth/v1/recover?*', route => ++requests === 1
      ? route.fulfill({ status: 503, json: { message: 'Falha temporária' } })
      : route.fulfill({ json: {} }));
    await page.goto('about:blank');
    await page.goto('/#error=access_denied&error_code=otp_expired&error_description=Link+expired');
    if (process.env.ORG09_NATIVE_ZOOM === '1') await expect.poll(() => page.evaluate(() => devicePixelRatio)).toBeCloseTo(zoom);
    const panel = page.locator('.auth-form-panel');
    const email = panel.getByLabel('E-mail', { exact: true });
    const reset = panel.getByRole('button', { name: 'Esqueci minha senha' });
    const checkNotice = async (role: 'alert' | 'status', message: string) => {
      const notice = panel.getByRole(role);
      await expect(notice).toBeVisible();
      await expect.soft(notice).toContainText(message, { timeout: 1200 });
      await expect.soft(notice).toBeFocused({ timeout: 1200 });
      await expect.soft(notice).toBeInViewport({ ratio: 0.99, timeout: 1200 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    };
    await checkNotice('alert', 'O link expirou');
    await expect(page).toHaveURL('/');
    await expect(panel.getByLabel('Nova senha')).toHaveCount(0);
    expect(requests).toBe(0);
    const tabTo = async (target: typeof email) => {
      for (let i = 0; i < 10 && !await target.evaluate(el => el.matches(':focus')); i++) await page.keyboard.press('Tab');
      await expect(target).toBeFocused();
      await expect(target).toBeInViewport({ ratio: 0.99 });
    };
    await tabTo(email);
    await page.keyboard.type('qa@example.invalid');
    for (const [role, message] of [['alert', 'Falha temporária'], ['status', 'instruções de recuperação']] as const) {
      await tabTo(reset);
      await page.keyboard.press('Enter');
      await checkNotice(role, message);
      await expect(email).toHaveValue('qa@example.invalid');
    }
    expect(requests).toBe(2);
  });
}

test('ORG-09 cadastro pendente e retorno por confirmação', async ({ page }) => {
  const email = 'nova@example.invalid';
  let callback = '';
  await page.route('**/auth/v1/signup?*', async route => {
    const response = await route.fetch();
    const session = await response.json();
    callback = '/#type=signup&access_token=' + session.access_token + '&refresh_token=' + session.refresh_token;
    await route.fulfill({ json: session.user });
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Criar conta' }).click();
  await page.getByLabel('Nome de exibição').fill('Nova');
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  const password = page.getByLabel('Senha', { exact: true });
  await password.fill('Synthetic-test-2026!');
  await password.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Confirme seu e-mail' })).toBeVisible();
  await expect(page).toHaveURL('/');
  await expect.soft(password).toHaveValue('', { timeout: 1000 });
  await expect.soft(page.getByRole('tab', { name: 'Entrar' })).toHaveAttribute('aria-selected', 'true', { timeout: 1000 });
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue(email);
  await page.goto('about:blank');
  await page.goto(callback);
  await expect(page).toHaveURL('/dashboard');
  const account = page.getByLabel('Abrir conta', { exact: true });
  await account.click();
  await expect(page.getByText('@nova', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
});

test('ORG-09 recuperação com falha e nova tentativa', async ({ page, request }) => {
  const email = 'qa@example.invalid';
  let attempts = 0, updates = 0;
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/auth/v1/recover?*', async route => {
    expect(route.request().postDataJSON()).toEqual({ email });
    if (++attempts === 1) {
      await waiting;
      return route.fulfill({ status: 503, json: { message: 'Falha temporária' } });
    }
    await route.fulfill({ json: {} });
  });
  await page.goto('/');
  const field = page.getByLabel('E-mail', { exact: true });
  const reset = page.getByRole('button', { name: /Esqueci minha senha|Solicitando/ });
  await field.fill(email);
  await reset.press('Enter');
  await expect.poll(() => attempts).toBe(1);
  await expect.soft(reset).toBeDisabled({ timeout: 1000 });
  await page.keyboard.press('Enter');
  release();
  await expect(page.locator('.auth-form-panel').getByRole('alert')).toContainText('Falha temporária');
  await expect(field).toHaveValue(email);
  await reset.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'instruções de recuperação' })).toBeVisible();
  expect(attempts).toBe(2);
  const response = await request.post('http://127.0.0.1:41901/auth/v1/token?grant_type=password',
    { data: { email, password: 'Synthetic-test-2026!' } });
  const session = await response.json();
  await page.route('**/auth/v1/user', route => {
    if (route.request().method() !== 'PUT') return route.continue();
    if (++updates === 1) return route.fulfill({ status: 503, json: { message: 'Tente novamente' } });
    return route.fulfill({ json: session.user });
  });
  await page.goto('about:blank');
  await page.goto('/#type=recovery&access_token=' + session.access_token + '&refresh_token=' + session.refresh_token);
  const password = page.getByLabel('Nova senha', { exact: true });
  await password.fill('Synthetic-new-2026!');
  await expect(page).toHaveURL('/');
  await password.press('Enter');
  await expect(page.locator('.auth-form-panel').getByRole('alert')).toContainText('Tente novamente');
  await expect(password).toHaveValue('Synthetic-new-2026!');
  await password.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Senha atualizada' })).toBeVisible();
  await expect(page.getByLabel('Senha', { exact: true })).toHaveValue('');
  expect(updates).toBe(2);
});

for (const width of [360, 1440]) test('ORG-06 primeira campanha e retorno por comunicado ' + width, async ({ page, request }) => {
  await page.setViewportSize({ width, height: 850 });
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  let announced = false;
  let reads = 0;
  await page.route('**/me/notifications?*', route => route.fulfill({ json: {
    notifications: announced ? [{
      id, type: 'system_announcement', game_system_id: system, created_at: timestamp,
      read_at: reads ? timestamp : null, payload: { title: 'Primeira sessão', body: 'O grupo está pronto.' },
    }] : [], unread_count: announced && !reads ? 1 : 0, limit: 20, offset: 0,
  } }));
  await page.route('**/me/notifications/' + id + '/read', route => {
    expect(route.request().method()).toBe('PATCH');
    reads++;
    return route.fulfill({ json: { status: 'updated' } });
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Criar conta' }).click();
  await page.getByLabel('Nome de exibição').fill('Nova');
  await page.getByLabel('E-mail', { exact: true }).fill('nova@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  const account = page.getByLabel('Abrir conta', { exact: true });
  await account.click();
  await expect(page.getByText('@nova', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  const library = page.getByRole('navigation', { name: 'Biblioteca' });
  await library.getByText('Meus sistemas').click();
  await expect(page.getByRole('heading', { name: 'Você ainda não participa de um sistema' })).toBeVisible();
  await library.getByText('Meus personagens').click();
  await expect(page.getByRole('heading', { name: 'Nenhum sistema ativo' })).toBeVisible();
  const bell = page.getByRole('button', { name: 'Notificações', exact: true });
  const center = page.getByRole('region', { name: 'Central de notificações' });
  await bell.click();
  await expect(center).toContainText('Você ainda não tem notificações.');
  await page.keyboard.press('Escape');
  await expect(bell).toBeFocused();
  await library.getByText('Explorar sistemas').click();
  const play = page.getByRole('button', { name: 'Jogar no sistema Órbita de Aço' });
  await play.click();
  await expect(page).toHaveURL(entry);
  await page.getByRole('button', { name: 'Criar novo personagem' }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Aurora');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  const enter = page.getByRole('button', { name: 'Entrar com Aurora' });
  await enter.click();
  await expect(page.getByRole('button', { name: 'Abrir ficha', exact: true }).first()).toBeVisible();
  const home = page.url();
  announced = true;
  await page.getByRole('link', { name: 'Bifrost RPG início', exact: true }).click();
  await library.getByText('Meus sistemas').click();
  await expect(play).toBeVisible();
  const origin = page.url();
  await bell.click();
  await expect(center.getByRole('heading', { name: 'Primeira sessão' })).toBeVisible();
  await expect(center.getByText('Publicar comunicado')).toHaveCount(0);
  await center.getByRole('button', { name: 'Marcar como lida' }).click();
  await expect(center.getByText('Lida', { exact: true })).toBeVisible();
  const open = center.getByRole('link', { name: 'Abrir Órbita de Aço' });
  await expect(open).toHaveAttribute('href', entry);
  await open.press('Enter');
  await expect(enter).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(origin);
  await expect(play).toBeVisible();
  await expect(center).toBeHidden();
  await bell.click();
  await expect(center.getByText('Lida', { exact: true })).toBeVisible();
  await open.click();
  await enter.click();
  await expect(page).toHaveURL(home);
  expect(reads).toBe(1);
});

test('ORG-06 perfil de terceiro, conversa, convite e documentos por teclado', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  const docs = page.getByRole('navigation', { name: 'Informações legais' });
  await docs.getByRole('link', { name: 'Privacidade' }).press('Enter');
  await expect(page).toHaveURL('/privacidade');
  await page.getByRole('navigation', { name: 'Documentos institucionais' }).getByRole('link', { name: 'Condições de uso' }).press('Enter');
  await expect(page).toHaveURL('/termos');
  await page.goBack();
  await expect(page).toHaveURL('/privacidade');
  await page.goBack();
  await expect(page).toHaveURL(/dashboard/);
  const friend = { user_id: id, username: 'lua', display_name: 'Lua', avatar_url: null, interests: [] };
  await page.route('**/social/profiles/lua', r => r.fulfill({ json: { profile: friend, systems: [] } }));
  await page.route('**/social/profiles/lua/comments', r => r.fulfill({ json: { comments: [] } }));
  await page.route('**/me/friends', r => r.fulfill({ json: { friends: [friend] } }));
  await page.route('**/direct-messages/' + id, r => r.fulfill({ json: { messages: [] } }));
  await page.goto('/players/lua');
  await expect(page.getByRole('heading', { name: 'Lua', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar meu perfil' })).toHaveCount(0);
  const invite = page.getByRole('button', { name: 'Convidar para uma mesa' });
  await expect(invite).toBeEnabled();
  await invite.press('Enter');
  const systems = page.getByRole('combobox', { name: 'Sistema de RPG' });
  await expect(systems).toContainText('Órbita de Aço');
  await page.keyboard.press('Escape');
  await expect(invite).toBeFocused();
  const message = page.getByRole('button', { name: 'Enviar mensagem', exact: true });
  const conversation = page.waitForResponse(response => response.url().endsWith('/direct-messages/' + id));
  await message.press('Enter');
  expect((await conversation).ok()).toBe(true);
  await expect(page.getByRole('dialog', { name: 'Conversa com @lua' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(message).toBeFocused();
  await page.route('**/social/profiles/lua', r => r.fulfill({ status: 404, json: {} }));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await expect(message).toHaveCount(0);
  await expect(invite).toHaveCount(0);
});

test('ORG-06 aprovação exige vínculo atual e ignora avisos inválidos', async ({ page }) => {
  let active = true;
  await page.route('**/me/system-memberships', r => r.fulfill({ json: {
    is_platform_admin: false, memberships: active ? [{ game_system_id: system, game_system_name: 'Órbita de Aço', role: 'user' }] : [],
  } }));
  await page.route('**/me/notifications?*', r => r.fulfill({ json: {
    notifications: ['approved', 'rejected', 'invalid'].map((status, index) => ({
      id: id.slice(0,-1) + index, type: 'system_admission', game_system_id: system, created_at: timestamp,
      read_at: timestamp, payload: { request_id: id, status, response: null },
    })), unread_count: 0, limit: 20, offset: 0,
  } }));
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  const bell = page.getByRole('button', { name: 'Notificações', exact: true });
  await bell.click();
  const center = page.getByRole('region', { name: 'Central de notificações' });
  await expect(center).toContainText('Notificação indisponível.');
  await expect(center.getByRole('link')).toHaveCount(1);
  await expect(center.getByRole('link')).toHaveAttribute('href', entry);
  await page.keyboard.press('Escape');
  active = false;
  const refreshed = page.waitForResponse(r => r.url().endsWith('/me/system-memberships'));
  await bell.click();
  await refreshed;
  await expect(center.getByRole('heading', { name: 'Pedido de entrada aprovado' })).toBeVisible();
  await expect(center.getByRole('link')).toHaveCount(0);
});
