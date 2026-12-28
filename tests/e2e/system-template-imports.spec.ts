import { expect, test, type Page } from '@playwright/test';
import type { SystemTemplateBundle, SystemTemplateUpdateImpact } from '@rpg/contracts/http/system-templates';

const system = 'd2000000-0000-4000-8000-000000000001';
const template = 'd2000000-0000-4000-8000-000000000021';
const imported = 'd2000000-0000-4000-8000-000000000024';
const bundle: SystemTemplateBundle = {
  schema_version: 1, metadata: { title: 'Batedores', description: 'Regras de exploração' },
  sheet: { version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }] },
  progression: { mode: 'linear', cost: 100 }, catalog: { taxonomy: [], abilities: [], items: [] },
  settings: { play_mode: ['text'], tags: [], currency_name: 'Marcas', modules: {
    inventory: true, economy: true, store: true, trading: true, experience: true, daily_rewards: true, events: true, community: true,
  } },
  dependencies: { catalog_references: 'package', external: [] },
};

async function logIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test('compares published versions and imports a validated JSON file into a private system', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  await page.route('**/api/v1/system-templates?page=1', route => route.fulfill({ json: { status: 'ok',
    templates: [{ id: template, title: 'Batedores', description: 'Exploração', visibility: 'public', revision: 2, version: 2,
      published_at: '2026-12-19T12:00:00Z' }], has_more: false,
  } }));
  await page.route('**/api/v1/system-templates/' + template + '/comparison?from=1&to=2', route =>
    route.fulfill({ json: { status: 'ok', comparison: { from_version: 1, to_version: 2, changes: ['sheet','progression'] } } }));
  await page.route('**/api/v1/system-templates/imports/preview', route => {
    expect(route.request().postDataJSON()).toEqual({ bundle });
    return route.fulfill({ json: { status: 'ok', preview: { title: 'Batedores', schema_version: 1, items: 0, steps: 1, play_mode: ['text'] } } });
  });
  await page.route('**/api/v1/system-templates/imports', route => {
    expect(route.request().postDataJSON()).toEqual({ bundle, name: 'Minha campanha importada', request_id: expect.stringMatching(/^[a-f0-9-]{36}$/) });
    return route.fulfill({ json: { status: 'ok', system_id: imported } });
  });

  await logIn(page);
  await expect(page.getByRole('button', { name: 'Biblioteca de templates' })).toHaveCount(0);
  await page.goto('/dashboard/systems/new');
  await page.getByRole('button', { name: 'Biblioteca de templates', exact: true }).click();
  const library = page.getByRole('dialog', { name: 'Biblioteca de templates' });
  await library.getByRole('button', { name: 'Comparar versões', exact: true }).click();
  const difference = library.getByRole('region', { name: 'Diferenças entre versões' });
  await expect(difference.getByText('Ficha e regras')).toBeVisible();
  await expect(difference.getByText('Progressão')).toBeVisible();
  await library.getByRole('button', { name: 'Importar arquivo JSON', exact: true }).click();
  const upload = library.getByLabel('Arquivo JSON');
  await upload.setInputFiles({ name: 'inválido.json', mimeType: 'application/json', buffer: Buffer.from('{inválido') });
  await expect(library.getByText('O arquivo não contém JSON válido.')).toBeVisible();
  await upload.setInputFiles({ name: 'batedores.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bundle)) });
  const name = library.getByLabel('Nome do sistema importado');
  await expect(name).toHaveValue('Batedores');
  await name.fill('Minha campanha importada');
  await library.getByRole('button', { name: 'Importar como sistema privado', exact: true }).click();
  await expect(page).toHaveURL(new RegExp('/systems/' + imported + '/master$'));
  await expect(page.getByRole('heading',{name:/Modo Mestre · Aventura/})).toBeVisible();
});

test('previews the impact before applying a compatible version to the derivative', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  const owner = '**/api/v1/owner/game-systems/' + system;
  const impact: SystemTemplateUpdateImpact = { from_version: 1, to_version: 2,
    changes: ['sheet','progression'], existing_characters: 2, reasons: [], compatible: true };
  const requests: string[] = [];
  let current = 1;
  await page.route(owner + '/template', route => route.fulfill({ json: { status: 'ok', template: null, bundle } }));
  await page.route(owner + '/template-origin', route => route.fulfill({ json: { status: 'ok',
    origin: { title: 'Batedores', current_version: current, latest_version: 2 },
  } }));
  await page.route(owner + '/template-origin/updates', route => {
    const input = route.request().postDataJSON();
    expect(input).toEqual({ action: expect.stringMatching(/^(preview|apply)$/), expected_version: 1, version: 2 });
    requests.push(input.action);
    if (input.action === 'apply') current = 2;
    return route.fulfill({ json: { status: 'ok', impact } });
  });

  await logIn(page);
  await page.goto('/dashboard/systems/' + system + '/manage#settings');
  await page.getByRole('button', { name: 'Gerenciar template', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Templates e exportação' });
  await editor.getByRole('button', { name: 'Atualizações do template de origem', exact: true }).click();
  const apply = editor.getByRole('button', { name: 'Aplicar versão compatível', exact: true });
  await expect(apply).toBeHidden();
  await editor.getByRole('button', { name: 'Analisar impacto', exact: true }).click();
  await expect(editor.getByText('Personagens existentes na campanha · 2')).toBeVisible();
  expect(requests).toEqual(['preview']);
  await apply.click();
  await expect(editor.getByText('Versão 2 aplicada.')).toBeVisible();
  await expect(editor.getByText('A cópia já usa a última versão disponível.')).toBeVisible();
  expect(requests).toEqual(['preview','apply']);
});
