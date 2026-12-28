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
  await editor.getByRole('button', { name: 'Publicar versão', exact: true }).click();
  await expect(editor.getByText('Versão publicada 1 · Pública')).toBeVisible();

  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Biblioteca de templates' })).toHaveCount(0);
  await page.goto('/dashboard/systems/new');
  await page.getByRole('button', { name: 'Biblioteca de templates', exact: true }).click();
  const library = page.getByRole('dialog', { name: 'Biblioteca de templates' });
  await expect(library.getByRole('combobox', { name: 'Template', exact: true })).toHaveValue(templateId);
  await library.getByLabel('Nome do novo sistema').fill('Minha campanha de batedores');
  await library.getByRole('button', { name: 'Criar cópia privada', exact: true }).click();
  await expect(page).toHaveURL(new RegExp('/systems/' + cloneId + '/master$'));
  await expect(page.getByRole('heading',{name:/Modo Mestre · Aventura/})).toBeVisible();
});
