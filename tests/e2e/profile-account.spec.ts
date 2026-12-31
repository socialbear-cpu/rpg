import { expect, test, type Page } from '@playwright/test';
import { zoomTest } from './zoom-fixture';

const profile = {
  user_id: 'd1000000-0000-4000-8000-000000000001', username: 'qa_player',
  username_change_used: false, display_name: 'QA Player', avatar_url: null, banner_url: null,
  status: null, bio: null, interests: [], phone: null,
};

async function login(page: Page) {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test.beforeEach(async ({ page }) => login(page));

for (const width of [360, 1440]) test('profile panel protects edits at ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 820 });
  let writes = 0;
  await page.route('**/api/v1/me/profile', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: profile });
    const patch = route.request().postDataJSON();
    expect(patch.display_name).toBe('Aurora');
    if (++writes === 1) return route.fulfill({ status: 409, json: { error: 'Falha simulada' } });
    return route.fulfill({ json: { ...profile, ...patch } });
  });
  await page.route('**/api/v1/social/profiles/qa_player', route =>
    route.fulfill({ json: { profile, systems: [] } }));
  await page.goto('/profile');
  const open = page.getByRole('button', { name: 'Editar meu perfil' });
  await open.press('Enter');
  const panel = page.getByRole('region', { name: 'Editar meu perfil' });
  await expect(panel.getByRole('heading')).toBeFocused();
  expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const name = panel.getByLabel('Nome público');
  await name.fill('Aurora');
  await name.press('Escape');
  await page.getByRole('button', { name: 'Continuar editando' }).click();
  await expect(name).toHaveValue('Aurora');
  expect(writes).toBe(0);
  const save = panel.getByRole('button', { name: 'Salvar perfil' });
  await save.click();
  await expect(panel.getByRole('alert')).toBeFocused();
  await expect(name).toHaveValue('Aurora');
  await save.click();
  await expect(open).toBeFocused();
  await open.click();
  await expect(name).toHaveValue('Aurora');
  await name.fill('Descartar');
  await panel.getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Descartar alterações', exact: true }).click();
  await expect(open).toBeFocused();
  expect(writes).toBe(2);
});

test('account panel retries loading without sending a confirmation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  let reads = 0;
  await page.route('**/api/v1/me/account', route => {
    expect(route.request().method()).toBe('GET');
    if (++reads === 1) return route.fulfill({ status: 503, json: { error: 'Conta indisponível' } });
    return route.fulfill({ json: { profile, email: 'qa@example.invalid', is_active: true,
      incoming_transfers: [], owned_systems: [] } });
  });
  await page.goto('/account-settings');
  await expect(page.getByRole('alert').filter({ hasText: 'Conta indisponível' })).toBeFocused();
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByLabel('Nome de exibição')).toHaveValue('QA Player');
  expect(reads).toBe(2);
});

test('security panel does not report disabled protection after a failed read', async ({ page }) => {
  await page.route('**/auth/v1/user', route => route.fulfill({ status: 503, json: { message: 'Falha simulada' } }), { times: 1 });
  await page.goto('/security?manage=1');
  const retry = page.getByRole('button', { name: 'Tentar novamente' });
  await expect(retry).toBeVisible();
  await expect(page.locator('.security-card [role=alert]')).toBeFocused();
  await expect(page.getByText('Proteção desativada.', { exact: true })).toHaveCount(0);
  await retry.click();
  await expect(page.getByText('Proteção desativada.', { exact: true })).toBeVisible();
  await page.getByText('Perdi acesso ao autenticador', { exact: true }).press('Enter');
  await page.getByRole('link', { name: 'contato de suporte' }).press('Enter');
  await expect(page).toHaveURL('/termos#contato');
  await expect(page.locator('#contato')).toBeInViewport();
});

for (const [width, zoom] of [[1440, 2], [1280, 4]] as const) {
  zoomTest('ORG-09 security retry and lost authenticator ' + zoom, async ({ page: original, zoomPage }) => {
    const page = await zoomPage(width, zoom);
    if (page !== original) await login(page);
    let reads = 0;
    await page.route('**/auth/v1/user', route => ++reads < 3
      ? route.fulfill({ status: 503, json: { message: 'Falha temporária ao carregar os autenticadores.' } })
      : route.fulfill({ json: { id: profile.user_id, factors: [] } }));
    await page.route('**/api/v1/me/account', route => route.fulfill({ json: account }));
    await page.goto('/security?manage=1&next=%2Faccount-settings');
    const card = page.locator('.security-card');
    const retry = card.getByRole('button', { name: 'Tentar novamente' });
    const alert = card.getByRole('alert');
    const help = card.locator('summary', { hasText: 'Perdi acesso ao autenticador' });
    const status = card.getByText('Proteção desativada.', { exact: true });
    const tabTo = async (target: typeof retry, backwards = false) => {
      await page.keyboard.press(backwards ? 'Shift+Tab' : 'Tab');
      await expect(target).toBeFocused();
      await expect(target).toBeInViewport({ ratio: 0.99 });
    };
    for (let attempt = 1; attempt <= 2; attempt++) {
      await expect(alert).toBeFocused();
      await expect(alert).toBeInViewport({ ratio: 0.99 });
      await expect(status).toHaveCount(0);
      expect(reads).toBe(attempt);
      await tabTo(retry);
      await expect(help).toBeVisible();
      if (attempt === 1) {
        await tabTo(help);
        await page.keyboard.press('Enter');
        const contact = card.getByRole('link', { name: 'contato de suporte' });
        await tabTo(contact);
        await expect(contact).toHaveAttribute('href', '/termos#contato');
        await tabTo(help, true);
        await page.keyboard.press('Enter');
        await expect(contact).toBeHidden();
        await tabTo(retry, true);
      }
      await page.keyboard.press('Enter');
    }
    await expect(status).toBeVisible();
    await expect(status).toBeFocused();
    await expect(status).toBeInViewport({ ratio: 0.99 });
    await expect(alert).toHaveCount(0);
    expect(reads).toBe(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await tabTo(card.getByRole('button', { name: 'Configurar autenticador' }));
    await tabTo(help);
    await tabTo(card.getByRole('button', { name: 'Voltar às configurações' }));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/account-settings');
  });
}

test('profile panel retries only the failed username change', async ({ page }) => {
  const patches: unknown[] = [];
  let current = { ...profile };
  await page.route('**/api/v1/me/profile', route => {
    if (route.request().method() === 'PATCH') {
      const patch = route.request().postDataJSON();
      patches.push(patch);
      if (patches.length === 2) return route.fulfill({ status: 409, json: { error: 'Nome ocupado' } });
      current = { ...current, ...patch };
    }
    return route.fulfill({ json: current });
  });
  await page.route(/\/api\/v1\/social\/profiles\/[^/]+$/, route =>
    route.fulfill({ json: { profile: current, systems: [] } }));
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Editar meu perfil' }).click();
  const editor = page.getByRole('region', { name: 'Editar meu perfil' });
  await editor.getByLabel('Nome público').fill('Aurora');
  await editor.getByLabel('Novo @').fill('aurora');
  const save = editor.getByRole('button', { name: 'Salvar perfil' });
  await save.click();
  await expect(editor.getByRole('alert')).toContainText('Dados públicos salvos');
  await editor.getByLabel('Novo @').fill('aurora_2');
  await save.click();
  await expect(editor).toBeHidden();
  expect(patches).toEqual([expect.objectContaining({ display_name: 'Aurora' }), { username: 'aurora' }, { username: 'aurora_2' }]);
});

const account = { profile, email: 'qa@example.invalid', is_active: true, incoming_transfers: [], owned_systems: [] };

async function confirmation(page: Page, kind: string, data = {}) {
  // Simulate the in-memory callback after the synthetic account has confirmed by email.
  await page.addInitScript(action => {
    if (location.pathname !== '/account-settings') return;
    const marker = JSON.stringify(action);
    localStorage.setItem('rpg.pending-account-action', marker);
    Object.assign(window, { __rpgAccountConfirmation: marker });
  }, { kind, userId: profile.user_id, ...data });
  await page.route('**/auth/v1/user', route => route.fulfill({ json: { id: profile.user_id, factors: [] } }));
  await page.goto('/account-settings');
}

test('ORG-09 account isolates final deletion and cancels without mutations', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  const methods: string[] = [];
  await page.route('**/api/v1/me/account', route => {
    methods.push(route.request().method());
    return route.fulfill({ json: account });
  });
  await confirmation(page, 'delete');
  const final = page.getByLabel('Digite EXCLUIR para confirmar');
  await expect(final).toBeVisible();
  const request = page.getByLabel('Digite EXCLUIR para solicitar');
  await expect(request).not.toBeVisible();
  await final.fill('EXCLUIR');
  await expect(page.getByRole('button', { name: 'Confirmar exclusão permanente' })).toBeEnabled();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(request).toHaveValue('');
  expect(methods).toEqual(['GET']);
});

for (const [width, zoom] of [[360, 1], [1440, 2], [1280, 4]] as const)
zoomTest('ORG-09 security rejects invalid code and cancels without another read ' + zoom, async ({ page: original, zoomPage }) => {
  const page = await zoomPage(width, zoom);
  if (page !== original) await login(page);
  if (zoom === 1) await page.setViewportSize({ width, height: 820 });
  let pending = false, removed = 0, verified = 0, extraReads = 0;
  const base = '**/auth/v1/factors';
  await page.route('**/auth/v1/user', route => removed
    ? (extraReads++, route.fulfill({ status: 503, json: { message: 'Falha simulada' } }))
    : route.fulfill({ json: { id: profile.user_id, factors: pending ? [{ id: 'qa', status: 'unverified', factor_type: 'totp' }] : [] } }));
  await page.route(base, route => {
    pending = true;
    return route.fulfill({ json: { id: 'qa', totp: { secret: 'QAONLY'.repeat(8), uri: 'qa', qr_code: '<svg/>' } } });
  });
  await page.route(base + '/qa/challenge', route => route.fulfill({ json: { id: 'challenge' } }));
  await page.route(base + '/qa/verify', route => {
    verified++;
    return route.fulfill({ status: 400, json: { message: 'Código inválido' } });
  });
  await page.route(base + '/qa', route => {
    expect(route.request().method()).toBe('DELETE');
    removed++;
    return route.fulfill({ json: {} });
  });
  await page.route('**/api/v1/me/account', route => route.fulfill({ json: account }));
  await page.goto('/security?manage=1&next=%2Faccount-settings');
  const setup = page.getByRole('button', { name: 'Configurar autenticador' });
  await setup.press('Enter');
  const heading = page.getByRole('heading', { name: 'Conecte seu aplicativo' });
  await expect(heading).toBeVisible();
  await expect.soft(heading).toBeFocused({ timeout: 1000 });
  await expect.soft(heading).toBeInViewport({ ratio: 0.99, timeout: 1000 });
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  const key = page.locator('.security-secret');
  await key.scrollIntoViewIfNeeded();
  await expect(key).toBeInViewport({ ratio: 0.99 });
  const cancel = page.getByRole('button', { name: 'Cancelar configuração' });
  await page.keyboard.press('Tab');
  await expect.soft(cancel).toBeFocused({ timeout: 1000 });
  await page.keyboard.press('Tab');
  const code = page.getByLabel('Código do autenticador');
  await expect.soft(code).toBeFocused({ timeout: 1000 });
  await code.fill('123456');
  await code.press('Enter');
  const error = page.locator('#totp-error');
  await expect(error).toBeVisible();
  await expect(code).toBeFocused();
  await expect(code).toHaveValue('');
  await expect.soft(code).toBeInViewport({ ratio: 0.99, timeout: 1000 });
  await expect.soft(error).toBeInViewport({ ratio: 0.99, timeout: 1000 });
  await page.keyboard.press('Shift+Tab');
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.security-secret')).toHaveCount(0);
  await expect.soft(setup).toBeFocused({ timeout: 1000 });
  await expect(setup).toBeInViewport({ ratio: 0.99 });
  expect(extraReads).toBe(0);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const back = page.getByRole('button', { name: 'Voltar às configurações' });
  await expect.soft(back).toBeFocused({ timeout: 1000 });
  await expect(back).toBeInViewport({ ratio: 0.99 });
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/account-settings');
  expect([verified, removed]).toEqual([1, 1]);
});

for (const [width, zoom] of [[1440, 2], [1280, 4]] as const) {
  zoomTest('ORG-09 backup authenticator and cancel removal ' + zoom, async ({ page: original, zoomPage }) => {
    const page = await zoomPage(width, zoom);
    if (page !== original) await login(page);
    const factors = [{ id: 'primary', friendly_name: 'Principal', factor_type: 'totp', status: 'verified' }];
    const writes: string[] = [];
    await page.route('**/auth/v1/user', route => route.fulfill({ json: { id: profile.user_id, factors } }));
    await page.route('**/auth/v1/factors**', route => {
      const path = new URL(route.request().url()).pathname.split('/factors')[1]!;
      writes.push(route.request().method() + path);
      if (route.request().method() !== 'POST') return route.fulfill({ status: 405, json: {} });
      if (!path) return route.fulfill({ json: { id: 'backup', totp: { secret: 'QA-ONLY', uri: 'qa', qr_code: '<svg/>' } } });
      if (path.endsWith('/challenge')) return route.fulfill({ json: { id: 'qa' } });
      if (path === '/backup/verify') factors.push({ ...factors[0]!, id: 'backup', friendly_name: 'Reserva' });
      const claims = { sub: profile.user_id, aal: 'aal2', exp: Math.floor(Date.now() / 1000) + 600 };
      return route.fulfill({ json: { access_token: 'qa.' + btoa(JSON.stringify(claims)) + '.synthetic',
        user: { id: profile.user_id, factors } } });
    });
    await page.goto('/security?manage=1&next=%2Faccount-settings');
    const code = page.getByLabel('Código do autenticador');
    const verify = async () => {
      await code.fill('123456');
      await code.press('Enter');
      await expect(code).toHaveCount(0);
    };
    await verify();
    const add = page.getByRole('button', { name: 'Adicionar autenticador de reserva' });
    const disable = page.getByRole('button', { name: /^Desativar verificação em duas etapas/ });
    await disable.press('Enter');
    const cancelOnly = page.getByRole('button', { name: 'Cancelar', exact: true });
    await expect(cancelOnly).toBeFocused();
    await expect(cancelOnly).toHaveAccessibleDescription(/Principal.*não exigirão o segundo fator/);
    await page.keyboard.press('Escape');
    await expect(disable).toBeFocused();
    await add.press('Enter');
    await expect(page.getByRole('heading', { name: 'Conecte seu aplicativo' })).toBeFocused();
    await verify();
    await expect(add).toBeFocused();
    await expect(page.locator('.security-secret')).toHaveCount(0);
    const buttons = page.getByRole('button', { name: /^Remover autenticador/ });
    await expect(buttons).toHaveCount(2);
    for (const [index, name] of ['Principal', 'Reserva'].entries()) {
      const button = buttons.nth(index);
      await expect(button).toHaveAccessibleName(new RegExp(name));
      await button.press('Enter');
      const confirmation = page.getByRole('region', { name: 'Confirmar remoção do autenticador' });
      await expect(confirmation).toContainText(name);
      const cancel = confirmation.getByRole('button', { name: 'Cancelar' });
      await expect(cancel).toBeFocused();
      await expect(cancel).toBeInViewport({ ratio: 0.99 });
      if (index === 1) {
        await page.keyboard.press('Tab');
        await expect(confirmation.getByRole('button', { name: 'Confirmar remoção' })).toBeFocused();
        await page.keyboard.press('Escape');
      } else await page.keyboard.press('Enter');
      await expect(confirmation).toHaveCount(0);
      await expect(button).toBeFocused();
      await expect(button).toBeInViewport({ ratio: 0.99 });
      await expect(buttons).toHaveCount(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
    expect(writes).toEqual(['POST/primary/challenge', 'POST/primary/verify', 'POST', 'POST/backup/challenge', 'POST/backup/verify']);
  });
}

test('ORG-09 account retries a failed read after accepting ownership only once', async ({ page }) => {
  const transfer = { id: 'qa-transfer', system_id: 'qa-system', system_name: 'Torre', from_display_name: 'Lume' };
  let reads = 0, accepts = 0;
  await page.route('**/api/v1/me/account', route => {
    if (++reads === 2) return route.fulfill({ status: 503, json: { error: 'Falha simulada' } });
    return route.fulfill({ json: { ...account, incoming_transfers: reads === 1 ? [transfer] : [] } });
  });
  await page.route('**/api/v1/me/account/owner-transfers/qa-transfer/accept', route => {
    accepts++;
    return route.fulfill({ json: { status: 'accepted' } });
  });
  await confirmation(page, 'accept-transfer', { transferId: transfer.id });
  await expect(page.locator('#account-confirm-heading')).toBeFocused();
  await expect(page.locator('.account-settings-confirm')).toContainText('Torre · De Lume');
  await page.getByRole('button', { name: 'Aceitar transferência', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Transferência aceita' })).toBeFocused();
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByLabel('Nome de exibição')).toBeVisible();
  await expect(page.locator('.account-settings-confirm')).toHaveCount(0);
  expect([reads, accepts]).toEqual([3, 1]);
});

for (const kind of ['request-transfer', 'cancel-transfer', 'accept-transfer']) {
  test('ORG-09 account blocks obsolete ' + kind, async ({ page }) => {
    await page.route('**/api/v1/me/account', route => route.fulfill({ json: account }));
    await confirmation(page, kind, kind === 'request-transfer'
      ? { systemId: 'qa-system', targetUserId: 'qa-target' } : { transferId: 'obsolete' });
    const panel = page.locator('.account-settings-confirm');
    await expect(panel).toContainText('não está mais disponível');
    await expect(panel.getByRole('button').first()).toBeDisabled();
    await panel.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(page.getByLabel('Nome de exibição')).toBeVisible();
  });
}

test('ORG-09 account blocks deletion while a system still belongs to the account', async ({ page }) => {
  await page.route('**/api/v1/me/account', route => route.fulfill({ json: {
    ...account, owned_systems: [{ id: 'qa-system', name: 'Torre', candidates: [] }],
  } }));
  await confirmation(page, 'delete');
  await expect(page.getByRole('button', { name: 'Confirmar exclusão permanente' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByText('Confirmação cancelada.')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Enviar link para exclusão' })).toBeDisabled();
});

test('ORG-09 account rejects mismatched passwords and cancels', async ({ page }) => {
  await page.route('**/api/v1/me/account', route => route.fulfill({ json: account }));
  await confirmation(page, 'password-change');
  await page.getByLabel('Nova senha', { exact: true }).fill('Synthetic-1');
  await page.getByLabel('Confirme a nova senha').fill('Synthetic-2');
  await page.getByRole('button', { name: 'Atualizar senha', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'confirme-a corretamente' })).toBeFocused();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.locator('.account-settings-confirm')).toHaveCount(0);
  await expect(page.getByText('Confirmação cancelada.')).toBeFocused();
});

for (const fallback of [false, true]) test('ORG-09 profile guards header links and browser history ' + (fallback ? 'without Navigation API' : 'with Navigation API'), async ({ page }) => {
  if (fallback) await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined, configurable: true }));
  await page.route('**/api/v1/me/profile', route => {
    expect(route.request().method()).toBe('GET');
    return route.fulfill({ json: profile });
  });
  await page.route('**/api/v1/social/profiles/qa_player', route =>
    route.fulfill({ json: { profile, systems: [] } }));
  await page.goto('/profile');
  const open = page.getByRole('button', { name: 'Editar meu perfil' });
  await open.click();
  const name = page.getByLabel('Nome público');
  await name.fill('Bruma');
  const home = page.getByRole('link', { name: 'Bifrost RPG início' });
  await home.click();
  const stay = page.getByRole('button', { name: 'Continuar editando' });
  await expect(stay).toBeFocused();
  await stay.press('Enter');
  await expect(name).toHaveValue('Bruma');
  await home.click();
  await page.getByRole('button', { name: 'Descartar alterações', exact: true }).click();
  await expect(page).toHaveURL('/dashboard');
  await page.goBack();
  await open.click();
  await expect(name).toHaveValue('QA Player');
  await name.fill('Lume');
  await page.evaluate(() => history.forward());
  await expect(stay).toBeVisible();
  await stay.click();
  await expect(name).toHaveValue('Lume');
  await expect(page).toHaveURL('/profile');
});

for (const width of [360, 1440]) test('ORG-09 public profile reading and confirmed delivery ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 840 });
  const friend = { ...profile, user_id: 'd6000000-0000-4000-8000-000000000006', username: 'lua', display_name: 'Lua' };
  await page.route('**/social/profiles/lua', route => route.fulfill({ json: { profile: friend, systems: [] } }));
  await page.route('**/social/profiles/lua/comments', route => route.fulfill({ json: { comments: [] } }));
  await page.route('**/me/friends', route => route.fulfill({ json: { friends: [friend] } }));
  let writes = 0;
  await page.route('**/direct-messages/' + friend.user_id, route => {
    if (route.request().method() === 'POST') {
      writes++;
      return route.fulfill({ json: { status: 'sent', id: 'sent' } });
    }
    if (writes) return route.fulfill({ status: 503, json: { error: 'Falha de leitura' } });
    return route.fulfill({ json: { messages: [
      { id: 'one', sender_user_id: friend.user_id, content: 'Olá', created_at: '2026-12-20T12:00:00Z' },
      { id: 'two', sender_user_id: profile.user_id, content: 'Boa tarde', created_at: '2026-12-20T12:01:00Z' },
    ] } });
  });
  await page.goto('/players/lua');
  for (const name of ['Sobre mim', 'Interesses', 'Mural']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  const wall = page.getByRole('textbox', { name: 'Escreva um comentário' });
  await wall.fill('Lua');
  await expect(wall).toHaveAccessibleDescription('3/500');
  const open = page.getByRole('button', { name: 'Enviar mensagem', exact: true });
  await open.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Conversa com @lua' });
  const history = dialog.getByRole('region', { name: 'Mensagens privadas' });
  await expect(dialog.getByRole('status')).toHaveText('2 mensagens no histórico.');
  await expect(history.locator('p').first()).toContainText('Lua. Olá');
  await expect(history.locator('p').last()).toContainText('Você. Boa tarde');
  await history.focus();
  await page.keyboard.press('Tab');
  const draft = dialog.getByRole('textbox', { name: 'Mensagem privada' });
  await expect(draft).toBeFocused();
  await draft.fill('Até breve');
  await dialog.getByRole('button', { name: 'Enviar', exact: true }).press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('Mensagem enviada.');
  await expect(draft).toHaveValue('');
  await expect(dialog.getByText('Esta conversa ainda não começou.')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await expect(wall).toHaveValue('Lua');
  expect(writes).toBe(1);
});
