import { expect, test } from '@playwright/test';
import type { EntityTemplate, EntityTemplateInput } from '@rpg/contracts/http/entity-library';

const system = 'd2000000-0000-4000-8000-000000000001';
const templateId = 'd5000000-0000-4000-8000-000000000001';
const publication = 'd5000000-0000-4000-8000-000000000002';
const locality = 'd5000000-0000-4000-8000-000000000003';

test('edits a system entity and presents its public description in the lobby', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  let template: EntityTemplate | undefined;
  let ownerView = true;
  await page.route(new RegExp(`/game-systems/${system}/entity-library(?:/[^/?]+)?$`), async route => {
    const method = route.request().method();
    if (method !== 'GET') {
      const input = route.request().postDataJSON() as EntityTemplateInput & { expected_revision?: number };
      const { expected_revision: revision, ...changes } = input;
      if (method === 'PUT') expect(revision).toBe(template!.revision);
      template = { ...changes, id: templateId, revision: (revision ?? 0) + 1, sheet_publication_id: publication };
      return route.fulfill({ status: method === 'POST' ? 201 : 200, json: template });
    }
    if (ownerView) return route.fulfill({
      json: { can_manage: true, entries: template ? [template] : [], localities: [{ id: locality, name: 'Biblioteca' }] },
    });
    const { id, kind, name, description, locality_id, image_url } = template!;
    return route.fulfill({ json: { can_manage: false, entries: [{ id, kind, name, description, locality_id, image_url }] } });
  });
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto(`/dashboard/systems/${system}/manage#game`);
  await page.getByRole('button', { name: 'NPCs e criaturas' }).click();
  await page.getByRole('button', { name: 'Novo modelo' }).click();
  const form = page.getByRole('group', { name: 'Criar modelo' });
  await form.getByRole('combobox', { name: 'Tipo', exact: true }).selectOption('creature');
  await form.getByLabel('Nome', { exact: true }).fill('Guardiã das estantes');
  await form.getByLabel('Descrição pública').fill('Conhece todos os livros da biblioteca.');
  await form.getByLabel('Notas do mestre').fill('Guarda a chave do arquivo.');
  await form.getByRole('combobox', { name: 'Localidade', exact: true }).selectOption(locality);
  await form.getByRole('combobox', { name: 'Visibilidade', exact: true }).selectOption('members');
  await form.getByLabel('Configuração da ficha (JSON)').fill('{"rewards":{"xp":10}}');
  await form.getByRole('button', { name: 'Salvar modelo' }).click();
  await page.getByRole('button', { name: 'Editar Guardiã das estantes' }).click();
  const edit = page.getByRole('group', { name: 'Editar modelo' });
  await expect(edit.getByLabel('Notas do mestre')).toHaveValue('Guarda a chave do arquivo.');
  await edit.getByLabel('Descrição pública').fill('Pode indicar o livro certo.');
  await edit.getByRole('button', { name: 'Salvar modelo' }).click();
  await expect(page.getByText('Pode indicar o livro certo.')).toBeVisible();
  expect(template).toMatchObject({ kind: 'creature', profile: { rewards: { xp: 10 } }, revision: 2 });

  ownerView = false;
  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Leitora');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Leitora' }).click();
  await page.getByText('NPCs e criaturas', { exact: true }).click();
  await expect(page.getByText('Pode indicar o livro certo.')).toBeVisible();
  await expect(page.getByText('Guarda a chave do arquivo.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Novo modelo' })).toHaveCount(0);
});
