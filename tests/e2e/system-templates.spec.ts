import { expect, test } from '@playwright/test';
import type { SaveSystemTemplateInput, SystemTemplateBundle, SystemTemplateSummary } from '@rpg/contracts/http/system-templates';

const system = 'd2000000-0000-4000-8000-000000000001';
const templateId = 'd2000000-0000-4000-8000-000000000021';
const cloneId = 'd2000000-0000-4000-8000-000000000022';
const draft: SystemTemplateBundle = {
  schema_version: 1, metadata: { title: 'Mundo da fronteira', description: '' },
  sheet: { version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }] },
  progression: { mode: 'linear', cost: 100 }, catalog: { taxonomy: [], abilities: [], items: [] },
  settings: { play_mode: ['text'], tags: [], currency_name: 'Marcas', modules: {
    inventory: true, economy: true, store: true, trading: true, experience: true, daily_rewards: true, events: true, community: true,
  } },
  dependencies: { catalog_references: 'package', external: [] },
};

test('exports definitions, publishes a public template, and starts a private clone from the library', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  let summary: SystemTemplateSummary | null = null;
  await page.route('**/api/v1/owner/game-systems/' + system + '/template', async route => {
    if (route.request().method() === 'PUT') {
      const input = route.request().postDataJSON() as SaveSystemTemplateInput;
      expect(input).toEqual({ action: 'publish', visibility: 'public', expected_revision: 0,
        title: 'Batedores da fronteira', description: 'Regras de exploração' });
      summary = { id: templateId, title: 'Batedores da fronteira', description: 'Regras de exploração', visibility: 'public',
        revision: 1, version: 1, published_at: '2026-12-19T12:00:00Z' };
      return route.fulfill({ json: { status: 'ok', template: summary } });
    }
    return route.fulfill({ json: { status: 'ok', template: summary, bundle: draft } });
  });
  await page.route('**/api/v1/system-templates?page=1', route =>
    route.fulfill({ json: { status: 'ok', templates: summary ? [summary] : [], has_more: false } }));
  await page.route('**/api/v1/system-templates/' + templateId + '/versions/1/clones', async route => {
    const { name, request_id } = route.request().postDataJSON();
    expect(name).toBe('Minha campanha de batedores');
    expect(request_id).toMatch(/^[0-9a-f-]{36}$/);
    return route.fulfill({ json: { status: 'ok', system_id: cloneId } });
  });

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/dashboard/systems/' + system + '/manage#settings');
  await page.getByRole('button', { name: 'Gerenciar template', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Templates e exportação' });
  const downloaded = page.waitForEvent('download');
  await editor.getByRole('button', { name: 'Baixar exportação JSON' }).click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe('bifrost-template.json');
  const chunks: Uint8Array[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  expect(JSON.parse(Buffer.concat(chunks).toString('utf8'))).toEqual(draft);
  await editor.getByLabel('Título do template').fill('Batedores da fronteira');
  await editor.getByLabel('Descrição do template').fill('Regras de exploração');
  await editor.getByRole('combobox', { name: 'Visibilidade do template' }).selectOption('public');
  await page.keyboard.press('Escape');
  await expect(editor).toBeHidden();
  await page.getByRole('button', { name: 'Visão geral', exact: true }).click();
  await expect(page.getByLabel('Nome do sistema', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Gerenciar template', exact: true }).click();
  await editor.getByRole('button', { name: 'Recuperar alterações' }).click({ timeout: 3000 });
  await expect(editor.getByLabel('Título do template')).toHaveValue('Batedores da fronteira');
  await expect(editor.getByLabel('Descrição do template')).toHaveValue('Regras de exploração');
  await expect(editor.getByLabel('Visibilidade do template')).toHaveValue('public');
  expect(summary).toBeNull();
  await editor.getByRole('button', { name: 'Publicar versão', exact: true }).click();
  await expect(editor.getByText('Versão publicada 1 · Pública')).toBeVisible();
  await expect(editor.getByText('Há alterações não salvas nesta aba.')).toHaveCount(0);
  await expect(editor.getByRole('button', { name: 'Baixar cópia para conferir' })).toHaveCount(0);

  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Biblioteca de templates' })).toHaveCount(0);
  await page.goto('/dashboard/systems/new');
  await page.getByRole('button', { name: 'Biblioteca de templates', exact: true }).click();
  const library = page.getByRole('dialog', { name: 'Biblioteca de templates' });
  await expect(library.getByRole('combobox', { name: 'Template', exact: true })).toHaveValue(templateId);
  await library.getByLabel('Nome do novo sistema').fill('Minha campanha de batedores');
  await library.getByRole('button', { name: 'Criar cópia privada', exact: true }).click();
  await expect(page).toHaveURL('/dashboard/systems/' + cloneId + '/manage#localities');
  await expect(page.getByText('Modo Mestre',{exact:true})).toHaveCount(0);
});

test('template visibility changes keep unpublished text and separate conflicting revisions', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  let summary: SystemTemplateSummary = { id: templateId, title: 'Versão inicial', description: '',
    visibility: 'public', revision: 1, version: 1, published_at: '2026-12-19T12:00:00Z' };
  let writes = 0;
  await page.route('**/api/v1/owner/game-systems/' + system + '/template', async route => {
    if (route.request().method() === 'PUT') {
      writes++;
      expect(route.request().postDataJSON()).toEqual({ action: 'visibility', visibility: 'private', expected_revision: 1 });
      summary = { ...summary, visibility: 'private', revision: 2 };
    }
    await route.fulfill({ json: { status: 'ok', template: summary, bundle: draft } });
  });
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/dashboard/systems/' + system + '/manage#settings/templates');
  const open = page.getByRole('button', { name: 'Gerenciar template', exact: true });
  const editor = page.getByRole('dialog', { name: 'Templates e exportação' });
  const title = editor.getByLabel('Título do template');
  await open.click();
  await title.fill('Ainda em revisão');
  await editor.getByLabel('Visibilidade do template').selectOption('private');
  await editor.getByRole('button', { name: 'Salvar visibilidade' }).click();
  await expect(editor.getByText('Versão publicada 1 · Privada')).toBeVisible();
  await expect(title).toHaveValue('Ainda em revisão', { timeout: 2000 });
  await page.reload();
  await open.click();
  await editor.getByRole('button', { name: 'Recuperar alterações' }).click();
  await expect(title).toHaveValue('Ainda em revisão');
  summary = { ...summary, title: 'Edição mais recente', revision: 3, version: 2 };
  await page.reload();
  await open.click();
  await expect(editor.getByRole('button', { name: 'Baixar cópia para conferir' })).toBeVisible();
  await expect(editor.getByRole('button', { name: 'Recuperar alterações' })).toHaveCount(0);
  await editor.getByRole('button', { name: 'Descartar cópia local' }).click();
  await expect(title).toHaveValue('Edição mais recente');
  expect(writes).toBe(1);
});

test.describe('ORG-09 modelos e auditoria', () => {
  test.use({ timezoneId: 'America/Sao_Paulo', viewport: { width: 360, height: 800 } });
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/dashboard/);
  });

  test('biblioteca separa a comparação da cópia e repete o mesmo pedido', async ({ page }) => {
    const base = '**/api/v1/system-templates';
    const copies: { name: string; request_id: string }[] = [];
    let lists = 0;
    await page.route(base + '?page=1', route => {
      lists++;
      return route.fulfill({ json: { templates: [{ id: templateId, title: 'Fronteira', visibility: 'public', version: 3 }] } });
    });
    await page.route(base + '/' + templateId + '/comparison?from=2&to=3', route =>
      route.fulfill({ json: { comparison: { from_version: 2, to_version: 3, changes: ['catalog'] } } }));
    await page.route(base + '/' + templateId + '/versions/1/clones', route => {
      copies.push(route.request().postDataJSON());
      return copies.length < 3 ? route.fulfill({ status: 409, json: { error: 'Falha na cópia' } })
        : route.fulfill({ json: { system_id: cloneId } });
    });
    await page.goto('/dashboard/systems/new');
    await page.getByRole('button', { name: 'Biblioteca de templates' }).click();
    const dialog = page.getByRole('dialog', { name: 'Biblioteca de templates' });
    const compare = dialog.getByText('Comparar versões');
    await compare.click();
    const result = dialog.getByRole('region', { name: 'Diferenças entre versões' });
    await expect(result).toContainText('Catálogo');
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await dialog.getByLabel('Versão', { exact: true }).fill('1');
    await expect.soft(result).toHaveCount(0, { timeout: 1000 });
    expect.soft(lists).toBe(1);
    await dialog.getByLabel('Comparar com a versão').fill('1');
    await expect(compare).toBeDisabled();
    await dialog.getByLabel('Comparar com a versão').fill('9');
    const clone = dialog.getByText('Criar cópia privada');
    const name = dialog.getByLabel('Nome do novo sistema');
    await name.fill('   ');
    await expect(clone).toBeDisabled();
    await name.fill('Fronteira');
    for (let i = 1; i <= 2; i++) {
      await clone.click();
      await expect.poll(() => copies.length, { timeout: 2500 }).toBe(i);
      await expect(dialog.getByRole('alert')).toBeVisible();
    }
    expect(copies[0].request_id).toBeTruthy();
    expect(copies[1]).toEqual(copies[0]);
    await name.fill('  Outra cópia  ');
    await clone.click();
    await expect(page).toHaveURL('/dashboard/systems/' + cloneId + '/manage#localities');
    expect(copies[2].name).toBe('Outra cópia');
    expect(copies[2].request_id).not.toBe(copies[0].request_id);
  });

  test('biblioteca permite reenviar o arquivo e importar sem duplicar o pedido', async ({ page }) => {
    const base = '**/api/v1/system-templates';
    const imports: { name: string; request_id: string; bundle: unknown }[] = [];
    let previews = 0;
    await page.route(base + '?page=1', route => route.fulfill({ json: { templates: [] } }));
    await page.route(base + '/imports/preview', route => ++previews === 1
      ? route.fulfill({ status: 503, json: { error: 'Prévia indisponível' } })
      : route.fulfill({ json: { preview: { title: 'Aurora', schema_version: 1, steps: 1, items: 0 } } }));
    await page.route(base + '/imports', route => {
      imports.push(route.request().postDataJSON());
      return imports.length === 1 ? route.fulfill({ status: 503, json: { error: 'Tente novamente' } })
        : route.fulfill({ json: { system_id: cloneId } });
    });
    await page.goto('/dashboard/systems/new');
    await page.getByRole('button', { name: 'Biblioteca de templates' }).click();
    const dialog = page.getByRole('dialog', { name: 'Biblioteca de templates' });
    await dialog.getByText('Importar arquivo JSON').click();
    const input = dialog.locator('input[type=file]');
    const upload = (text: string) => input.setInputFiles({ name: 'modelo.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await upload('{');
    await expect(dialog.getByRole('alert')).toContainText('JSON válido');
    await upload(JSON.stringify({ text: 'á'.repeat(1_000_000) }));
    await expect(dialog.getByRole('alert')).toContainText('tamanho', { timeout: 2000 });
    expect(previews).toBe(0);
    await upload(JSON.stringify(draft));
    await expect(dialog.getByRole('alert')).toContainText('Prévia indisponível');
    await expect(dialog.getByRole('alert')).toBeFocused();
    await expect(input).toHaveValue('');
    await upload(JSON.stringify(draft));
    const name = dialog.getByLabel('Nome do sistema importado');
    await expect(name).toHaveValue('Aurora');
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await name.fill('   ');
    const submit = dialog.getByText('Importar como sistema privado');
    await expect(submit).toBeDisabled();
    await name.fill('  Campanha  ');
    await submit.click();
    await expect(dialog.getByRole('alert')).toContainText('Tente novamente');
    await submit.click();
    await expect(page).toHaveURL('/dashboard/systems/' + cloneId + '/manage#localities');
    expect(imports).toHaveLength(2);
    expect(imports[0]).toMatchObject({ name: 'Campanha', bundle: draft, request_id: expect.any(String) });
    expect(imports[1]).toEqual(imports[0]);
  });

  test('reavalia falhas e atualiza a exportação sem perder o título', async ({ page }) => {
    const path = '**/api/v1/owner/game-systems/' + system + '/template';
    let current = 1;
    let reads = 0;
    const actions: string[] = [];
    await page.route(path, route => {
      reads++;
      return route.fulfill({ json: { template: null, bundle: { ...draft, sheet: { ...draft.sheet, version: current } } } });
    });
    await page.route(path + '-origin', route => route.fulfill({ json: {
      origin: { title: 'Fronteira', current_version: current, latest_version: 2 },
    } }));
    await page.route(path + '-origin/updates', route => {
      const { action } = route.request().postDataJSON();
      actions.push(action);
      if (action === 'apply') {
        if (actions.length === 2) return route.fulfill({ status: 409, json: { error: 'Reveja o impacto' } });
        current = 2;
      }
      return route.fulfill({ json: { impact: { compatible: true, changes: ['sheet'], from_version: 1, to_version: 2, existing_characters: 3 } } });
    });
    await page.goto('/dashboard/systems/' + system + '/manage#settings/templates');
    await page.getByRole('button', { name: 'Gerenciar template' }).click();
    const editor = page.getByRole('dialog', { name: 'Templates e exportação' });
    const title = editor.getByLabel('Título do template');
    await title.fill('   ');
    await expect.soft(editor.getByText('Publicar versão')).toBeDisabled({ timeout: 1200 });
    await title.fill('Rascunho local');
    await editor.getByText('Atualizações do template de origem').click();
    const preview = editor.getByText('Analisar impacto');
    const apply = editor.getByText('Aplicar versão compatível');
    await preview.click();
    await apply.click();
    await expect(editor.getByRole('alert')).toBeVisible();
    await expect(apply).toHaveCount(0);
    await preview.click();
    await apply.click();
    await expect(editor.getByText('Versão 2 aplicada.')).toBeVisible();
    await expect.poll(() => reads).toBeGreaterThan(1);
    await expect(title).toHaveValue('Rascunho local');
    expect(actions).toEqual(['preview', 'apply', 'preview', 'apply']);
    const download = page.waitForEvent('download');
    await editor.getByText('Baixar exportação JSON').click();
    const file = await (await download).path();
    const { readFile } = await import('node:fs/promises');
    expect(JSON.parse(await readFile(file, 'utf8')).sheet.version).toBe(2);
  });

  test('valida período, usa UTC e limpa os filtros', async ({ page }) => {
    const queries: URLSearchParams[] = [];
    await page.route('**/owner/game-systems/' + system + '/settings/audit**', route => {
      const query = new URL(route.request().url()).searchParams;
      queries.push(query);
      const entries = query.has('action') ? [] : [{
        id: 'a', action: 'save_access', resource_type: 'system', occurred_at: '2026-12-07T01:00:00Z', format_version: 0,
      }];
      return route.fulfill({ json: { entries, total: entries.length, page: 1, page_size: 20 } });
    });
    await page.goto('/dashboard/systems/' + system + '/manage#settings/audit');
    const audit = page.getByRole('region', { name: 'Auditoria administrativa' });
    await expect(audit.locator('time')).toContainText('07/12/2026', { timeout: 4000 });
    const submit = audit.getByText('Filtrar auditoria');
    const actor = audit.getByLabel('ID do ator');
    await actor.fill('inválido');
    await submit.click();
    await expect(actor).toBeFocused();
    await actor.fill(system);
    const action = audit.getByLabel('Ação', { exact: true });
    await action.fill('ação inválida');
    await submit.click();
    await expect(action).toBeFocused();
    await action.fill('save_access');
    await audit.locator('[name=from]').fill('2026-12-07');
    await audit.locator('[name=to]').fill('2026-12-07');
    await submit.click();
    await expect(audit.locator('[name=to]')).toBeFocused();
    expect(queries).toHaveLength(1);
    await audit.locator('[name=to]').fill('2026-12-08');
    await submit.click();
    await expect(audit.getByText('Nenhum registro encontrado.')).toBeVisible();
    expect(queries.at(-1)?.get('actor_user_id')).toBe(system);
    await audit.getByText('Limpar filtros').click();
    await expect(audit.locator('time')).toBeVisible();
    expect(queries.at(-1)?.has('action')).toBe(false);
    await expect(audit.locator('[name=from]')).toHaveValue('');
  });
});
