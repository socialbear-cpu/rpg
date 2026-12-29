import { expect, test, type Page } from '@playwright/test';

const system = 'd2000000-0000-4000-8000-000000000001';
const base = '/dashboard/systems/' + system + '/manage';
const id = 'd5000000-0000-4000-8000-000000000001';
const paths = [
  ['settings/invites', 'Pessoas', 'Convites'],
  ['community/requests', 'Pessoas', 'Pedidos de entrada'],
  ['game/currencies', 'Economia', 'Moedas'],
  ['sheet', 'Fichas', 'Fichas'],
  ['game/entities', 'Mundo', 'NPCs e criaturas'],
] as const;

test.beforeEach(async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
});

const sidebar = (page: Page) => page.locator('.system-management-sidebar');
const button = (page: Page, name: string) => sidebar(page).getByRole('button', { name, exact: true });

async function stay(page: Page, source: string) {
  // Direct links have no earlier Codex entry. Overview is still ahead after Back.
  await page.evaluate(menu => menu ? history.back() : history.forward(), source === 'menu');
  const dialog = page.getByRole('dialog', { name: 'Alterações não salvas' });
  await dialog.getByRole('button', { name: 'Permanecer na página' }).click();
  await expect(dialog).toBeHidden();
}

for (const [hash, area, topic] of paths) {
  for (const source of ['link', 'menu']) test('ORG-05 ' + topic + ' via ' + source, async ({ page }) => {
    const url = base + '#' + hash;
    const writes: Record<string, unknown>[] = [];
    const route = '**/game-systems/' + system;
    if (hash === 'settings/invites') {
      await page.route('**/api/v1/me/friends', r => r.fulfill({ json: { friends: [{ user_id: id, display_name: 'Lua', username: 'lua' }] } }));
      await page.route(route + '/settings/invitations', r => {
        writes.push(r.request().postDataJSON());
        return r.fulfill({ status: 201, json: { invitation: { id, status: 'pending_recipient' } } });
      });
    } else if (hash === 'community/requests') {
      const pending = { id, user_name: 'Lua', status: 'pending', revision: 1, updated_at: '2026-12-18T10:00:00Z' };
      await page.route(route + '/admission-requests?*', r => r.fulfill({ json: {
        requests: writes.length ? [] : [pending], page: 1, page_size: 20, total: writes.length ? 0 : 1,
      } }));
      await page.route(route + '/admission-requests/*/decision', r => {
        writes.push(r.request().postDataJSON());
        return r.fulfill({ json: { request: { ...pending, status: 'approved', revision: 2 } } });
      });
    } else if (hash === 'game/currencies') {
      await page.route(route + '/currencies', r => {
        if (r.request().method() === 'PUT') writes.push(r.request().postDataJSON());
        return r.fulfill({ json: { status: 'ok', currencies: writes.map(c => ({ ...c, id, revision: 1 })), rates: [] } });
      });
    } else if (hash === 'game/entities') {
      await page.route(route + '/entity-library', r => {
        if (r.request().method() === 'POST') {
          writes.push(r.request().postDataJSON());
          return r.fulfill({ status: 201, json: { ...writes[0], id, revision: 1 } });
        }
        return r.fulfill({ json: { can_manage: true, entries: writes.map(c => ({ ...c, id, revision: 1 })), localities: [] } });
      });
    }
    await page.goto(source === 'link' ? url : base + '#overview');
    if (source === 'menu') {
      await button(page, area).click();
      if (topic !== area && hash !== 'game/entities') await button(page, topic).click();
    }
    await expect(page).toHaveURL(url);
    await expect(button(page, area)).toHaveAttribute('aria-current', 'page');
    if (topic !== area) await expect(button(page, topic)).toHaveAttribute('aria-current', 'location');
    await button(page, 'Visão geral').click();
    await expect(page).toHaveURL(base + '#overview');
    await page.goBack();
    await expect(page).toHaveURL(url);
    await expect(button(page, area)).toHaveAttribute('aria-current', 'page');

    if (hash === 'settings/invites') {
      await page.getByRole('button', { name: 'Convidar amigo' }).click();
      const friend = page.getByRole('combobox', { name: 'Amigo', exact: true });
      await friend.selectOption(id);
      await stay(page, source);
      await expect(friend).toHaveValue(id);
      await page.getByRole('button', { name: 'Salvar convite' }).click();
      await expect(friend).toBeHidden();
      expect(writes).toEqual([{ user_id: id, valid_for_hours: 168 }]);
    } else if (hash === 'community/requests') {
      await page.getByRole('button', { name: 'Aprovar pedido de Lua' }).click();
      const response = page.getByLabel('Resposta (opcional)');
      await response.fill('Bem-vinda');
      await stay(page, source);
      await expect(response).toHaveValue('Bem-vinda');
      await page.getByRole('button', { name: 'Confirmar aprovação' }).click();
      await expect(response).toBeHidden();
      expect(writes).toEqual([expect.objectContaining({ decision: 'approve', expected_revision: 1, response: 'Bem-vinda' })]);
    } else if (hash === 'game/currencies') {
      const form = page.getByRole('group', { name: 'Criar moeda' });
      await form.getByLabel('Código', { exact: true }).fill('ruby');
      const name = form.getByLabel('Nome', { exact: true });
      await name.fill('Rubis');
      await stay(page, source);
      await expect(name).toHaveValue('Rubis');
      await form.getByRole('button', { name: 'Salvar moeda' }).click();
      await expect(page.getByRole('combobox', { name: 'Moeda', exact: true })).toHaveValue('ruby');
      expect(writes).toEqual([expect.objectContaining({ code: 'ruby', name: 'Rubis', expected_revision: 0 })]);
    } else if (hash === 'sheet') {
      const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
      await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
      const label = editor.getByLabel(/^Nome do (campo selecionado|atributo)$/);
      await label.fill('Vigor');
      await stay(page, source);
      await expect(label).toHaveValue('Vigor');
      await page.getByRole('button', { name: 'Revisar e publicar' }).click();
      await page.getByRole('button', { name: 'Confirmar publicação' }).click();
      await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
    } else {
      await page.getByRole('button', { name: 'Novo modelo' }).click();
      const form = page.getByRole('group', { name: 'Criar modelo' });
      await form.getByRole('radio', { name: 'Criatura' }).check();
      const name = form.getByLabel('Nome', { exact: true });
      await name.fill('Guardiã');
      await stay(page, source);
      await expect(name).toHaveValue('Guardiã');
      await form.getByRole('button', { name: 'Salvar modelo' }).click();
      await expect(page.getByRole('button', { name: 'Editar Guardiã' })).toBeVisible();
      expect(writes).toEqual([expect.objectContaining({ kind: 'creature', name: 'Guardiã' })]);
    }
    await expect(page).toHaveURL(url);
  });
}

test('ORG-05 trocar moeda protege o rascunho e salvar permite sair', async ({ page }) => {
  const writes: unknown[] = [];
  await page.route('**/game-systems/' + system + '/currencies', r => {
    if (r.request().method() === 'PUT') writes.push(r.request().postDataJSON());
    return r.fulfill({ json: { currencies: [
      { code: 'primary', name: 'Créditos', precision: 2, active: true, id, revision: 1 },
    ], rates: [] } });
  });
  await page.goto(base + '#game/currencies');
  const select = page.getByRole('combobox', { name: 'Moeda', exact: true });
  const form = page.getByRole('group', { name: 'Criar moeda' });
  const name = form.getByLabel('Nome', { exact: true });
  await name.fill('Temporária');
  await select.selectOption('primary');
  await page.getByRole('button', { name: 'Descartar alterações' }).click();
  await expect(select).toHaveValue('primary');
  await select.selectOption('');
  await expect(name).toHaveValue('');
  expect(writes).toHaveLength(0);
  await form.getByLabel('Código', { exact: true }).fill('ruby');
  await name.fill('Rubis');
  await button(page, 'Pessoas').click();
  await page.getByRole('button', { name: 'Salvar e continuar' }).click();
  await expect(page).toHaveURL(base + '#people');
  expect(writes).toEqual([expect.objectContaining({ code: 'ruby', name: 'Rubis' })]);
});

test('ORG-05 busca e permissões dos cinco destinos', async ({ page }) => {
  await page.goto(base + '#overview');
  const search = page.getByRole('searchbox', { name: 'Buscar no Códice' });
  for (const [hash, area, topic] of paths) {
    await search.fill(topic);
    await search.press('Enter');
    await expect(page).toHaveURL(base + '#' + hash);
    await expect(button(page, area)).toHaveAttribute('aria-current', 'page');
  }
  for (const role of ['moderator', 'player']) {
    const target = base.replace(system, system.slice(0, -1) + (role === 'moderator' ? '3' : '2'));
    for (const [hash, area] of paths) {
      await page.goto(target + '#' + hash);
      if (role === 'moderator') await expect(page.getByLabel('Buscar chat', { exact: true })).toBeVisible();
      else await expect(page.getByRole('heading', { name: 'Você não pode gerenciar este sistema' })).toBeVisible();
      await expect(button(page, area)).toHaveCount(0);
      await expect(search).toHaveCount(0);
    }
  }
});
