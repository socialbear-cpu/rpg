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
  const item = {id:'d5000000-0000-4000-8000-000000000005', name:'Chave de bronze'};
  await page.route(`**/game-systems/${system}/store/catalog**`, route => route.fulfill({
    json: route.request().url().endsWith(item.id) ? item : {items:[item], total:1, page:1, page_size:20, taxonomy:[]},
  }));
  await page.route(`**/game-systems/${system}/character-sheet`, route => route.fulfill({ json: {
    game_system_id: system, publication_id: publication, definition: {
      version: 1, steps: [{key:'main', components:[
        {key:'strength', label:'Força', type:'number'},
        {key:'origin', label:'Origem', type:'single_select', options:[{label:'Bosque', value:'forest'}]},
      ]}],
      resources: [{key:'energy', label:'Energia', minimum:0, maximum:10, initial:5}],
      abilities: [{key:'run',label:'Correr'}], effects: [{key:'fog',label:'Névoa'}],
    },
  } }));
  await page.getByRole('button', { name: 'Mundo', exact: true }).click();
  await page.getByRole('button', { name: 'Novo modelo' }).click();
  const form = page.getByRole('group', { name: 'Criar modelo' });
  await expect(form.getByRole('radio', {name:'NPC'})).toBeChecked();
  await form.getByRole('radio', {name:'Criatura'}).check();
  await form.getByLabel('Nome', { exact: true }).fill('Guardiã das estantes');
  await form.getByLabel('Descrição pública').fill('Conhece todos os livros da biblioteca.');
  await form.getByLabel('Notas do mestre').fill('Guarda a chave do arquivo.');
  await form.getByRole('combobox', { name: 'Chat', exact: true }).selectOption(locality);
  await expect(form.getByRole('radio', {name:'Somente mestre'})).toBeChecked();
  await form.getByRole('radio', {name:'Membros do sistema'}).check();
  await expect(form.getByLabel(/JSON/)).toHaveCount(0);
  await form.getByLabel('Experiência (XP)').fill('10');
  await form.getByLabel('Moedas', {exact:true}).fill('0');
  await form.getByLabel('Força', { exact:true }).fill('8');
  await form.getByRole('combobox', {name:'Origem', exact:true}).selectOption('forest');
  await form.getByLabel('Energia', { exact:true }).fill('4');
  await form.getByLabel('Correr', { exact:true }).check();
  await form.getByLabel('Névoa', { exact:true }).check();
  await form.getByRole('button', {name:'Adicionar ao inventário'}).click();
  await page.getByRole('button', {name:item.name}).click();
  await form.getByLabel('Quantidade de Chave de bronze').fill('2');
  await form.getByRole('button', { name: 'Salvar modelo' }).click();
  await page.getByRole('button', { name: 'Editar Guardiã das estantes' }).click();
  const edit = page.getByRole('group', { name: 'Editar modelo' });
  await expect(edit.getByLabel('Notas do mestre')).toHaveValue('Guarda a chave do arquivo.');
  await expect(edit.getByLabel('Experiência (XP)')).toHaveValue('10');
  await expect(edit.getByLabel('Moedas', {exact:true})).toHaveValue('0');
  await expect(edit.getByLabel('Correr')).toBeChecked();
  await expect(edit.getByLabel('Quantidade de Chave de bronze')).toHaveValue('2');
  await page.setViewportSize({width:360,height:800});
  await expect(page.getByRole('button',{name:'Abrir mensagens'})).toHaveCSS('position','absolute');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.screenshot({path:'.test-tools/nav-entity-360.png',fullPage:true});
  await page.setViewportSize({width:1280,height:800});
  await edit.getByLabel('Descrição pública').fill('Pode indicar o livro certo.');
  await edit.getByRole('button', { name: 'Salvar modelo' }).click();
  await expect(page.getByText('Pode indicar o livro certo.')).toBeVisible();
  expect(template).toMatchObject({ kind: 'creature', profile: {
    attributes: {strength:8,origin:'forest'}, resources:{energy:4}, abilities:['run'], effects:['fog'],
    inventory:[{item_id:item.id,quantity:2}], rewards: { xp: 10, currency:0 } }, revision: 2 });
  await page.unroute(`**/game-systems/${system}/character-sheet`);

  ownerView = false;
  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Leitora');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Leitora' }).click();
  await page.getByRole('button', { name: 'Explorar', exact: true }).click();
  await page.getByRole('button', { name: 'Mundo', exact: true }).click();
  await page.getByText('NPCs e criaturas', { exact: true }).click();
  await expect(page.getByText('Pode indicar o livro certo.')).toBeVisible();
  await expect(page.getByText('Guarda a chave do arquivo.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Novo modelo' })).toHaveCount(0);
});
