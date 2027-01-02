import {test,expect,type Page,type Locator} from '@playwright/test';
import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
const system='d2000000-0000-4000-8000-000000000001',path=`/dashboard/systems/${system}/manage`;
async function login(page:Page){await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill('qa@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('Synthetic-test-2026!');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page).toHaveURL(/dashboard/);}
function sheetTopic(editor: Locator, name: string) {
  return editor.getByRole('navigation', { name: 'Tópicos da ficha' }).getByRole('button', { name, exact: true });
}
test.beforeEach(async({request})=>{expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);});

for (const width of [360, 1440]) {
  test('FICHA-UX-15 linked compositions in preview and character creation ' + width, async ({ page, request }) => {
    const layout = { x: 10, y: 10, width: 55, height: 35, rotation: 0 };
    const base = { required: false, width: 'full', show_on_card: false } as const;
    const definition: CharacterSheetDefinition = { version: 1, steps: [{ key: 'identity', label: 'Identidade', position: 0, components: [
      { ...base, key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', position: 0, options: [
        { label: 'Cidade', value: 'city', composition_key: 'map' },
        { label: 'Campo', value: 'country', composition_key: 'field' },
      ] },
      { ...base, key: 'map', label: 'Mapa', type: 'visual_composition', composition_key: 'map', position: 1 },
      { ...base, key: 'settlement', label: 'Assentamento', type: 'single_select', presentation: 'canvas', composition_key: 'map', position: 2,
        options: [{ ...layout, label: 'Vila', value: 'village' }] },
      { ...base, key: 'field', label: 'Campo', type: 'visual_composition', composition_key: 'field', position: 3 },
      { ...base, key: 'farm', label: 'Fazenda', type: 'single_select', presentation: 'canvas', composition_key: 'field', position: 4,
        options: [{ ...layout, label: 'Pomar', value: 'orchard' }] },
      { ...base, key: 'method', label: 'Método', type: 'single_select', presentation: 'cards', position: 5,
        options: [{ label: 'Sutil', value: 'quiet' }, { label: 'Direto', value: 'direct' }] },
    ] }] };
    const sheet = 'http://127.0.0.1:41901/__qa/sheet';
    async function rpc(p_action: string, p_payload = {}) {
      const response = await request.post(sheet, { data: { p_action, p_payload } });
      const result = await response.json();
      expect(result.status).toBe('ok');
      return result.data;
    }
    const saved = await rpc('save_draft', { definition, expected_revision: 1 });
    await page.setViewportSize({ width, height: 900 });
    await login(page);
    await page.goto(path + '#sheet');
    await page.getByRole('button', { name: 'Prévia e teste' }).click();
    const preview = page.getByRole('dialog', { name: 'Prévia e teste da ficha' });
    await expect(preview.locator('.character-sheet-option-cards')).toHaveCSS('display', 'grid');
    await expect(preview.locator('.character-sheet-option-cards button').first()).toHaveCSS('display', 'grid');

    async function switchOrigin(scope: Locator | Page) {
      const origin = scope.getByRole('combobox', { name: 'Origem', exact: true });
      const city = scope.getByRole('radio', { name: 'Assentamento: Vila' });
      const farm = scope.getByRole('radio', { name: 'Fazenda: Pomar' });
      const stages = scope.locator('.character-sheet-visual-stage');
      await expect(origin).toBeVisible();
      await expect(stages).toHaveCount(0);
      await origin.selectOption('city');
      await expect(stages).toHaveCount(1);
      await expect(scope.locator('.character-sheet-canvas-choice-group')).toHaveCSS('position', 'absolute');
      await expect(city).toHaveCSS('position', 'absolute');
      await expect(farm).toHaveCount(0);
      await city.press('Space');
      await expect(city).toBeChecked();
      await origin.selectOption('country');
      await expect(stages).toHaveCount(1);
      await expect(city).toHaveCount(0);
      await farm.click();
      await expect(farm).toBeChecked();
      await origin.selectOption('city');
      await expect(city).toHaveAttribute('aria-checked', 'false');
      await city.click();
      await origin.selectOption('country');
      await expect(farm).toHaveAttribute('aria-checked', 'false');
      await farm.click();
    }
    await switchOrigin(preview);
    await rpc('publish', { expected_revision: saved.revision });
    await page.goto('/systems/' + system + '/characters');
    await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
    await page.getByPlaceholder('Como seu personagem se chama?').fill('Lia Teste');
    await switchOrigin(page);
    const creation = page.waitForRequest(req => req.method() === 'POST' && req.url().endsWith('/game-systems/' + system + '/characters'));
    await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
    expect((await creation).postDataJSON().attributes).toEqual({ origin: 'country', farm: 'orchard' });
    await page.getByRole('button', { name: 'Entrar com Lia Teste' }).click();
    await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
    const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
    await expect(record).toContainText('Pomar');
    await expect(record).not.toContainText('Vila');

    async function publishAndReopen(next: CharacterSheetDefinition) {
      const current = await rpc('draft');
      const updated = await rpc('save_draft', { definition: next, expected_revision: current.revision });
      await rpc('publish', { expected_revision: updated.revision });
      await page.goto('/systems/' + system + '/characters');
      await page.getByRole('button', { name: 'Entrar com Lia Teste' }).click();
      await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
      await expect(record).toContainText('Pomar');
      await expect(record).not.toContainText('Vila');
      await page.goto('/systems/' + system + '/characters');
      await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
      await page.getByRole('combobox', { name: 'Origem', exact: true }).selectOption('country');
    }

    const revised = structuredClone(definition);
    const step = revised.steps[0]!;
    const origin = step.components[0]!;
    if (origin.type !== 'single_select') throw new Error('Expected the origin dropdown');
    const choices = origin.options;
    choices[0]!.composition_key = 'field';
    choices[1]!.composition_key = 'map';
    await publishAndReopen(revised);
    await expect(page.getByRole('radio', { name: 'Assentamento: Vila' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Fazenda: Pomar' })).toHaveCount(0);

    // The map and its unanswered control may be removed. Lia's farm stays in the definition.
    delete choices[1]!.composition_key;
    step.components.splice(1, 2);
    step.components.forEach((component, index) => { component.position = index; });
    await publishAndReopen(revised);
    await expect(page.locator('.character-sheet-visual-stage')).toHaveCount(0);
    await page.getByRole('combobox', { name: 'Origem', exact: true }).selectOption('city');
    await expect(page.getByRole('radio', { name: 'Fazenda: Pomar' })).toBeVisible();
  });
}

test('configures dice and a choice bonus before creating the system', async ({ page }) => {
  await login(page);
  await page.goto('/dashboard/systems/new');
  await page.getByLabel('Nome do sistema').fill('Reino de teste');
  await expect(page.getByText('Modalidades',{exact:true})).toHaveCount(0);
  await page.getByRole('button', { name: /Continuar para ficha/ }).click();
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Lista de opções', exact: true }).click();
  await editor.getByLabel('Nome do campo selecionado').fill('Origem');
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel('Nome do atributo').fill('Vigor');
  await editor.getByLabel('Rolar este atributo na criação').check();
  await editor.getByRole('button', { name: 'd12', exact: true }).click();
  await editor.getByLabel('Adicionar bônus por escolha').selectOption({ label: 'Origem · Opção 1' });
  await editor.getByRole('spinbutton', { name: 'Origem · Opção 1' }).fill('2');
  await page.setViewportSize({ width: 360, height: 800 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await editor.getByRole('group', { name: 'Rolagem na criação' }).screenshot({ path: '.test-tools/bonus-wizard.png' });
  await page.route('**/api/v1/game-systems', route => route.fulfill({ status: 400, json: { message: 'Fim da captura' } }));
  const request = page.waitForRequest(r => r.method() === 'POST' && r.url().endsWith('/api/v1/game-systems'));
  await page.getByRole('button', { name: 'Criar sistema', exact: true }).click();
  expect((await request).postDataJSON().definition.creation.rolls).toMatchObject([{ faces: 12, bonuses: [{ amount: 2 }] }]);
});

test('ORG-09 reuses a sheet step and opens the copy on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const steps = editor.getByRole('group', { name: 'Etapas da ficha', exact: true });
  const reuse = steps.getByRole('combobox', { name: 'Reutilizar etapa do sistema' });
  const original = 'A'.repeat(72);
  await editor.getByLabel('Nome da etapa', { exact: true }).fill(original);
  await reuse.selectOption({label: original});
  const active = steps.locator('[aria-pressed=true]');
  await expect(active).toHaveText(original + ' (cópia)');
  await expect(editor.getByLabel('Nome da etapa', { exact: true })).toHaveValue(original + ' (cópia)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await editor.getByRole('button', { name: 'Antecipar etapa' }).click();
  await expect(steps.getByRole('button').first()).toHaveText(original + ' (cópia)');
  await editor.getByText('Remover etapa', {exact: true}).click();
  await editor.getByRole('button', {name: 'Confirmar remoção da etapa'}).click();
  await expect(active).toHaveText(original);
  const undo = editor.getByRole('button', { name: 'Desfazer', exact: true });
  await undo.click();
  await expect(active).toHaveText(original + ' (cópia)');
  await editor.getByRole('button', { name: 'Refazer', exact: true }).click();
  await expect(active).toHaveText(original);
  await undo.click();
  await undo.click();
  await expect(steps.getByRole('button').first()).toHaveText(original);
  await undo.click();
  await expect(active).toHaveText(original);
  await expect(reuse.getByRole('option', { name: original + ' (cópia)' })).toHaveCount(0);
});

test('ORG-09 guards a default before changing type and moving a field', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Adicionar etapa', exact: true }).click();
  await editor.getByRole('button', { name: 'Texto curto', exact: true }).click();
  const initial = editor.getByLabel('Valor inicial', { exact: true });
  const type = editor.locator('.sheet-field-type-control select').first();
  await initial.fill('Porto');
  await type.selectOption('number');
  await expect(type).toHaveValue('short_text');
  await expect(initial).toHaveValue('Porto');
  await initial.clear();
  await type.selectOption('number');
  await expect(type).toHaveValue('number', { timeout: 2000 });
  await editor.getByLabel('Nome do atributo', { exact: true }).fill('Vigor');
  const move = editor.getByLabel('Mover campo para outra etapa');
  const original = await move.inputValue();
  await move.selectOption({index: 0});
  await expect(move).not.toHaveValue(original);
  await expect(editor.getByLabel('Nome do atributo', { exact: true })).toHaveValue('Vigor');
  await editor.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(move).toHaveValue(original);
});

test('renames an attribute and previews dice on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  const name = editor.getByLabel('Nome do atributo', { exact: true });
  await expect(name).toBeFocused();
  await page.keyboard.type('Vigor');
  await expect(name).toHaveValue('Vigor');
  const toggle = editor.getByLabel('Rolar este atributo na criação');
  await toggle.check();
  const dice = editor.getByRole('group', { name: 'Rolagem na criação', exact: true });
  await expect(dice.locator('svg use')).toHaveCount(7);
  await dice.getByRole('button', { name: 'd12', exact: true }).click();
  await dice.getByLabel('Quantidade de dados', { exact: true }).fill('3');
  await dice.getByRole('button', { name: 'Maiores', exact: true }).click();
  await dice.getByLabel('Quantidade de dados mantidos').fill('2');
  await dice.getByLabel('Modificador fixo').fill('-1');
  await name.fill('Resistência');
  await expect(dice).toContainText('3d12 − 1');
  await expect(dice).toContainText('1 a 23');
  await expect(editor.getByLabel('Valor inicial', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await dice.screenshot({ path: '.test-tools/dice-mobile.png' });
  await toggle.uncheck();
  await expect(editor.getByLabel('Valor inicial', { exact: true })).toBeVisible();
});

test('fits twenty percentile dice on mobile with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel('Nome do atributo').fill('Sorte');
  await editor.getByLabel('Rolar este atributo na criação').check();
  await editor.getByRole('button', { name: 'd100', exact: true }).click();
  await editor.getByLabel('Quantidade de dados', { exact: true }).fill('20');
  await editor.getByRole('button', { name: 'Prévia e teste', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Prévia e teste da ficha' });
  await preview.getByLabel('Como seu personagem se chama?').fill('Aventureira');
  const next = preview.getByRole('button', { name: 'Próxima etapa', exact: true });
  await next.click();
  await next.click();
  await preview.getByRole('button', { name: 'Rolar dados' }).click();
  const dice = preview.getByRole('list', { name: 'Dados rolados' });
  await expect(dice.locator('canvas')).toHaveCount(20);
  expect(await dice.evaluate(list => list.scrollWidth <= list.clientWidth)).toBe(true);
  await dice.screenshot({ path: '.test-tools/tray-percentile.png' });
});

test('publishes character actions and preserves their configured roll and cost across retries', async ({ page }) => {
  test.setTimeout(45_000);
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Força');
  await editor.getByLabel('Valor inicial', { exact: true }).fill('-3.75');
  const strengthKey = await editor.locator('.sheet-properties p').filter({ hasText: 'Chave do campo' }).locator('code').evaluate(node => node.textContent!);
  await sheetTopic(editor, 'Recursos da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar recurso' }).click();
  await editor.getByLabel('Nome do recurso').fill('Energia');
  const energy = editor.getByRole('group', { name: 'Energia', exact: true });
  await energy.getByLabel('Valor inicial', { exact: true }).fill('5');
  await editor.getByText('Uso e recuperação', { exact: true }).click();
  await energy.getByLabel('Custo por uso').fill('3');
  await sheetTopic(editor, 'Efeitos e condições da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  await editor.getByLabel('Nome da condição').fill('Concentrada');
  const concentration = await editor.getByRole('group', { name: 'Concentrada', exact: true }).locator('code').innerText();
  const concentrationKey = /condition_active\(([^)]+)\)/.exec(concentration)![1]!;
  await sheetTopic(editor, 'Ações da ficha').click();
  const addAction = editor.getByRole('button', { name: 'Adicionar ação', exact: true });
  await addAction.click();
  const draftAction = editor.getByRole('group', { name: 'Nova ação', exact: true });
  await draftAction.getByLabel('Nome da ação').fill('Investida');
  const dash = editor.getByRole('group', { name: 'Investida', exact: true });
  await dash.getByLabel('Descrição da ação').fill('Avance pela passagem.');
  await dash.getByRole('spinbutton', { name: 'Usos por descanso' }).fill('1');
  await dash.getByRole('combobox', { name: 'Recurso consumido' }).selectOption({ label: 'Energia (3)' });
  await dash.getByRole('checkbox', { name: 'Rolar dados ao executar' }).check();
  await dash.getByRole('button', { name: 'd6', exact: true }).click();
  await dash.getByRole('spinbutton', { name: 'Quantidade de dados', exact: true }).fill('3');
  await dash.getByRole('spinbutton', { name: 'Modificador fixo' }).fill('-3');
  await dash.getByRole('combobox', { name: 'Atributo da rolagem' }).selectOption({ label: 'Força' });
  await dash.getByRole('button', { name: 'Menores', exact: true }).click();
  const keptCount = dash.getByRole('spinbutton', { name: 'Quantidade de dados mantidos' });
  await keptCount.fill('4');
  await expect(dash.getByRole('alert')).toContainText('Mantenha no máximo a quantidade de dados rolados.');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await expect(page.getByText('Confira campos, valores iniciais, referências e fórmulas antes de salvar.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirmar publicação', exact: true })).toHaveCount(0);
  await keptCount.fill('2');
  await expect(dash.getByText('3d6 − 3 + Força', { exact: true })).toBeVisible();
  await dash.getByRole('combobox', { name: 'Repetição de dados' }).selectOption('at_or_above');
  await dash.getByRole('spinbutton', { name: 'Limite para repetir' }).fill('5');
  await dash.getByRole('spinbutton', { name: 'Sucesso crítico a partir de' }).fill('2');
  await dash.getByRole('spinbutton', { name: 'Falha crítica até' }).fill('1');
  await dash.getByRole('spinbutton', { name: 'Dificuldade da ação' }).fill('-3');
  await dash.getByRole('combobox', { name: 'Condição em caso de sucesso' }).selectOption({ label: 'Concentrada' });
  await addAction.click();
  await draftAction.getByLabel('Nome da ação').fill('Observar');
  await sheetTopic(editor, 'Efeitos e condições da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  await editor.getByRole('group', { name: 'Nova condição', exact: true }).getByLabel('Nome da condição').fill('Vigilante');
  const watch = editor.getByRole('group', { name: 'Vigilante', exact: true });
  await watch.getByLabel('Ativação da condição').selectOption('action_used');
  await watch.getByLabel('Ação observada').selectOption({ label: 'Observar' });
  await sheetTopic(editor, 'Ações da ficha').click();
  await addAction.click();
  await draftAction.getByLabel('Nome da ação').fill('Mirar');
  await editor.getByRole('group', { name: 'Mirar', exact: true })
    .getByRole('checkbox', { name: 'Exigir outro personagem da mesa como alvo' }).check();
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Heroína de ações');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Heroína de ações' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const resources = record.getByRole('region', { name: 'Recursos do personagem' });
  const actions = record.getByRole('region', { name: 'Ações do personagem' });
  const conditions = record.getByRole('region', { name: 'Condições do personagem' });
  await expect(actions.getByText('Avance pela passagem.')).toBeVisible();
  await expect(record.getByRole('button', { name: 'Ir para campos da ficha' })).toBeHidden();
  expect((await record.boundingBox())?.width).toBeGreaterThan(900);
  await page.screenshot({ path: '.test-tools/ficha-personagem-1280.png' });
  await page.setViewportSize({ width: 360, height: 850 });
  expect((await record.getByRole('heading', { name: 'Heroína de ações' }).boundingBox())?.height).toBeLessThan(90);
  await page.screenshot({ path: '.test-tools/ficha-personagem-360.png' });
  const compact = record.getByRole('button', { name: 'Ficha compacta' });
  await compact.click();
  await expect(record.getByRole('group', { name: 'Atributos em jogo' })).toContainText('Força');
  await expect(record.getByRole('region', { name: 'Campos do personagem' })).toBeHidden();
  const rollsByAttribute = actions.getByRole('group', { name: 'Filtrar rolagens por atributo' });
  await rollsByAttribute.getByRole('button', { name: 'Força' }).click();
  await expect(actions.getByRole('button', { name: 'Executar Investida' })).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Executar Observar' })).toBeHidden();
  await rollsByAttribute.getByRole('button', { name: 'Todas as ações' }).click();
  await compact.click();
  await record.getByRole('button', { name: 'Ir para campos da ficha' }).click();
  await expect(record.getByRole('region', { name: 'Campos do personagem' })).toBeFocused();
  expect(await record.evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth + 1)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(actions.getByText('Nenhum outro personagem disponível na mesa.')).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Executar Mirar' })).toBeDisabled();
  await expect(actions.getByText('1 / 1 usos por descanso', { exact: true })).toBeVisible();
  await actions.getByText('Histórico de ações', { exact: true }).click();
  const history = actions.getByRole('region', { name: 'Histórico de ações' });
  await expect(history.getByText('Nenhuma ação registrada.', { exact: true })).toBeVisible();
  const concentrationState = conditions.getByRole('article').filter({ hasText: 'Concentrada' });
  const watchState = conditions.getByRole('article').filter({ hasText: 'Vigilante' });
  await expect(concentrationState.getByText('Inativa', { exact: true })).toBeVisible();
  await expect(watchState.getByText('Inativa', { exact: true })).toBeVisible();
  await actions.getByRole('button', { name: 'Executar Observar' }).click();
  await expect(actions.getByText('Observar executada.')).toBeVisible();
  await expect(watchState.getByText('Ativa', { exact: true })).toBeVisible();
  await expect(concentrationState.getByText('Inativa', { exact: true })).toBeVisible();
  await expect(history.getByRole('listitem')).toHaveCount(1);
  await expect(resources.getByText('5 / 10', { exact: true })).toBeVisible();

  const commands: Array<{ request_id: string }> = [];
  const rolls: unknown[] = [];
  await page.route('**/api/v1/game-systems/*/characters/*/actions/*', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    commands.push(route.request().postDataJSON());
    const response = await route.fetch();
    if (response.ok()) rolls.push((await response.json()).roll);
    if (commands.length === 1) {
      expect(response.ok()).toBe(true);
      await route.abort();
    } else {
      await route.fulfill({ response });
    }
  });
  const execute = actions.getByRole('button', { name: 'Executar Investida' });
  await expect(execute.locator('svg use')).toHaveAttribute('href', '/images/ui-icons.svg#d6');
  async function executeWithMotion(preference: 'reduce' | 'no-preference') {
    await page.emulateMedia({ reducedMotion: preference });
    await execute.evaluate(button => {
      document.addEventListener('click', () => {
        button.dataset.rolling = String(button.querySelector('svg')!.getAnimations().length > 0);
      }, { once: true });
    });
    await execute.click();
    await expect(execute).toHaveAttribute('data-rolling', String(preference === 'no-preference'));
  }
  await executeWithMotion('no-preference');
  await expect(actions.getByRole('alert')).toBeVisible();
  await execute.locator('svg').evaluate(async svg => Promise.all(svg.getAnimations().map(animation => animation.finished.then(() => true))));
  await executeWithMotion('reduce');
  await expect(actions.getByRole('list', { name: 'Dados rolados' }).getByRole('listitem')).toHaveText(['1', '2', '4descartado']);
  await expect(actions.getByText('Investida executada. Consumo de 3 de Energia.')).toBeVisible();
  const displayedRoll = 'Rolagem 3d6 − 3 · Dados 6 → 1, 5 → 2, 4 · Mantidos 1, 2 · Força -3 · Total -3 · Sucesso (dificuldade -3) · Sucesso crítico e falha crítica';
  await expect(actions.getByRole('status').filter({ hasText: 'Investida executada.' })
    .getByText(displayedRoll, { exact: true })).toBeVisible();
  expect(commands).toHaveLength(2);
  expect(commands[1]).toEqual(commands[0]);
  expect(rolls).toEqual(Array(2).fill({
    faces: 6, quantity: 3, modifier: -3, attribute_key: strengthKey, attribute_modifier: -3,
    keep: { mode: 'lowest', count: 2 }, reroll: { direction: 'at_or_above', threshold: 5 },
    critical: { success_at_or_above: 2, failure_at_or_below: 1 }, critical_result: 'both',
    difficulty: -3, outcome: 'success',
    outcome_effects: { success: concentrationKey }, applied_effect_key: concentrationKey,
    rolls: [6, 5, 4], replacements: [1, 2, null], kept: [1, 2], total: -3,
  }));
  await expect(resources.getByText('2 / 10', { exact: true })).toBeVisible();
  await expect(history.getByRole('listitem')).toHaveCount(2);
  await expect(history.getByText(displayedRoll, { exact: true })).toBeVisible();
  await expect(concentrationState.getByText('Ativa', { exact: true })).toBeVisible();
  await expect(history.getByText('Condição aplicada Concentrada', { exact: true })).toBeVisible();
  await expect(actions.getByText('0 / 1 usos por descanso', { exact: true })).toBeVisible();
  await execute.click();
  await expect(actions.getByRole('alert')).toContainText('Os usos desta ação se esgotaram');
  await record.getByRole('button', { name: 'Descansar', exact: true }).click();
  await expect(record.getByRole('status').filter({ hasText: 'Usos de 1 ação restaurados.' })).toBeVisible();
  await expect(actions.getByText('1 / 1 usos por descanso', { exact: true })).toBeVisible();
  await execute.click();
  await expect(actions.getByRole('alert')).toContainText('Saldo insuficiente');
  await expect(actions.getByText('1 / 1 usos por descanso', { exact: true })).toBeVisible();
  await expect(resources.getByText('2 / 10', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await actions.getByText('Histórico de ações', { exact: true }).click();
  await expect(history.getByRole('listitem')).toHaveCount(2);
  await expect(history.getByText(displayedRoll, { exact: true })).toBeVisible();
  await expect(history.getByText('Condição aplicada Concentrada', { exact: true })).toBeVisible();
  await expect(history.getByRole('button', { name: 'Compartilhar na mesa' })).toHaveCount(0);

  const table = new URL(page.url());
  table.searchParams.set('mode', 'voice');
  table.searchParams.set('tableId', 'd3000000-0000-4000-8000-000000000003');
  await page.goto(table.href);
  const conversation = page.getByRole('region', { name: 'Conversa da mesa' });
  await expect(conversation.getByText('Nenhuma mensagem ainda.')).toBeVisible();
  for (let index = 0; index < 2; index++) {
    await page.getByRole('button', { name: 'Abrir ficha', exact: true }).click();
    await actions.getByText('Histórico de ações', { exact: true }).click();
    await history.getByRole('button', { name: 'Compartilhar na mesa' }).click();
    await expect(history.getByRole('status').filter({ hasText: 'Rolagem compartilhada na mesa.' })).toBeVisible();
    await expect(record.getByText('2 / 10', { exact: true })).toBeVisible();
    await record.getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(conversation.getByText('🎲 Investida · 3d6 · Total -3 · Sucesso (dificuldade -3)', { exact: true })).toHaveCount(1, { timeout: 10_000 });
  }
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).click();
  const select = actions.getByRole('combobox', { name: 'Alvo de Mirar' });
  const aim = actions.getByRole('button', { name: 'Executar Mirar' });
  await expect(aim).toBeDisabled();
  await expect(select.getByRole('option', { name: 'Heroína de ações' })).toHaveCount(0);
  await select.selectOption({ label: 'Aliada da mesa' });
  await page.route(/\/actions\/(?!uses$)[a-z][a-z0-9_]*$/, async (route) => {
    const input = route.request().postDataJSON();
    await route.fulfill({ response: await route.fetch({
      postData: { ...input, target: { ...input.target, table_id: system } },
    }) });
  }, { times: 1 });
  await aim.click();
  await expect(actions.getByRole('alert')).toContainText('O alvo precisa estar disponível');
  await aim.click();
  await expect(actions.getByRole('status').filter({ hasText: 'Mirar executada.' })).toContainText('Alvo Aliada da mesa');
  await actions.getByText('Histórico de ações', { exact: true }).click();
  await expect(history.getByRole('listitem').filter({ hasText: 'Mirar' })).toContainText('Alvo Aliada da mesa');
});

test('publishes custom rule events and registers them once across a lost response', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await sheetTopic(editor, 'Efeitos e condições da ficha').click();
  const events = editor.getByRole('group', { name: 'Eventos personalizados' });
  const addEvent = events.getByRole('button', { name: 'Adicionar evento personalizado' });
  await addEvent.click();
  await events.getByLabel('Nome do evento').first().fill('Início da cena');
  await addEvent.click();
  await events.getByLabel('Nome do evento').last().fill('Fim da cena');
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  await editor.getByLabel('Nome da condição').fill('Pronta para a cena');
  await editor.getByLabel('Ativação da condição').selectOption('custom_event');
  await editor.getByLabel('Evento de ativação').selectOption({ label: 'Início da cena' });
  await editor.getByLabel('Duração da condição').selectOption('event');
  await editor.getByLabel('Evento de encerramento').selectOption({ label: 'Fim da cena' });
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Heroína da cena');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Heroína da cena' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const conditions = page.getByRole('region', { name: 'Condições do personagem' });
  const event = conditions.getByLabel('Evento personalizado');
  const register = conditions.getByRole('button', { name: 'Registrar evento' });
  const requests: Array<{ event_key: string; request_id: string }> = [];
  await page.route('**/characters/*/rule-events', async (route) => {
    requests.push(route.request().postDataJSON());
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    if (requests.length === 1) await route.abort();
    else await route.fulfill({ response });
  });
  await event.selectOption({ label: 'Início da cena' });
  await register.click();
  await expect(conditions.getByRole('alert')).toContainText('Não foi possível');
  await register.click();
  await expect(conditions.getByText('Ativa', { exact: true })).toBeVisible();
  expect(requests[1]).toEqual(requests[0]);
  await event.selectOption({ label: 'Fim da cena' });
  await register.click();
  await expect(conditions.getByText('Inativa', { exact: true })).toBeVisible();
  expect(requests[2]?.request_id).not.toBe(requests[0]?.request_id);
});

test('ORG-09 protects private inputs, calculated fields and resource dependencies', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const number = editor.getByRole('button', { name: 'Atributo numérico', exact: true });
  const name = editor.getByLabel('Nome do atributo', { exact: true });
  const write = editor.getByLabel('Quem pode alterar o campo');
  await number.click();
  await name.fill('Segredo');
  await editor.getByText('Permissões de Segredo', { exact: true }).click();
  await editor.getByLabel('Quem pode ver o campo').selectOption('master');
  expect.soft(await write.locator('option:not(:disabled)').evaluateAll(items => items.map(el => el.getAttribute('value'))))
    .toEqual(['master', 'read_only']);
  await number.click();
  await name.fill('Reserva');
  await editor.getByText('Permissões de Reserva', { exact: true }).click();
  await write.selectOption('player');
  const operands = editor.getByRole('combobox', { name: 'Usar na fórmula' });
  await expect.soft(operands.locator('option').filter({ hasText: 'Segredo' })).toHaveCount(0, { timeout: 1000 });
  await editor.getByRole('button', { name: 'Inserir na fórmula' }).click();
  await expect.soft(write).toHaveValue('read_only', { timeout: 1000 });
  await sheetTopic(editor, 'Recursos da ficha').click();
  const add = editor.getByRole('button', { name: 'Adicionar recurso' });
  await add.click();
  await editor.getByLabel('Nome do recurso').fill('Mana');
  await add.click();
  await editor.getByLabel('Nome do recurso').last().fill('Fôlego');
  const mana = editor.getByRole('group', { name: 'Mana', exact: true });
  const stamina = editor.getByRole('group', { name: 'Fôlego', exact: true });
  await stamina.locator('summary').filter({ hasText: 'Fórmula do máximo' }).click();
  const maximum = stamina.getByRole('combobox', { name: 'Usar na fórmula' });
  await expect.soft(maximum.locator('option').filter({ hasText: 'Segredo' })).toHaveCount(0, { timeout: 1000 });
  await maximum.selectOption({ label: 'Máximo de Mana' });
  await expect(stamina.getByText('Ao inserir → Máximo de Mana')).toBeVisible();
  await stamina.getByRole('button', { name: 'Inserir na fórmula' }).click();
  await stamina.getByRole('button', { name: 'Somar', exact: true }).click();
  await maximum.selectOption({ label: 'Valor fixo' });
  await expect(stamina.getByText('Ao inserir → Máximo de Mana + 1')).toBeVisible();
  expect(await stamina.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  const remove = mana.getByRole('button', { name: 'Remover recurso' });
  await expect.soft(remove).toBeDisabled({ timeout: 1000 });
  await stamina.getByRole('button', { name: 'Limpar fórmula' }).click();
  await expect(remove).toBeEnabled();
  await remove.click();
  await expect(mana).toHaveCount(0);
  await editor.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(mana).toBeVisible();
});

test('publishes field permissions and edits only the allowed field during play', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Vigor de jogo');
  await editor.getByLabel('Valor inicial', { exact: true }).fill('3');
  await editor.getByText('Permissões de Vigor de jogo', { exact: true }).click();
  await editor.getByLabel('Quem pode alterar o campo').selectOption('player');
  await editor.getByRole('button', { name: 'Texto curto', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Anotação privada');
  await editor.getByText('Permissões de Anotação privada', { exact: true }).click();
  await editor.getByLabel('Quem pode ver o campo').selectOption('master');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Heroína de permissões');
  await expect(page.getByLabel('Anotação privada', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Heroína de permissões' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const field = record.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Vigor de jogo', exact: true }) });
  await field.getByRole('button', { name: 'Editar Vigor de jogo' }).click();
  await field.getByRole('spinbutton', { name: 'Vigor de jogo' }).fill('6.5');
  const changed = page.waitForResponse((response) => response.url().includes('/fields/') && response.request().method() === 'PATCH');
  await field.getByRole('button', { name: 'Salvar Vigor de jogo' }).click();
  expect((await changed).ok()).toBe(true);
  await expect(field.getByText('6.5', { exact: true }).first()).toBeVisible();
  await expect(record.getByRole('button', { name: 'Editar Anotação privada' })).toHaveCount(0);
});

test('applies a published maximum formula to the character resource', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Nível');
  const levelKey = await editor.locator('.sheet-properties p').filter({ hasText: 'Chave do campo' }).locator('code').evaluate(node => node.textContent!);
  await sheetTopic(editor, 'Recursos da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar recurso' }).click();
  await editor.getByLabel('Nome do recurso').fill('Fôlego');
  await editor.getByRole('group', { name: 'Fôlego', exact: true }).getByLabel('Valor inicial', { exact: true }).fill('2');
  await editor.getByText('Uso e recuperação', { exact: true }).click();
  await editor.getByRole('combobox', { name: 'Recuperação ao descansar', exact: true }).selectOption('full');
  const toggleFormula = editor.locator('summary').filter({ hasText: 'Fórmula do máximo' });
  await toggleFormula.click();
  await editor.getByText('Editar expressão avançada', { exact: true }).filter({ visible: true }).first().click();
  const formula = editor.getByLabel('Fórmula do máximo', { exact: true });
  await formula.fill(`${levelKey} +`);
  await toggleFormula.click();
  await expect(toggleFormula).toContainText('Corrija a fórmula');
  await toggleFormula.click();
  await sheetTopic(editor, 'Estrutura').click();
  await expect(page.getByRole('button', { name: 'Revisar e publicar' })).toBeDisabled();
  await sheetTopic(editor, 'Recursos da ficha').click();
  await expect(formula).toHaveValue(`${levelKey} +`);
  await formula.fill(`${levelKey} * 2 + 0.9`);
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Personagem com fórmula');
  await page.getByRole('spinbutton', { name: 'Nível', exact: true }).fill('3');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Personagem com fórmula' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const resources = page.getByRole('region', { name: 'Recursos do personagem' });
  await expect(resources.getByText('2 / 6', { exact: true })).toBeVisible();
  await page.getByRole('dialog', { name: 'Ficha do personagem' }).getByRole('button', { name: 'Descansar', exact: true }).click();
  await expect(resources.getByText('6 / 6', { exact: true })).toBeVisible();
  const value = resources.getByRole('spinbutton', { name: 'Valor de Fôlego' });
  await expect(value).toHaveAttribute('max', '6');
  await value.fill('7');
  await expect(resources.getByRole('button', { name: 'Salvar Fôlego' })).toBeDisabled();
});

test('publishes resource threshold conditions and activates them when spending and recovering', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await sheetTopic(editor, 'Recursos da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar recurso' }).click();
  await editor.getByLabel('Nome do recurso').fill('Energia');
  await editor.getByLabel('Mínimo').fill('2');
  await editor.getByLabel('Valor inicial').fill('5');
  await editor.getByText('Uso e recuperação', { exact: true }).click();
  await editor.getByLabel('Custo por uso').fill('3');
  await editor.getByRole('combobox', { name: 'Recuperação', exact: true }).selectOption('fixed');
  await editor.getByLabel('Quantidade recuperada').fill('5');
  await sheetTopic(editor, 'Efeitos e condições da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  await editor.getByRole('group', { name: 'Nova condição' }).getByLabel('Nome da condição').fill('Exaustão');
  const depleted = editor.getByRole('group', { name: 'Exaustão', exact: true });
  await depleted.getByRole('combobox', { name: 'Ativação da condição' }).selectOption('resource_threshold');
  await depleted.getByRole('combobox', { name: 'Recurso observado' }).selectOption({ label: 'Energia' });
  await depleted.getByRole('spinbutton', { name: 'Limite de saldo' }).fill('2');
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  await editor.getByRole('group', { name: 'Nova condição' }).getByLabel('Nome da condição').fill('Recobrado');
  const restored = editor.getByRole('group', { name: 'Recobrado', exact: true });
  await restored.getByRole('combobox', { name: 'Ativação da condição' }).selectOption('resource_threshold');
  await restored.getByRole('combobox', { name: 'Sentido do cruzamento' }).selectOption('at_or_above');
  await restored.getByRole('spinbutton', { name: 'Limite de saldo' }).fill('7');
  await sheetTopic(editor, 'Estrutura').click();
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Total de energia');
  const reference = editor.getByRole('combobox', { name: 'Usar na fórmula' });
  for (const [label, amount] of [['Valor atual de Energia', ''], ['Máximo de Energia', ''],
    ['Condição ativa · Exaustão', '2'], ['Condição ativa · Recobrado', '3']] as const) {
    await reference.selectOption({ label });
    if (amount) await editor.getByLabel('Valor se a opção for escolhida').filter({ visible: true }).fill(amount);
    await editor.getByRole('button', { name: 'Inserir na fórmula' }).click();
  }
  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  await page.getByText('Conferir cálculos', { exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Prévia e teste da ficha' })
    .getByRole('status', { name: 'Total de energia' })).toHaveText('15');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await expect(page.getByText('Total de energia', { exact: true })).toHaveCount(0);
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Heroína de teste');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Heroína de teste' }).click();
  await expect(page).toHaveURL(/\/home\//);
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();

  const dialog = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const resources = dialog.getByRole('region', { name: 'Recursos do personagem' });
  const conditions = dialog.getByRole('region', { name: 'Condições do personagem' });
  const total = dialog.locator('.character-record-field').filter({ has: page.getByRole('heading', { name: 'Total de energia', exact: true }) });
  await expect(resources.getByText('5 / 10', { exact: true })).toBeVisible();
  await expect(total.getByText('15', { exact: true })).toBeVisible();
  const spend = resources.getByRole('button', { name: 'Consumir 3 de Energia' });
  const recover = resources.getByRole('button', { name: 'Recuperar Energia' });
  await spend.click();
  await expect(resources.getByText('2 / 10', { exact: true })).toBeVisible();
  await expect(total.getByText('14', { exact: true })).toBeVisible();
  await expect(conditions.getByRole('button', { name: 'Remover Exaustão' })).toBeVisible();
  await expect(spend).toBeDisabled();
  await recover.click();
  await expect(resources.getByText('7 / 10', { exact: true })).toBeVisible();
  await expect(total.getByText('22', { exact: true })).toBeVisible();
  await expect(conditions.getByRole('button', { name: 'Remover Recobrado' })).toBeVisible();
  await recover.click();
  await expect(resources.getByText('10 / 10', { exact: true })).toBeVisible();
  await expect(recover).toBeDisabled();
  await resources.getByRole('spinbutton', { name: 'Valor de Energia' }).fill('7');
  await resources.getByRole('button', { name: 'Salvar Energia' }).click();
  await expect(resources.getByText('7 / 10', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await expect(resources.getByText('7 / 10', { exact: true })).toBeVisible();
  await expect(total.getByText('22', { exact: true })).toBeVisible();
});

test('builds and publishes a formula using an option reference from the editor', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const fieldName = editor.getByLabel(/^Nome do (campo selecionado|atributo)$/, { exact: true });
  await editor.getByRole('button', { name: 'Lista de opções', exact: true }).click();
  await fieldName.fill('Origem');
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await fieldName.fill('Bônus');
  await editor.getByLabel('Usar na fórmula').filter({ visible: true }).selectOption({ label: 'Origem · Opção 1' });
  await editor.getByRole('button', { name: 'Inserir na fórmula' }).click();

  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  const preview = page.getByRole('dialog', { name: 'Prévia e teste da ficha' });
  await page.getByText('Conferir cálculos', { exact: true }).click();
  const bonus = preview.getByRole('status', { name: 'Bônus' });
  const origin = preview.getByRole('combobox', { name: 'Origem' });
  await expect(bonus).toHaveText('0');
  await origin.selectOption({ label: 'Opção 1' });
  await expect(bonus).toHaveText('1');
  await origin.selectOption({ label: 'Opção 2' });
  await expect(bonus).toHaveText('0');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação', exact: true }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
  await page.reload();
  await editor.getByRole('button', { name: 'Bônus', exact: true }).click();
  await expect(editor.locator('.sheet-properties p').filter({ hasText: 'Origem · Opção 1' })).toBeVisible();
});

test('previews a conditional formula and preserves it after publishing and reloading', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const addNumber = editor.getByRole('button', { name: 'Atributo numérico', exact: true });
  const fieldName = editor.getByLabel(/^Nome do (campo selecionado|atributo)$/, { exact: true });
  await addNumber.click();
  await fieldName.fill('Entrada');
  const key = await editor.locator('.sheet-properties p').filter({ hasText: 'Chave do campo' }).locator('code').evaluate(node => node.textContent!);
  await addNumber.click();
  await fieldName.fill('Resultado');
  await editor.getByText('Editar expressão avançada', { exact: true }).filter({ visible: true }).first().click();
  const formula = editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true });
  await formula.fill(`if(${key} >= 3, ${key} * 2, 0)`);

  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  const preview = page.getByRole('dialog', { name: 'Prévia e teste da ficha' });
  await page.getByText('Conferir cálculos', { exact: true }).click();
  const result = preview.getByRole('status', { name: 'Resultado' });
  await preview.getByRole('spinbutton', { name: 'Entrada' }).fill('3');
  await expect(result).toHaveText('6');
  await expect(preview.getByRole('spinbutton', { name: 'Resultado' })).toHaveCount(0);
  await preview.getByRole('spinbutton', { name: 'Entrada' }).fill('2');
  await expect(result).toHaveText('0');
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();

  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação', exact: true }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
  await page.reload();
  await editor.getByRole('button', { name: 'Resultado', exact: true }).click();
  await editor.getByText('Editar expressão avançada', { exact: true }).filter({ visible: true }).first().click();
  await expect(formula).toHaveValue(`if((${key} >= 3), (${key} * 2), 0)`);
});
test('activates a level-up condition and updates progression formulas after claiming XP', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Bônus de progressão');
  await editor.getByText('Editar expressão avançada', { exact: true }).filter({ visible: true }).first().click();
  const formula = editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true });
  await formula.fill('progression_level(2)');
  await expect(page.getByRole('button', { name: 'Revisar e publicar' })).toBeDisabled();
  await sheetTopic(editor, 'Efeitos e condições da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  await editor.getByLabel('Nome da condição').fill('Vigor');
  await editor.getByRole('combobox', { name: 'Ativação da condição' }).selectOption('level_up');
  const vigor = await editor.getByRole('group', { name: 'Vigor', exact: true }).locator('code').innerText();
  await sheetTopic(editor, 'Estrutura').click();
  await formula.fill(`progression_level() * 10 + progression_xp() + 5 * ${vigor}`);
  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  await page.getByText('Conferir cálculos', { exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Prévia e teste da ficha' })
    .getByRole('status', { name: 'Bônus de progressão' })).toHaveText('10');
  await page.keyboard.press('Escape');
  await sheetTopic(editor, 'Marcos de evolução').click();
  await editor.getByRole('button', { name: 'Adicionar marco' }).click();
  await editor.getByLabel('Nome do marco').fill('Trilha de campanha');
  await editor.getByLabel('Nome da escolha', { exact: true }).fill('Batedor');
  await editor.getByRole('button', { name: 'Adicionar marco' }).click();
  await editor.getByLabel('Nome do marco').last().fill('Especialização');
  await editor.getByLabel('Nome da escolha', { exact: true }).last().fill('Especialista');
  await editor.getByLabel('Marco narrativo').last().check();
  await editor.getByLabel('Escolha anterior').selectOption({ label: 'Trilha de campanha — Batedor' });
  await expect(editor.getByLabel(/\(JSON\)/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Herói da progressão');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Herói da progressão' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const field = page.getByRole('dialog', { name: 'Ficha do personagem' }).locator('.character-record-field')
    .filter({ has: page.getByRole('heading', { name: 'Bônus de progressão', exact: true }) });
  const conditions = page.getByRole('region', { name: 'Condições do personagem' });
  await expect(field.getByText('10', { exact: true })).toBeVisible();
  await expect(conditions.getByText('Inativa', { exact: true })).toBeVisible();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  await record.getByRole('button', { name: 'Evolução', exact: true }).click();
  const milestones = record.getByRole('region', { name: 'Marcos de evolução' });
  await expect(milestones.getByRole('group', { name: 'Trilha de campanha' })).toContainText('Bloqueado');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Recompensa diária', exact: true }).click();
  const rewards = page.getByRole('dialog', { name: 'Recompensa de login diário' });
  await rewards.getByRole('combobox', { name: 'Personagem que receberá a recompensa' }).selectOption({ label: 'Herói da progressão' });
  await rewards.getByRole('button', { name: 'Resgatar recompensa' }).click();
  await expect(rewards.getByText(/\+150 XP/)).toBeVisible();
  await rewards.getByRole('button', { name: 'Fechar login diário' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await record.getByRole('button', { name: 'Em jogo', exact: true }).click();
  await expect(field.getByText('175', { exact: true })).toBeVisible();
  await expect(conditions.getByText('Ativa', { exact: true })).toBeVisible();
  await record.getByRole('button', { name: 'Evolução', exact: true }).click();
  const trail = milestones.getByRole('group', { name: 'Trilha de campanha' });
  await trail.getByLabel('Escolha para Trilha de campanha').selectOption({ label: 'Batedor' });
  await trail.getByRole('button', { name: 'Confirmar escolha' }).click();
  await expect(trail).toContainText('Concedido');
  await expect(milestones.getByRole('group', { name: 'Especialização' })).toContainText('Disponível');
});

test('publishes a modifier formula and displays the base and effective attribute independently', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const addNumber = editor.getByRole('button', { name: 'Atributo numérico', exact: true });
  const selectedName = editor.getByLabel(/^Nome do (campo selecionado|atributo)$/);
  await addNumber.click();
  await selectedName.fill('Força');
  await editor.getByLabel('Valor inicial', { exact: true }).filter({ visible: true }).fill('10');
  const target = await editor.locator('.sheet-properties p').filter({ hasText: 'Chave do campo' }).locator('code').evaluate(node => node.textContent!);
  await sheetTopic(editor, 'Modificadores da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar modificador' }).click();
  await editor.getByLabel('Nome do modificador').fill('Treino');
  await editor.getByRole('spinbutton', { name: 'Ajuste', exact: true }).fill('3');
  const modifier = await editor.getByRole('group', { name: 'Treino', exact: true })
    .locator('code').filter({ hasText: /^modifier\([a-z][a-z0-9_]*\)$/ }).innerText();
  await sheetTopic(editor, 'Estrutura').click();
  await addNumber.click();
  await selectedName.fill('Impacto');
  await editor.getByText('Editar expressão avançada', { exact: true }).filter({ visible: true }).first().click();
  await editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true }).fill(`effective(${target}) + ${modifier}`);
  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  const preview = page.getByRole('dialog', { name: 'Prévia e teste da ficha' });
  await expect(preview.getByRole('spinbutton', { name: 'Força' })).toHaveValue('10');
  await page.getByText('Conferir cálculos', { exact: true }).click();
  await expect(preview.getByRole('status', { name: 'Impacto' })).toHaveText('16');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
  await page.reload();
  await sheetTopic(editor, 'Modificadores da ficha').click();
  const restored = editor.getByRole('group', { name: 'Treino', exact: true });
  await expect(restored.getByText(modifier, { exact: true })).toBeVisible();
  await expect(restored.getByRole('spinbutton', { name: 'Ajuste', exact: true })).toHaveValue('3');
  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  await expect(preview.getByRole('spinbutton', { name: 'Força' })).toHaveValue('10');
  await page.getByText('Conferir cálculos', { exact: true }).click();
  await expect(preview.getByRole('status', { name: 'Impacto' })).toHaveText('16');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Herói com treino');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Herói com treino' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const strength = record.locator('.character-record-field')
    .filter({ has: page.getByRole('heading', { name: 'Força', exact: true }) });
  await expect(strength.getByText('10', { exact: true })).toBeVisible();
  await expect(strength.getByText('Valor efetivo 13', { exact: true })).toBeVisible();
  const impact = record.locator('.character-record-field')
    .filter({ has: page.getByRole('heading', { name: 'Impacto', exact: true }) });
  await expect(impact.getByText('16', { exact: true })).toBeVisible();
});

test('publishes conditions, restores the sheet on manual removal and refreshes it at timed expiry', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const addNumber = editor.getByRole('button', { name: 'Atributo numérico', exact: true });
  await addNumber.click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Força');
  await editor.getByLabel('Valor inicial', { exact: true }).filter({ visible: true }).fill('10');
  const target = await editor.locator('.sheet-properties p').filter({ hasText: 'Chave do campo' }).locator('code').evaluate(node => node.textContent!);
  await sheetTopic(editor, 'Efeitos e condições da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  await editor.getByLabel('Nome da condição').fill('Fadiga');
  await editor.getByLabel('Descrição da condição').fill('Diminui a força.');
  await editor.getByRole('checkbox', { name: 'Ajustar atributo enquanto ativa' }).check();
  await editor.getByRole('spinbutton', { name: 'Ajuste da condição' }).fill('-3');
  const condition = await editor.getByRole('group', { name: 'Fadiga', exact: true }).locator('code').innerText();
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  const newEffect = editor.getByRole('group', { name: 'Nova condição', exact: true });
  await newEffect.getByLabel('Nome da condição').fill('Pulso');
  const timedEffect = editor.getByRole('group', { name: 'Pulso', exact: true });
  await timedEffect.getByRole('combobox', { name: 'Duração da condição' }).selectOption('timed');
  await timedEffect.getByRole('spinbutton', { name: 'Duração em minutos' }).fill('1');
  const pulse = await timedEffect.locator('code').innerText();
  await sheetTopic(editor, 'Estrutura').click();
  await addNumber.click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Impacto');
  await editor.getByText('Editar expressão avançada', { exact: true }).filter({ visible: true }).first().click();
  await editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true }).fill(`effective(${target}) + ${condition} + 3 * ${pulse}`);
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Heroína com condição');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Heroína com condição' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const home = page.url();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const conditions = record.getByRole('region', { name: 'Condições do personagem' });
  const impact = record.locator('.character-record-field')
    .filter({ has: page.getByRole('heading', { name: 'Impacto', exact: true }) });
  const strength = record.locator('.character-record-field')
    .filter({ has: page.getByRole('heading', { name: 'Força', exact: true }) });
  await expect(impact.getByText('10', { exact: true })).toBeVisible();
  await conditions.getByRole('button', { name: 'Aplicar Fadiga' }).click();
  await expect(strength.getByText('Valor efetivo 7', { exact: true })).toBeVisible();
  await expect(impact.getByText('8', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await expect(impact.getByText('8', { exact: true })).toBeVisible();
  await page.goto(path + '#people');
  await page.getByRole('button', { name: 'Condições de Heroína com condição' }).click();
  const editorConditions = page.getByRole('dialog', { name: 'Condições de Heroína com condição' });
  await editorConditions.getByRole('button', { name: 'Remover Fadiga' }).click();
  await expect(editorConditions.getByRole('button', { name: 'Aplicar Fadiga' })).toBeVisible();
  await page.goto(home);
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await expect(conditions.getByRole('button', { name: 'Aplicar Fadiga' })).toBeVisible();
  await expect(impact.getByText('10', { exact: true })).toBeVisible();
  await expect(strength.getByText('10', { exact: true })).toBeVisible();
  await conditions.getByRole('button', { name: 'Aplicar Pulso' }).click();
  await expect(conditions.getByText('Termina em', { exact: false })).toBeVisible();
  await expect(impact.getByText('13', { exact: true })).toBeVisible();
  await expect(conditions.getByRole('button', { name: 'Aplicar Pulso' })).toBeVisible({ timeout: 12_000 });
  await expect(impact.getByText('10', { exact: true })).toBeVisible();
});

test('edits a character on its linked sheet after publication and preserves answers after restoration', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const addNumber = editor.getByRole('button', { name: 'Atributo numérico', exact: true });
  await addNumber.click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Força');
  await editor.getByLabel('Valor inicial', { exact: true }).filter({ visible: true }).fill('10');
  const target = await editor.locator('.sheet-properties p').filter({ hasText: 'Chave do campo' }).locator('code').evaluate(node => node.textContent!);
  await addNumber.click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Impacto');
  await editor.getByText('Editar expressão avançada', { exact: true }).filter({ visible: true }).first().click();
  await editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true }).fill(`effective(${target})`);
  await sheetTopic(editor, 'Efeitos e condições da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  await editor.getByLabel('Nome da condição').fill('Enfraquecido');
  await editor.getByRole('combobox', { name: 'Ativação da condição' }).selectOption('attribute_threshold');
  const watched = editor.getByRole('combobox', { name: 'Atributo base observado' });
  await expect(watched.getByRole('option', { name: 'Impacto' })).toHaveCount(0);
  await watched.selectOption({ label: 'Força' });
  await editor.getByRole('spinbutton', { name: 'Limite do atributo' }).fill('5.5');
  await editor.getByRole('checkbox', { name: 'Ajustar atributo enquanto ativa' }).check();
  await editor.getByRole('spinbutton', { name: 'Ajuste da condição' }).fill('-2');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Heroína de atributos');
  const history = 'Cresceu na fronteira.';
  await page.getByRole('textbox', { name: 'História', exact: true }).fill(history);
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Heroína de atributos' }).click();
  const openSheet = () => page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await openSheet();
  const characterUrl = page.url();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const effects = record.getByRole('region', { name: 'Condições do personagem' });
  const strength = record.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Força', exact: true }) });
  await expect(record.getByText(history, { exact: true })).toBeVisible();
  await expect(strength.getByText('10', { exact: true })).toBeVisible();

  await page.goto(path + '#sheet');
  await editor.getByRole('button', { name: 'História', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('História revisada');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await page.getByRole('button', { name: 'Histórico de versões' }).click();
  await expect(page.getByRole('dialog', { name: 'Histórico de versões' }).getByText('Versão 3 ·', { exact: false })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto(characterUrl);
  await openSheet();
  await expect(record.getByRole('heading', { name: 'História', exact: true })).toBeVisible();
  await expect(record.getByRole('heading', { name: 'História revisada', exact: true })).toHaveCount(0);
  await expect(effects.getByText('Inativa', { exact: true })).toBeVisible();
  await expect(record.getByRole('button', { name: 'Editar Impacto' })).toHaveCount(0);
  await record.getByRole('button', { name: 'Editar Força' }).click();
  await record.getByRole('spinbutton', { name: 'Valor base de Força' }).fill('5.5');
  await record.getByRole('button', { name: 'Salvar Força' }).click();
  await expect(effects.getByText('Ativa', { exact: true })).toBeVisible();
  const impact = record.locator('.character-record-field').filter({ has: page.getByRole('heading', { name: 'Impacto', exact: true }) });
  await expect(impact.getByText('3.5', { exact: true })).toBeVisible();

  await page.goto(path + '#sheet');
  await page.getByRole('button', { name: 'Histórico de versões', exact: true }).click();
  await page.getByRole('button', { name: 'Restaurar versão 2', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar restauração' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Histórico de versões' }).click();
  await expect(page.getByRole('dialog', { name: 'Histórico de versões' }).getByText('Versão 4 ·', { exact: false })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto(characterUrl);
  await openSheet();
  await expect(record.getByText(history, { exact: true })).toBeVisible();
  await expect(effects.getByText('Ativa', { exact: true })).toBeVisible();
  await expect(strength.getByText('5.5', { exact: true })).toBeVisible();
  await expect(impact.getByText('3.5', { exact: true })).toBeVisible();
});

test('publishes composed sheet controls and restores them without changing saved answers', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const palette = editor.locator('.sheet-palette');
  const canvas = editor.getByRole('region', { name: 'Canvas da ficha' });
  const fieldName = editor.getByLabel(/^Nome do (campo selecionado|atributo)$/);
  await sheetTopic(editor, 'Ações da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar ação', exact: true }).click();
  await editor.getByLabel('Nome da ação').fill('Inspecionar');
  await sheetTopic(editor, 'Estrutura').click();

  await palette.getByText('Controles especiais e modelos', { exact: true }).click();
  for (const [control, label] of [
    ['Caixa de seleção', 'Voto'],
    ['Lista repetível', 'Pistas'],
    ['Referência a entidade', 'Ação favorita'],
    ['Coleção de entidades', 'Ações aprendidas'],
  ]) {
    await palette.getByRole('button', { name: control, exact: true }).click();
    await fieldName.fill(label);
  }
  const search = canvas.getByRole('searchbox', { name: 'Pesquisar campos' });
  await search.fill('acoes');
  await canvas.getByLabel('Largura dos campos encontrados').selectOption('half');
  await canvas.getByRole('button', { name: 'Aplicar largura aos resultados' }).click();
  const halfWidthField = canvas.getByRole('group', { name: 'Ações aprendidas', exact: true });
  await expect(halfWidthField).toHaveClass(/width-half/);
  await expect(editor.locator('.sheet-design-canvas > section')).toHaveCSS('display', 'grid');
  await expect(halfWidthField).toHaveCSS('grid-column-start', 'span 3');
  await canvas.getByLabel('Largura dos campos encontrados').selectOption('third');
  await canvas.getByRole('button', { name: 'Aplicar largura aos resultados' }).click();
  await expect(halfWidthField).toHaveCSS('grid-column-start', 'span 2');
  await canvas.getByLabel('Largura dos campos encontrados').selectOption('half');
  await canvas.getByRole('button', { name: 'Aplicar largura aos resultados' }).click();
  await expect(editor.locator('.sheet-properties')).toHaveCSS('position', 'sticky');
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(editor.locator('.sheet-properties')).toHaveCSS('position', 'static');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ forcedColors: 'active' });
  await fieldName.focus();
  await expect(fieldName).toHaveCSS('outline-width', '2px');
  await page.emulateMedia({ forcedColors: 'none' });
  await search.clear();
  await expect(canvas.locator('.sheet-selectable-field.width-full').first()).toHaveCSS('grid-column-start', 'span 6');

  const fieldCountBeforeComposition = await canvas.locator('.sheet-selectable-field').count();
  await editor.getByRole('button', { name: 'Editor visual', exact: true }).click();
  const visualEditor = editor.getByRole('region', { name: 'Composição visual da ficha' });
  await editor.locator('.sheet-visual-workspace').getByRole('button', { name: '+ Composição visual', exact: true }).click();
  await visualEditor.getByRole('button', { name: '+ Texto', exact: true }).click();
  const visualText = visualEditor.getByRole('textbox', { name: 'Texto', exact: true });
  await expect(visualText).toHaveValue('Novo texto');
  await expect(visualText).toHaveCSS('max-width', '100%');
  await expect(visualEditor.locator('.sheet-resize-handle').first()).toHaveCSS('min-height', '44px');
  await expect(visualEditor.locator('.sheet-visual-item').first()).toHaveCSS('overflow', 'visible');
  await visualEditor.getByRole('button', { name: '+ Escolha visual', exact: true }).click();
  await editor.getByRole('button', { name: 'Prévia do jogador', exact: true }).click();
  const canvasOption = editor.getByRole('radio', { name: 'Nova escolha: Opção 1', exact: true });
  await expect(canvasOption).toHaveCSS('position', 'absolute');
  await expect(editor.locator('.character-sheet-canvas-choice-group')).toHaveCSS('position', 'absolute');
  await editor.getByRole('checkbox', { name: 'Voto', exact: true }).check();
  await expect(editor.getByRole('checkbox', { name: 'Voto', exact: true })).toBeChecked();
  await editor.getByRole('group', { name: 'Área de edição da ficha' }).getByRole('button', { name: 'Estrutura', exact: true }).click();
  await expect(canvas.locator('.sheet-selectable-field')).toHaveCount(fieldCountBeforeComposition + 2);
  await editor.getByRole('button', { name: 'Prévia do jogador', exact: true }).click();
  await expect(editor.getByRole('checkbox', { name: 'Voto', exact: true })).toBeChecked();

  async function publish() {
    await page.getByRole('button', { name: 'Revisar e publicar' }).click();
    await page.getByRole('button', { name: 'Confirmar publicação' }).click();
    await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
  }
  await publish();
  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Heroína investigadora');
  await page.getByRole('textbox', { name: 'História', exact: true }).fill('Uma investigadora.');
  await expect(page.getByRole('checkbox', { name: 'Voto', exact: true })).not.toBeChecked();
  await page.getByRole('checkbox', { name: 'Voto', exact: true }).check();
  await page.getByRole('textbox', { name: 'Pistas, item 1', exact: true }).fill('Mapa');
  await page.getByRole('button', { name: 'Adicionar item a Pistas' }).click();
  await page.getByRole('textbox', { name: 'Pistas, item 2', exact: true }).fill('Carta');
  await page.getByRole('combobox', { name: 'Ação favorita', exact: true }).selectOption({ label: 'Inspecionar' });
  await page.getByRole('listbox', { name: 'Ações aprendidas', exact: true }).selectOption({ label: 'Inspecionar' });
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Heroína investigadora' }).click();
  const openSheet = () => page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await openSheet();
  const characterUrl = page.url();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  await expect(record.getByText('Mapa', { exact: true })).toBeVisible();
  await expect(record.getByText('Carta', { exact: true })).toBeVisible();
  await expect(record.getByText('Marcado', { exact: true })).toBeVisible();
  for (const label of ['Ação favorita', 'Ações aprendidas']) {
    const field = record.getByRole('article').filter({ has: page.getByRole('heading', { name: label, exact: true }) });
    await expect(field.getByText('Inspecionar', { exact: true })).toBeVisible();
  }

  await page.goto(path + '#sheet');
  await canvas.getByRole('button', { name: 'Voto', exact: true }).click();
  await fieldName.fill('Voto revisado');
  await publish();
  await page.getByRole('button', { name: 'Histórico de versões', exact: true }).click();
  await page.getByRole('button', { name: 'Restaurar versão 2', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar restauração' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Histórico de versões' }).click();
  await expect(page.getByRole('dialog', { name: 'Histórico de versões' }).getByText('Versão 4 ·', { exact: false })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(canvas.getByRole('button', { name: 'Voto', exact: true })).toBeVisible();

  await page.goto(characterUrl);
  await openSheet();
  await expect(record.getByText('Marcado', { exact: true })).toBeVisible();
  await expect(record.getByText('Mapa', { exact: true })).toBeVisible();
  await expect(record.getByText('Carta', { exact: true })).toBeVisible();
});

test('uses published sheet views for new characters and preserves the older layout and answers', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const canvas = editor.getByRole('region', { name: 'Canvas da ficha' });
  const selectedName = editor.getByLabel(/^Nome do (campo selecionado|atributo)$/);
  const field = (name: string) => canvas.getByRole('button', { name, exact: true });
  const select = (name: string) => field(name).click();
  const appearance = (name: string) => editor.locator('details').filter({
    has: page.getByText(`Apresentações de ${name}`, { exact: true }),
  }).getByRole('group', { name: 'Mostrar o campo em' });
  async function openAppearance(name: string) {
    const summary = editor.getByText(`Apresentações de ${name}`, { exact: true });
    if (!(await appearance(name).isVisible())) await summary.click();
    return appearance(name);
  }
  async function addNumber(name: string, writer: string, initial: string) {
    await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
    await selectedName.fill(name);
    await editor.getByLabel('Valor inicial', { exact: true }).fill(initial);
    await editor.getByText(`Permissões de ${name}`, { exact: true }).click();
    await editor.getByLabel('Quem pode alterar o campo').selectOption(writer);
  }
  async function publish(version: number) {
    await page.getByRole('button', { name: 'Revisar e publicar' }).click();
    await page.getByRole('button', { name: 'Confirmar publicação' }).click();
    await page.getByRole('button', { name: 'Histórico de versões' }).click();
    await expect(page.getByRole('dialog', { name: 'Histórico de versões' }).getByText(`Versão ${version} ·`, { exact: false })).toBeVisible();
    await page.keyboard.press('Escape');
  }
  await expect(editor.getByRole('heading', { name: 'Editor visual' })).toBeVisible();
  await editor.getByRole('button', { name: '+ Composição visual', exact: true }).click();
  await select('Composição visual');
  await selectedName.fill('Mapa da campanha');
  await addNumber('Energia de jogo', 'player', '1');
  await (await openAppearance('Energia de jogo')).getByRole('checkbox', { name: 'Criação', exact: true }).uncheck();
  await addNumber('Talento', 'evolution', '2');
  await addNumber('Reserva do mestre', 'master', '3');
  await editor.getByLabel('Quem pode ver o campo').selectOption('master');
  await publish(2);

  async function startCharacter(name: string) {
    await page.goto(`/systems/${system}/characters`);
    await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
    await page.getByPlaceholder('Como seu personagem se chama?').fill(name);
  }
  async function enterCharacter(name: string) {
    await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
    await page.getByRole('button', { name: `Entrar com ${name}` }).click();
    await openRecord();
  }
  const openRecord = () => page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const chooseView = (name: string) => record.getByRole('button', { name, exact: true }).click();
  await startCharacter('Guardiã da primeira ficha');
  await expect(page.getByRole('spinbutton', { name: 'Energia de jogo' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Mapa da campanha' })).toBeVisible();
  await page.getByRole('textbox', { name: 'História', exact: true }).fill('Resposta da primeira publicação');
  await enterCharacter('Guardiã da primeira ficha');
  const oldCharacterUrl = page.url();
  await expect(record.getByText('Novo texto', { exact: true })).toBeVisible();
  await record.getByRole('button', { name: 'Editar Energia de jogo' }).click();
  await record.getByRole('spinbutton', { name: 'Energia de jogo' }).fill('4');
  await record.getByRole('button', { name: 'Salvar Energia de jogo' }).click();
  const energy = record.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Energia de jogo' }) });
  await expect(energy.getByText('4', { exact: true })).toBeVisible();
  await chooseView('Visualização');
  await expect(energy.getByText('4', { exact: true })).toBeVisible();
  await expect(record.getByRole('button', { name: 'Editar Energia de jogo' })).toHaveCount(0);
  await chooseView('Evolução');
  await expect(record.getByRole('heading', { name: 'Talento' })).toBeVisible();
  await expect(record.getByRole('button', { name: 'Editar Talento' })).toHaveCount(0);
  await expect(record.getByRole('heading', { name: 'Reserva do mestre' })).toHaveCount(0);

  await page.goto(path + '#people');
  await page.getByRole('button', { name: 'Condições de Guardiã da primeira ficha' }).click();
  const master = page.getByRole('dialog', { name: 'Condições de Guardiã da primeira ficha' });
  await master.getByRole('button', { name: 'Editar Reserva do mestre' }).click();
  await master.getByRole('spinbutton', { name: 'Reserva do mestre' }).fill('6');
  await master.getByRole('button', { name: 'Salvar Reserva do mestre' }).click();
  await expect(master.getByRole('region', { name: 'Campos da ficha' }).getByText('6', { exact: true })).toBeVisible();

  await page.goto(path + '#sheet');
  await select('História');
  await (await openAppearance('História')).getByRole('checkbox', { name: 'Criação', exact: true }).uncheck();
  await select('Mapa da campanha');
  const mapViews = await openAppearance('Mapa da campanha');
  await mapViews.getByRole('checkbox', { name: 'Criação', exact: true }).uncheck();
  await mapViews.getByRole('checkbox', { name: 'Em jogo', exact: true }).uncheck();
  await publish(3);
  await startCharacter('Guardiã da ficha atual');
  await expect(page.getByRole('textbox', { name: 'História', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Mapa da campanha' })).toHaveCount(0);
  await expect(page.getByText('Novo texto', { exact: true })).toHaveCount(0);
  await enterCharacter('Guardiã da ficha atual');
  await expect(record.getByText('Novo texto', { exact: true })).toHaveCount(0);
  await chooseView('Visualização');
  await expect(record.getByText('Novo texto', { exact: true })).toBeVisible();

  await page.goto(oldCharacterUrl);
  await openRecord();
  await expect(record.getByText('Resposta da primeira publicação', { exact: true })).toBeVisible();
  await expect(record.getByText('Novo texto', { exact: true })).toBeVisible();
  await expect(energy.getByText('4', { exact: true })).toBeVisible();
});

test('grants and revokes published abilities while preserving completed actions', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await sheetTopic(editor, 'Ações da ficha').click();
  for (const label of ['Investida de treino', 'Ler mapas']) {
    await editor.getByRole('button', { name: 'Adicionar ação', exact: true }).click();
    await editor.getByRole('group', { name: 'Nova ação', exact: true }).getByLabel('Nome da ação').fill(label);
  }
  await sheetTopic(editor, 'Habilidades da ficha').click();
  for (const [label, action, starter] of [['Corredora', 'Investida de treino', false], ['Cartógrafa', 'Ler mapas', true]] as const) {
    await editor.getByRole('button', { name: 'Adicionar habilidade', exact: true }).click();
    await editor.getByRole('group', { name: 'Nova habilidade', exact: true }).getByLabel('Nome da habilidade').fill(label);
    const ability = editor.getByRole('group', { name: label, exact: true });
    await ability.getByRole('checkbox', { name: action, exact: true }).check();
    if (starter) await ability.getByRole('checkbox', { name: 'Conceder na criação' }).check();
  }
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Exploradora do vale');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Exploradora do vale' }).click();
  const openRecord = () => page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await openRecord();
  const characterUrl = page.url();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const run = record.getByRole('button', { name: 'Executar Investida de treino' });
  await expect(record.getByRole('button', { name: 'Executar Ler mapas' })).toBeVisible();
  await expect(run).toHaveCount(0);

  async function openMaster() {
    await page.goto(path + '#people');
    await page.getByRole('button', { name: 'Condições de Exploradora do vale' }).click();
    return page.getByRole('region', { name: 'Habilidades do personagem' });
  }
  let management = await openMaster();
  await management.getByRole('button', { name: 'Conceder Corredora' }).click();
  await expect(management.getByRole('button', { name: 'Revogar Corredora' })).toBeVisible();
  await page.goto(characterUrl);
  await openRecord();
  await run.click();
  await expect(record.getByText('Investida de treino executada.', { exact: true })).toBeVisible();

  management = await openMaster();
  await management.getByRole('button', { name: 'Revogar Corredora' }).click();
  await expect(management.getByRole('button', { name: 'Conceder Corredora' })).toBeVisible();
  await page.goto(characterUrl);
  await openRecord();
  await expect(record.getByRole('button', { name: 'Executar Ler mapas' })).toBeVisible();
  await expect(run).toHaveCount(0);
  await record.getByText('Histórico de ações', { exact: true }).click();
  await expect(record.getByText('Investida de treino', { exact: true })).toBeVisible();
});

test('publishes prerequisites and unlocks an action when the saved attribute meets its threshold', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Força de treino');
  await editor.getByLabel('Valor inicial', { exact: true }).fill('1');
  await editor.getByText('Permissões de Força de treino', { exact: true }).click();
  await editor.getByLabel('Quem pode alterar o campo').selectOption('player');
  await sheetTopic(editor, 'Ações da ficha').click();
  for (const label of ['Impulso', 'Golpe avançado']) {
    await editor.getByRole('button', { name: 'Adicionar ação', exact: true }).click();
    await editor.getByRole('group', { name: 'Nova ação', exact: true }).getByLabel('Nome da ação').fill(label);
  }
  const impulse = editor.getByRole('group', { name: 'Impulso', exact: true });
  await impulse.getByText('Pré-requisitos', { exact: true }).click();
  await impulse.getByRole('button', { name: 'Exigir atributo' }).click();
  await impulse.getByRole('spinbutton', { name: 'Valor mínimo' }).fill('2');
  await sheetTopic(editor, 'Habilidades da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar habilidade', exact: true }).click();
  await editor.getByRole('group', { name: 'Nova habilidade', exact: true }).getByLabel('Nome da habilidade').fill('Treino avançado');
  const ability = editor.getByRole('group', { name: 'Treino avançado', exact: true });
  await ability.getByRole('checkbox', { name: 'Golpe avançado', exact: true }).check();
  await ability.getByRole('checkbox', { name: 'Conceder na criação' }).check();
  await ability.getByText('Pré-requisitos', { exact: true }).click();
  await ability.getByRole('button', { name: 'Exigir nível' }).click();
  await ability.getByRole('spinbutton', { name: 'Nível mínimo' }).fill('2');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Atleta em treino');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Atleta em treino' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  await expect(record.getByRole('heading', { name: 'Ações da ficha' })).toBeVisible();
  await expect(record.getByRole('button', { name: 'Executar Impulso' })).toHaveCount(0);
  await expect(record.getByRole('button', { name: 'Executar Golpe avançado' })).toHaveCount(0);
  await record.getByRole('button', { name: 'Editar Força de treino' }).click();
  await record.getByRole('spinbutton', { name: 'Força de treino' }).fill('2');
  await record.getByRole('button', { name: 'Salvar Força de treino' }).click();
  await record.getByRole('button', { name: 'Executar Impulso' }).click();
  await expect(record.getByText('Impulso executada.', { exact: true })).toBeVisible();
  await expect(record.getByRole('button', { name: 'Executar Golpe avançado' })).toHaveCount(0);
  await page.goto(path + '#people');
  await page.getByRole('button', { name: 'Condições de Atleta em treino' }).click();
  await expect(page.getByRole('region', { name: 'Habilidades do personagem' }).getByText('Pré-requisitos pendentes', { exact: false })).toBeVisible();
});

test('publishes a timed recharge and restores uses in game when the server deadline passes', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await sheetTopic(editor, 'Ações da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar ação', exact: true }).click();
  await editor.getByRole('group', { name: 'Nova ação', exact: true }).getByLabel('Nome da ação').fill('Passo rápido');
  const action = editor.getByRole('group', { name: 'Passo rápido', exact: true });
  await action.getByRole('spinbutton', { name: 'Usos por descanso' }).fill('1');
  await action.getByRole('combobox', { name: 'Recarga', exact: true }).selectOption('timed');
  await expect(action.getByRole('spinbutton', { name: 'Tempo de recarga em minutos' })).toHaveValue('1');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Mensageira veloz');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Mensageira veloz' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const execute = record.getByRole('button', { name: 'Executar Passo rápido' });
  await expect(record.getByText('1 / 1 usos por ciclo', { exact: true })).toBeVisible();
  await expect(record.getByRole('button', { name: 'Descansar', exact: true })).toHaveCount(0);
  await execute.click();
  await expect(record.getByText('0 / 1 usos por ciclo', { exact: true })).toBeVisible();
  await expect(record.getByText('Recarga em andamento', { exact: false })).toBeVisible();
  await expect(execute).toBeDisabled();
  await expect(record.getByText('1 / 1 usos por ciclo', { exact: true })).toBeVisible({ timeout: 12_000 });
  await expect(execute).toBeEnabled();
  await execute.click();
  await expect(record.getByText('0 / 1 usos por ciclo', { exact: true })).toBeVisible();
});

test('publishes a rest trigger and retries the same rest when its response is lost', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await sheetTopic(editor, 'Recursos da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar recurso' }).click();
  await editor.getByLabel('Nome do recurso').fill('Vigor');
  await editor.getByRole('group', { name: 'Vigor', exact: true }).getByLabel('Valor inicial', { exact: true }).fill('2');
  await editor.getByText('Uso e recuperação', { exact: true }).click();
  await editor.getByRole('combobox', { name: 'Recuperação ao descansar', exact: true }).selectOption('fixed');
  await editor.getByLabel('Quantidade recuperada ao descansar', { exact: true }).fill('3');
  await sheetTopic(editor, 'Efeitos e condições da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  await editor.getByLabel('Nome da condição').fill('Descansada');
  await editor.getByRole('combobox', { name: 'Ativação da condição' }).selectOption({ label: 'Ao descansar' });
  const condition = await editor.getByRole('group', { name: 'Descansada', exact: true }).locator('code').innerText();
  await sheetTopic(editor, 'Estrutura').click();
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Disposição');
  await editor.getByText('Editar expressão avançada', { exact: true }).filter({ visible: true }).first().click();
  await editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true }).fill(condition);
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Heroína de descanso');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Heroína de descanso' }).click();
  const openSheet = page.getByRole('button', { name: 'Abrir ficha', exact: true }).first();
  await openSheet.click();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const effects = record.getByRole('region', { name: 'Condições do personagem' });
  const disposition = record.locator('.character-record-field')
    .filter({ has: page.getByRole('heading', { name: 'Disposição', exact: true }) });
  const rest = record.getByRole('button', { name: 'Descansar', exact: true });
  await expect(effects.getByText('Inativa', { exact: true })).toBeVisible();
  await expect(disposition.getByText('0', { exact: true })).toBeVisible();

  const commands: Array<{ request_id: string }> = [];
  await page.route('**/api/v1/game-systems/*/characters/*/rest', async (route) => {
    commands.push(route.request().postDataJSON());
    const response = await route.fetch();
    if (commands.length === 1) {
      expect(response.ok()).toBe(true);
      await route.abort();
    } else {
      await route.fulfill({ response });
    }
  });
  await rest.click();
  await expect(record.getByRole('alert')).toBeVisible();
  await rest.click();
  const confirmation = record.getByRole('status').filter({ hasText: 'Descanso registrado.' });
  await expect(confirmation).toContainText('As condições foram aplicadas.');
  await expect(confirmation).toContainText('1 recurso recuperado.');
  expect(commands).toHaveLength(2);
  expect(commands[1]).toEqual(commands[0]);
  await expect(effects.getByText('Ativa', { exact: true })).toBeVisible();
  await expect(disposition.getByText('1', { exact: true })).toBeVisible();
  await expect(record.getByText('5 / 10', { exact: true })).toBeVisible();

  await page.reload();
  await openSheet.click();
  await expect(effects.getByText('Ativa', { exact: true })).toBeVisible();
  await expect(disposition.getByText('1', { exact: true })).toBeVisible();
  await expect(record.getByText('5 / 10', { exact: true })).toBeVisible();
});

test('progression simulator and publication use the scoped application API',async({page})=>{await login(page);await page.goto(path+'#game');await page.getByLabel('XP de teste').fill('250');await page.getByRole('button',{name:'Simular progressão'}).click();await expect(page.getByRole('heading',{name:'Nível 3',exact:true})).toBeVisible();await page.getByLabel('Custo por nível').fill('200');const published=page.waitForResponse(r=>r.url().includes('/progression/publish')&&r.request().method()==='POST');await page.getByRole('button',{name:'Publicar para novos personagens'}).click();expect((await published).ok()).toBe(true);await expect(page.getByLabel('Custo por nível')).toHaveValue('200');});
test('guides missing sheet dependencies and saves multiple choices on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await sheetTopic(editor, 'Habilidades da ficha').click();
  await editor.getByRole('button', { name: 'Abrir ações da ficha' }).click();
  await editor.getByRole('button', { name: 'Configurar recurso' }).click();
  await expect(editor.getByRole('button', { name: 'Adicionar recurso' })).toBeVisible();
  await sheetTopic(editor, 'Regras de criação').click();
  await editor.getByRole('button', { name: 'Configurar lista' }).click();
  await editor.getByRole('button', { name: 'Lista de opções', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Talentos');
  await editor.getByLabel('Permitir seleção múltipla').check();
  await sheetTopic(editor, 'Regras de criação').click();
  await editor.getByRole('button', { name: 'Configurar Talentos' }).click();
  const limits = editor.locator('summary').filter({ hasText: 'Limites de escolhas (1)' });
  await limits.press('Enter');
  await expect(editor.getByLabel('Máximo de escolhas')).toBeHidden();
  await limits.press('Enter');
  await sheetTopic(editor, 'Estrutura').click();
  const rows = editor.locator('.sheet-list-option-row');
  await rows.first().getByRole('textbox').fill('Navegação');
  const remove = rows.first().getByRole('button', { name: 'Remover', exact: true });
  await remove.click();
  await expect(rows).toHaveCount(2);
  await expect(editor.locator('.sheet-editor-notice')).toContainText('Limites e regras de Talentos');
  await sheetTopic(editor, 'Regras de criação').click();
  await expect(editor.getByRole('group', { name: 'Navegação', exact: true })).toBeVisible();
  await editor.getByLabel('Máximo de escolhas').fill('1');
  await sheetTopic(editor, 'Estrutura').click();
  await remove.click();
  await expect(rows).toHaveCount(1);
  await editor.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(rows).toHaveCount(2);
  await sheetTopic(editor, 'Regras de criação').click();
  await editor.getByLabel('Máximo de escolhas').fill('2');
  await editor.getByLabel('Mínimo de escolhas').fill('3');
  await expect(editor.getByRole('alert')).toContainText('limites de escolha');
  await editor.getByLabel('Mínimo de escolhas').fill('1');
  await expect(editor.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', {name: 'Salvar rascunho'}).click();
  await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
  await page.reload();
  await sheetTopic(editor, 'Regras de criação').click();
  await expect(editor.getByLabel('Mínimo de escolhas')).toHaveValue('1');
  await expect(editor.getByLabel('Máximo de escolhas')).toHaveValue('2');
  await expect(editor.getByLabel(/\(JSON\)/)).toHaveCount(0);
  const messages = page.getByRole('button', { name: 'Abrir mensagens', exact: true });
  await expect(messages).toBeVisible();
  expect((await messages.boundingBox())!.y + 44).toBeLessThanOrEqual((await editor.boundingBox())!.y);
  await messages.click();
  await expect(page.getByRole('dialog', { name: 'Mensagens' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.screenshot({ path: '.test-tools/nav-sheet-creation-360.png', fullPage: true });
  await sheetTopic(editor, 'Marcos de evolução').click();
  await editor.getByRole('button', { name: 'Adicionar marco' }).click();
  await editor.getByLabel('Nível necessário').fill('1');
  await expect(editor.getByRole('alert')).toContainText('a partir de 2');
  await editor.getByLabel('Nível necessário').fill('2');
  await expect(editor.getByRole('alert')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.screenshot({ path: '.test-tools/nav-sheet-milestone-360.png', fullPage: true });
});

test('applies a creation template, checks the budget and waits for approval', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Agilidade inicial');
  await editor.getByLabel('Valor inicial', { exact: true }).fill('1');
  await sheetTopic(editor, 'Regras de criação').click();
  await editor.getByLabel('Exigir aprovação do mestre').check();
  await editor.getByRole('button', { name: 'Adicionar orçamento' }).click();
  await editor.getByLabel('Nome do orçamento').fill('Atributos iniciais');
  await editor.getByLabel('Pontos disponíveis').fill('3');
  await editor.getByLabel('Valor mínimo do atributo').fill('1');
  await editor.getByLabel('Valor máximo do atributo').fill('4');
  await editor.getByLabel('Custos por incremento').check();
  await editor.getByLabel('Custo para atingir 3').fill('2');
  await editor.getByLabel('Custo para atingir 4').fill('3');
  await editor.getByRole('button', { name: 'Adicionar modelo', exact: true }).click();
  await editor.getByLabel('Nome do modelo').fill('Batedora');
  await editor.getByLabel('Valor para Agilidade inicial').fill('3');
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
  await page.reload();
  await sheetTopic(editor, 'Regras de criação').click();
  await expect(editor.getByLabel('Valor para Agilidade inicial')).toHaveValue('3');
  await expect(editor.getByLabel('Custo para atingir 3')).toHaveValue('2');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByLabel('Como seu personagem se chama?').fill('Liora Batedora');
  await page.getByLabel('Modelo de criação').selectOption({ label: 'Batedora' });
  await page.getByRole('button', { name: 'Próxima etapa', exact: true }).click();
  const agility = page.getByRole('spinbutton', { name: 'Agilidade inicial' });
  await expect(agility).toHaveValue('3');
  await expect(page.getByText('Atributos iniciais · 3 de 3 pontos')).toBeVisible();
  await agility.fill('4');
  await page.getByRole('button', { name: 'Revisar ficha' }).click();
  await page.getByRole('button', { name: 'Enviar para aprovação' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'O orçamento de Atributos iniciais foi excedido.' })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await agility.fill('3');
  await page.getByRole('button', { name: 'Revisar ficha' }).click();
  await expect(page.getByRole('heading', { name: 'Confira as informações antes de criar' })).toBeVisible();
  await page.getByRole('button', { name: 'Enviar para aprovação' }).click();
  await expect(page.getByText('Pedido de criação enviado para aprovação.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar com Liora Batedora' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Aprovar Liora Batedora' }).click();
  await expect(page.getByRole('button', { name: 'Entrar com Liora Batedora' })).toBeVisible();
  await expect(page.getByText('Aprovado', { exact: true })).toBeVisible();
});

test('configures a consumable and recovers its effects once after a lost response', async ({ page, request }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await sheetTopic(editor, 'Recursos da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar recurso' }).click();
  await editor.getByLabel('Nome do recurso').fill('Energia da poção');
  await editor.getByLabel('Valor inicial', { exact: true }).fill('2');
  await editor.getByLabel('Máximo', { exact: true }).fill('10');
  await sheetTopic(editor, 'Efeitos e condições da ficha').click();
  await editor.getByRole('button', { name: 'Adicionar condição' }).click();
  await editor.getByLabel('Nome da condição').fill('Revigorada');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(path + '#store');
  await page.getByRole('button', { name: 'Adicionar item', exact: true }).click();
  const form = page.getByRole('region', { name: 'Adicionar item' });
  await form.getByLabel('Nome do item').fill('Poção de menta');
  await form.getByLabel('Tipo do item').selectOption('consumable');
  await form.getByText('Propriedades do item', { exact: true }).click();
  await form.getByLabel('Peso', { exact: true }).fill('0.5');
  await expect(form.getByLabel(/JSON/)).toHaveCount(0);
  await form.getByRole('button', {name:'Adicionar propriedade'}).click();
  await form.getByLabel('Nome da propriedade').fill('sabor');
  await form.getByLabel('Valor de texto').fill('menta');
  await form.getByRole('button', {name:'Adicionar propriedade'}).click();
  const second = form.getByRole('group', {name:'Propriedade 2',exact:true});
  await second.getByLabel('Nome da propriedade').fill('Sabor');
  await expect(form.getByText('Dê um nome diferente a cada propriedade.')).toBeVisible();
  await second.getByLabel('Nome da propriedade').fill('lacrado');
  await second.getByRole('button', {name:'Sim ou não'}).click();
  await second.getByRole('checkbox').check();
  await form.getByRole('button', {name:'Adicionar propriedade'}).click();
  const third = form.getByRole('group', {name:'Propriedade 3',exact:true});
  await third.getByLabel('Nome da propriedade').fill('Bônus mágico');
  await third.getByRole('button', {name:'Número'}).click();
  await third.getByLabel('Valor numérico').fill('2.5');
  await page.setViewportSize({width:360,height:800});
  await third.scrollIntoViewIfNeeded();
  await expect.poll(() => form.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:'.test-tools/nav-item-360.png'});
  await page.setViewportSize({width:1280,height:800});
  await form.getByRole('button', { name: 'Configurar consumo' }).click();
  await form.getByLabel('Recurso recuperado').selectOption({ label: 'Energia da poção' });
  await form.getByLabel('Quantidade recuperada').fill('4');
  await form.getByLabel('Condições aplicadas').selectOption({ label: 'Revigorada' });
  await form.getByRole('button', { name: 'Salvar item', exact: true }).click();
  await expect(form).toHaveCount(0);

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Aprendiz de alquimia');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Aprendiz de alquimia' }).click();
  await expect(page).toHaveURL(/\/home\/[a-f0-9-]+$/);
  const characterId = page.url().split('/').at(-1)!;
  expect((await request.post('http://127.0.0.1:41901/__qa/inventory-stack', {
    data: { character_id: characterId, item_name: 'Poção de menta' },
  })).ok()).toBe(true);
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  await record.getByRole('tab', { name: /^Inventário/ }).click();
  await record.getByRole('button', { name: /Poção de menta/ }).click();
  await expect(record.getByText('sabor', { exact: true })).toBeVisible();
  await expect(record.getByText('menta', { exact: true })).toBeVisible();
  await expect(record.getByText('lacrado', { exact: true }).locator('..').locator('dd')).toHaveText('Sim');
  await expect(record.getByText('bonus magico', { exact: true }).locator('..').locator('dd')).toHaveText('2.5');
  let receipt: string;
  await page.route('**/inventory/consume', async (route) => {
    receipt = route.request().postDataJSON().request_id;
    expect((await route.fetch()).ok()).toBe(true);
    await route.abort();
  }, { times: 1 });
  const consume = record.getByRole('button', { name: 'Usar consumível' });
  await consume.click();
  await expect(record.getByRole('alert')).toBeVisible();
  const replay = page.waitForRequest((entry) => entry.url().endsWith('/inventory/consume'));
  await consume.click();
  expect((await replay).postDataJSON().request_id).toBe(receipt!);
  await expect(record.getByText('Item consumido.', { exact: true })).toBeVisible();
  await expect(record.getByText('Seu inventário está vazio.')).toBeVisible();
  await record.getByRole('tab', { name: 'Ficha', exact: true }).click();
  await expect(record.getByRole('region', { name: 'Recursos do personagem' })).toContainText('6 / 10');
  await expect(record.getByRole('region', { name: 'Condições do personagem' })
    .getByRole('article').filter({ hasText: 'Revigorada' }).getByText('Ativa', { exact: true })).toBeVisible();
});

test('publishes equipment triggers and equips and removes a multi-slot item', async ({ page, request }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Atributo numérico', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Força de combate');
  await editor.getByLabel('Valor inicial', { exact: true }).fill('2');
  await editor.getByText('Permissões de Força de combate', { exact: true }).click();
  await editor.getByLabel('Quem pode alterar o campo').selectOption('player');
  await sheetTopic(editor, 'Slots de equipamento').click();
  for (const label of ['Mão principal', 'Mão secundária']) {
    await editor.getByRole('button', { name: 'Adicionar slot', exact: true }).click();
    await editor.getByRole('group', { name: 'Novo slot', exact: true }).getByLabel('Nome do slot').fill(label);
  }
  const mainSlot = editor.getByRole('group', { name: 'Mão principal', exact: true });
  await mainSlot.getByRole('listbox', { name: 'Categorias aceitas' }).selectOption({ label: 'Armas de teste' });
  await sheetTopic(editor, 'Efeitos e condições da ficha').click();
  for (const [label, operation] of [['Postura de combate', 'equip'], ['Guarda baixada', 'unequip']]) {
    await editor.getByRole('button', { name: 'Adicionar condição' }).click();
    await editor.getByRole('group', { name: 'Nova condição', exact: true }).getByLabel('Nome da condição').fill(label);
    const condition = editor.getByRole('group', { name: label, exact: true });
    await condition.getByLabel('Ativação da condição').selectOption(operation);
    if (operation === 'unequip') await condition.getByLabel('Slot observado').selectOption({ label: 'Mão secundária' });
  }
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(path + '#store');
  await page.getByRole('button', { name: 'Adicionar item', exact: true }).click();
  const form = page.getByRole('region', { name: 'Adicionar item' });
  await form.getByLabel('Nome do item').fill('Espadão de treino');
  await form.getByLabel('Tipo do item').selectOption('equipment');
  await form.getByLabel('Categoria do item').selectOption({ label: 'Armas de teste' });
  const configuration = form.getByRole('group', { name: 'Configuração de equipamento' });
  await configuration.getByRole('button', { name: 'Configurar slots do item' }).click();
  await configuration.getByRole('listbox', { name: 'Slots que o item ocupa' }).selectOption([
    { label: 'Mão principal' }, { label: 'Mão secundária' },
  ]);
  await configuration.getByText('Pré-requisitos', { exact: true }).click();
  await configuration.getByRole('button', { name: 'Exigir atributo' }).click();
  await configuration.getByRole('spinbutton', { name: 'Valor mínimo' }).fill('3');
  await configuration.getByText('Bônus do equipamento', { exact: true }).click();
  await configuration.getByRole('button', { name: 'Adicionar modificador' }).click();
  await configuration.getByRole('spinbutton', { name: 'Valor do modificador' }).fill('2');
  await form.getByRole('button', { name: 'Salvar item', exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByText('Espadão de treino', { exact: true })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Guarda em treino');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Guarda em treino' }).click();
  await expect(page).toHaveURL(/\/home\/[a-f0-9-]+$/);
  const characterId = page.url().split('/').at(-1)!;
  expect((await request.post('http://127.0.0.1:41901/__qa/equipment-stack', {
    data: { character_id: characterId, item_name: 'Espadão de treino' },
  })).ok()).toBe(true);
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  const record = page.getByRole('dialog', { name: 'Ficha do personagem' });
  await record.getByRole('tab', { name: /^Inventário/ }).click();
  const panel = record.getByRole('region', { name: 'Slots de equipamento' });
  await expect(panel.getByRole('list', { name: 'Slots da ficha' })).toContainText('Mão principal');
  await expect(panel.getByText('Pré-requisitos pendentes', { exact: false })).toBeVisible();
  await record.getByRole('tab', { name: 'Ficha', exact: true }).click();
  await record.getByRole('button', { name: 'Editar Força de combate' }).click();
  await record.getByRole('spinbutton', { name: 'Força de combate' }).fill('3');
  await record.getByRole('button', { name: 'Salvar Força de combate' }).click();
  await expect(record.getByRole('button', { name: 'Editar Força de combate' })).toBeVisible();
  await record.getByRole('tab', { name: /^Inventário/ }).click();
  await expect(panel.getByRole('list', { name: 'Compatibilidade dos equipamentos' })).toContainText('Compatível');
  await expect(panel.getByText('Slots Mão principal, Mão secundária', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Equipar Espadão de treino', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Desequipar Espadão de treino' })).toBeVisible();
  await expect(panel.getByRole('list', { name: 'Slots da ficha' }).getByText(/Espadão de treino/)).toHaveCount(2);
  await record.getByRole('tab', { name: 'Ficha', exact: true }).click();
  await expect(record.getByText('Valor efetivo 5')).toBeVisible();
  const conditions = record.getByRole('region', { name: 'Condições do personagem' });
  const equippedCondition = conditions.getByRole('article').filter({ hasText: 'Postura de combate' });
  const removedCondition = conditions.getByRole('article').filter({ hasText: 'Guarda baixada' });
  await expect(equippedCondition.getByText('Ativa', { exact: true })).toBeVisible();
  await expect(removedCondition.getByText('Inativa', { exact: true })).toBeVisible();
  await record.getByRole('tab', { name: /^Inventário/ }).click();
  await panel.getByRole('button', { name: 'Desequipar Espadão de treino' }).click();
  await expect(panel.getByRole('button', { name: 'Equipar Espadão de treino', exact: true })).toBeVisible();
  await expect(panel.getByRole('list', { name: 'Slots da ficha' }).getByText(/Espadão de treino/)).toHaveCount(0);
  await record.getByRole('tab', { name: 'Ficha', exact: true }).click();
  await expect(record.getByText('Valor efetivo 5')).toHaveCount(0);
  await expect(removedCondition.getByText('Ativa', { exact: true })).toBeVisible();
});

test('catalog duplicates and archives while list and economy stay navigable',async({page})=>{await login(page);await page.goto(path+'#store');await page.getByRole('button',{name:'Duplicar Poção sintética',exact:true}).click();await expect(page.getByRole('button',{name:'Duplicar Poção sintética (cópia)',exact:true})).toBeVisible();await page.getByRole('button',{name:'Listagem administrativa'}).click();await expect(page.getByRole('table')).toContainText('Poção sintética (cópia)');await page.getByRole('button',{name:'Arquivar Poção sintética',exact:true}).click();await page.getByRole('button',{name:'Confirmar alteração',exact:true}).click();await page.getByLabel('Situação dos itens').selectOption('archived');await expect(page.getByRole('table')).toContainText('Arquivado');await page.getByRole('button',{name:'Saldos e transações',exact:true}).click();await expect(page.getByRole('heading',{name:'Histórico de transações'})).toBeVisible();});
for (const width of [360, 768, 1440]) {
  test(`sheet draft, publish, history and restore at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await login(page);
    await page.goto(path + '#sheet');
    const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
    await expect(editor).toBeVisible();
    const authoringAreas = editor.getByRole('group', { name: 'Área de edição da ficha' });
    await expect(authoringAreas.getByRole('button', { name: 'Estrutura', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await authoringAreas.getByRole('button', { name: 'Editor visual', exact: true }).click();
    await expect(editor.getByRole('heading', { name: 'Editor visual' })).toBeVisible();
    await authoringAreas.getByRole('button', { name: 'Prévia do jogador', exact: true }).click();
    await expect(editor.getByRole('heading', { name: 'Prévia interativa do jogador' })).toBeVisible();
    await authoringAreas.getByRole('button', { name: 'Estrutura', exact: true }).click();
    await editor.getByRole('button', { name: 'Por etapas', exact: true }).click();
    await expect(editor.getByRole('button', { name: 'Por etapas', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await editor.getByRole('button', { name: 'História', exact: true }).click();
    await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/, { exact: true }).fill('História revisada');
    await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
    await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Revisar e publicar' }).click();
    await expect(page.getByRole('dialog')).toContainText('personagens existentes');
    await page.getByRole('button', { name: 'Confirmar publicação', exact: true }).click();
    await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Histórico de versões', exact: true }).click();
    await page.getByRole('button', { name: 'Restaurar versão 1', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar restauração' }).click();
    await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Histórico de versões', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Histórico de versões' }).getByText('Versão 3 ·', { exact: false })).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    await page.screenshot({ path: `.test-tools/phase3-sheet-${width}.png`, fullPage: true });
  });
}
test('removing a used field shows impact and blocks publication', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const field = editor.getByRole('button', { name: 'História', exact: true });
  const review = page.getByRole('button', { name: 'Revisar e publicar' });
  await field.click();
  await editor.getByRole('button', { name: 'Remover campo' }).click();
  await review.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Impacto da publicação' });
  await expect(dialog).toContainText('Publicação bloqueada');
  await expect(dialog.getByRole('alert')).toBeFocused();
  await expect(dialog.getByRole('listitem')).toContainText('mesma chave');
  await expect(dialog.getByRole('listitem')).toContainText('História');
  await expect(dialog.getByRole('listitem')).toContainText('history');
  await expect(dialog.getByRole('button', { name: 'Confirmar publicação' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Voltar ao rascunho' }).press('Enter');
  await expect(review).toBeFocused();
  await expect(field).toHaveCount(0);
  await editor.getByRole('button', { name: 'Desfazer', exact: true }).press('Enter');
  await expect(field).toBeVisible();
  await review.click();
  await expect(dialog.getByRole('button', { name: 'Confirmar publicação' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(field).toBeVisible();
});

for (const storage of ['available', 'blocked', 'quota', 'blocked and switched'] as const) {
  test('sheet history retry with storage ' + storage, async ({ page, request }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    if (storage.startsWith('blocked')) {
      await page.addInitScript(() => {
        for (const key of ['localStorage', 'sessionStorage']) {
          Object.defineProperty(window, key, { get() { throw new DOMException('Storage disabled', 'SecurityError'); } });
        }
      });
    }
    if (storage === 'quota') {
      await page.addInitScript(() => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
          if (key.startsWith('bifrost:editor-draft:') && value.includes('Última edição')) {
            throw new DOMException('Quota exceeded', 'QuotaExceededError');
          }
          write.call(this, key, value);
        };
      });
    }
    await login(page);
    await page.goto(path + '#sheet');
    const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
    const writes: string[] = [];
    page.on('request', req => {
      if (req.method() === 'PUT' && req.url().endsWith('/character-sheet/draft')) writes.push(req.url());
    });
    await editor.getByRole('button', { name: 'História', exact: true }).click();
    const field = editor.getByLabel(/^Nome do (campo selecionado|atributo)$/);
    await field.fill('Cópia anterior');
    await field.fill('Última edição');
    if (storage !== 'available') await expect(page.getByRole('alert').filter({ hasText: /Salve antes/ })).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    await page.route('**/api/auth/session', route => route.fulfill({ status: 503, json: {} }), { times: 1 });
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    const retry = page.getByRole('button', { name: 'Tentar novamente', exact: true });
    await expect(retry).toBeFocused();
    const recover = page.getByRole('button', { name: 'Recuperar alterações' });
    await expect(editor).toHaveCount(0);
    await expect(recover).toHaveCount(0);
    if (storage === 'blocked and switched') {
      const response = await request.post('http://127.0.0.1:41901/auth/v1/token?grant_type=password',
        { data: { email: 'ayla@example.invalid', password: 'Synthetic-test-2026!' } });
      const { access_token, user } = await response.json();
      await page.route('**/api/auth/session', route => route.fulfill({ json: { access_token, user } }));
      await page.route('**/game-systems/' + system + '/management', route => route.fulfill({ status: 403, json: {} }));
      await retry.press('Enter');
      await expect(page.getByRole('heading', { name: 'Você não pode gerenciar este sistema' })).toBeVisible();
      await expect(recover).toHaveCount(0);
      await expect(editor).toHaveCount(0);
      expect(writes).toEqual([]);
      expect(errors).toEqual([]);
      return;
    }
    await retry.press('Enter');
    await recover.press('Enter');
    await expect(editor.getByRole('button', { name: 'Última edição', exact: true })).toBeEnabled();
    expect(writes).toEqual([]);
    await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
    await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
    await expect(page.getByText(/Salve antes/)).toHaveCount(0);
    await page.reload();
    await expect(editor.getByRole('button', { name: 'Última edição', exact: true })).toBeEnabled();
    await expect(recover).toHaveCount(0);
    expect(writes).toHaveLength(1);
    await page.getByLabel('Abrir conta', { exact: true }).click();
    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await expect(page.getByLabel('E-mail', { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('sheet cached return waits for the same account before offering its draft', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'História', exact: true }).click();
  await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Memória da aba');
  await expect(editor.getByRole('button', { name: 'Memória da aba', exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await expect(editor).toHaveCount(0);
  let hold!: (route: import('@playwright/test').Route) => void;
  const held = new Promise<import('@playwright/test').Route>(resolve => { hold = resolve; });
  await page.route('**/api/auth/session', hold, { times: 1 });
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  const route = await held;
  expect(route.request().postDataJSON().action).toBe('refresh');
  await expect(editor).toHaveCount(0);
  const recover = page.getByRole('button', { name: 'Recuperar alterações' });
  await expect(recover).toHaveCount(0);
  await route.continue();
  await recover.press('Enter');
  await expect(editor.getByRole('button', { name: 'Memória da aba', exact: true })).toBeEnabled();
});

for (const scenario of ['save', 'download', 'history', 'restored page'] as const) {
  test('sheet account change across tabs during ' + scenario, async ({ page, context, request }) => {
    await login(page);
    if (scenario === 'download' || scenario === 'restored page') {
      await page.addInitScript(() => Object.defineProperty(window, 'BroadcastChannel', { value: undefined }));
    }
    await page.goto(path + '#sheet');
    const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
    const other = await context.newPage();
    await other.goto('/dashboard');
    await other.getByLabel('Abrir conta', { exact: true }).click();
    const logout = other.getByRole('button', { name: 'Sair da conta' });
    await expect(logout).toBeVisible();
    const label = 'Edição privada da primeira conta';
    await editor.getByRole('button', { name: 'História', exact: true }).click();
    await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill(label);
    const hasCopy = () => page.evaluate(text => JSON.stringify(sessionStorage).includes(text), label);
    await expect.poll(hasCopy).toBe(true);
    const downloads: string[] = [];
    const writes: string[] = [];
    page.on('download', file => downloads.push(file.suggestedFilename()));
    page.on('request', req => {
      if (req.method() === 'PUT' && req.url().endsWith('/character-sheet/draft')) writes.push(req.url());
    });
    let release: (() => Promise<void>) | undefined;
    if (scenario === 'save' || scenario === 'download') {
      if (scenario === 'download') {
        const url = 'http://127.0.0.1:41901/__qa/sheet';
        const { definition, revision } = (await (await request.post(url, { data: { p_action: 'draft' } })).json()).data;
        const result = await request.post(url, { data: { p_action: 'save_draft', p_payload: { definition, expected_revision: revision } } });
        expect((await result.json()).status).toBe('ok');
        await page.reload();
        await expect(page.getByRole('button', { name: 'Baixar cópia para conferir' })).toBeVisible();
      }
      let hold!: (route: import('@playwright/test').Route) => void;
      const held = new Promise<import('@playwright/test').Route>(resolve => { hold = resolve; });
      await page.route('**/character-sheet/draft', hold, { times: 1 });
      await page.getByRole('button', { name: scenario === 'save' ? 'Salvar rascunho' : 'Baixar cópia para conferir', exact: true }).click();
      const route = await held;
      if (scenario === 'save') {
        const { definition, expected_revision } = route.request().postDataJSON();
        release = () => route.fulfill({ json: { definition, revision: expected_revision + 1 } });
      } else {
        const response = await route.fetch();
        expect(response.ok()).toBe(true);
        release = () => route.fulfill({ response });
      }
    } else {
      await page.reload();
      await expect(page.getByRole('button', { name: 'Recuperar alterações' })).toBeVisible();
      if (scenario === 'history') await page.goto('/termos');
      else {
        await page.evaluate(() => {
          // Simulate a frozen document missing the account notifications.
          window.addEventListener('storage', event => event.stopImmediatePropagation(), { capture: true });
          window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
        });
        await expect(editor).toHaveCount(0);
      }
    }
    await logout.click();
    await other.getByLabel('E-mail', { exact: true }).fill('ayla@example.invalid');
    await other.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
    await other.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(other).toHaveURL(/dashboard/);
    if (scenario === 'history') {
      await page.goBack();
      await expect(page).toHaveURL(/manage#sheet/);
    } else if (scenario === 'restored page') {
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    }
    await expect.poll(hasCopy).toBe(false);
    await release?.();
    await expect(page.getByRole('button', { name: 'Recuperar alterações' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Baixar cópia para conferir' })).toHaveCount(0);
    await expect(page.getByText(label, { exact: true })).toHaveCount(0);
    await expect(page.getByText('Rascunho salvo.', { exact: false })).toHaveCount(0);
    if (scenario === 'history') {
      await page.goForward();
      await expect(page).toHaveURL(/termos/);
      await page.goBack();
      await expect.poll(hasCopy).toBe(false);
    }
    expect(downloads).toEqual([]);
    expect(writes).toHaveLength(scenario === 'save' ? 1 : 0);
    await other.close();
  });
}

for (const scenario of ['renewed', 'expired', 'switched', 'recover renewed', 'recover switched'] as const) {
  test('sheet session owner ' + scenario, async ({ page, request }) => {
    await login(page);
    await page.goto(path + '#sheet');
    const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
    await editor.getByRole('button', { name: 'História', exact: true }).click();
    await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Texto da primeira conta');
    const copies = () => page.evaluate(() => Object.keys(sessionStorage)
      .filter(key => key.startsWith('bifrost:editor-draft:v1:') && key.includes('sheet:'))
      .map(key => sessionStorage.getItem(key)));
    await expect.poll(copies).toHaveLength(1);
    const recover = page.getByRole('button', { name: 'Recuperar alterações' });
    const recovering = scenario.startsWith('recover ');
    if (recovering) {
      await page.reload();
      await expect(recover).toBeVisible();
    }
    const email = scenario.endsWith('switched') ? 'ayla@example.invalid' : 'qa@example.invalid';
    const response = await request.post('http://127.0.0.1:41901/auth/v1/token?grant_type=password',
      { data: { email, password: 'Synthetic-test-2026!' } });
    const { access_token, user } = await response.json();
    const writes: string[] = [];
    page.on('request', req => {
      if (req.method() === 'PUT' && req.url().endsWith('/character-sheet/draft')) writes.push(req.url());
    });
    const later = Date.now() + 3700_000;
    await page.route('**/api/auth/session', route => scenario === 'expired'
      ? route.fulfill({ status: 401, json: {} })
      : route.fulfill({ json: { access_token, user, expires_at: Math.floor(later / 1000) + 3600 } }));
    await page.clock.setFixedTime(later);
    await (recovering ? recover : page.getByRole('button', { name: 'Salvar rascunho', exact: true })).click();
    if (scenario === 'recover renewed') {
      await expect(editor.getByRole('button', { name: 'Texto da primeira conta', exact: true })).toBeEnabled();
      await expect(recover).toHaveCount(0);
      expect(writes).toEqual([]);
      expect(await copies()).toHaveLength(1);
      return;
    }
    if (scenario === 'renewed') {
      await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
      expect(writes).toHaveLength(1);
      await expect(page.getByRole('button', { name: 'Recuperar alterações' })).toHaveCount(0);
    } else {
      if (scenario === 'expired') await expect(page.getByLabel('E-mail', { exact: true })).toBeVisible();
      else await expect(page.getByRole('heading', { name: /Você não pode gerenciar|Acesso à ficha/ })
        .or(editor.getByRole('button', { name: 'História', exact: true }))).toBeVisible();
      expect(writes).toEqual([]);
      await expect(page.getByText('Texto da primeira conta', { exact: true })).toHaveCount(0);
      await expect(page.locator('input[value="Texto da primeira conta"]')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Recuperar alterações' })).toHaveCount(0);
    }
    await expect.poll(copies).toEqual([]);
  });
}

for (const scenario of ['retry', 'newer', 'revoked', 'download denied', 'late response'] as const) {
  test('sheet tab recovery ' + scenario, async ({ page, request }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await login(page);
    await page.goto(path + '#sheet');
    const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
    const field = (name: string) => editor.getByRole('button', { name, exact: true });
    const recover = page.getByRole('button', { name: 'Recuperar alterações' });
    const download = page.getByRole('button', { name: 'Baixar cópia para conferir' });
    const writes: string[] = [];
    const downloads: string[] = [];
    page.on('download', file => downloads.push(file.suggestedFilename()));
    page.on('request', req => {
      if (req.method() !== 'GET' && req.url().includes('/character-sheet/')) writes.push(req.url());
    });
    await field('História').click();
    await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Anotações desta aba');
    await expect(field('Anotações desta aba')).toBeVisible();
    async function advanceRevision() {
      const url = 'http://127.0.0.1:41901/__qa/sheet';
      const { definition, revision } = (await (await request.post(url, { data: { p_action: 'draft' } })).json()).data;
      const fields = definition.steps.flatMap((step: { components: { key: string }[] }) => step.components);
      fields.find((item: { key: string }) => item.key === 'history').label = 'Revisão mais recente';
      const result = await request.post(url, { data: { p_action: 'save_draft', p_payload: { definition, expected_revision: revision } } });
      expect((await result.json()).status).toBe('ok');
    }
    const oldCopy = scenario === 'download denied' || scenario === 'late response';
    if (oldCopy) await advanceRevision();
    await page.reload();
    await expect(oldCopy ? download : recover).toBeVisible();
    if (scenario === 'newer') {
      await advanceRevision();
      await recover.press('Enter');
      await expect(recover).toHaveCount(0);
      await expect(download).toBeVisible();
      await expect(field('Revisão mais recente')).toBeVisible();
      const file = page.waitForEvent('download');
      await download.press('Enter');
      const stream = await (await file).createReadStream();
      let contents = '';
      for await (const chunk of stream) contents += chunk.toString();
      expect(contents).toContain('Anotações desta aba');
      await page.getByRole('button', { name: 'Descartar cópia local' }).click();
      await expect(field('Revisão mais recente')).toBeEnabled();
    } else if (scenario === 'retry') {
      await page.route('**/character-sheet/draft', route => route.fulfill({ status: 503, json: { error: 'Falha temporária' } }), { times: 1 });
      await recover.press('Enter');
      await expect(page.getByText('Falha temporária', { exact: true })).toBeVisible();
      await expect(field('História')).toBeDisabled();
      await recover.press('Enter');
      await expect(field('Anotações desta aba')).toBeEnabled();
      await expect(page.getByText('Falha temporária', { exact: true })).toHaveCount(0);
    } else {
      if (scenario === 'late response') {
        let hold!: (route: import('@playwright/test').Route) => void;
        const held = new Promise<import('@playwright/test').Route>(resolve => { hold = resolve; });
        await page.route('**/character-sheet/draft', hold, { times: 1 });
        await download.press('Enter');
        const route = await held;
        const response = await route.fetch();
        expect(response.ok()).toBe(true);
        await page.route('**/game-systems/' + system + '/management', request => request.fulfill({ status: 403, json: {} }));
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        await expect(page.getByRole('heading', { name: 'Você não pode gerenciar este sistema' })).toBeFocused();
        await route.fulfill({ response });
      } else {
        await page.route('**/character-sheet/draft', route => route.fulfill({ status: 403, json: { error: 'Permissão revogada' } }));
        await (scenario === 'revoked' ? recover : download).press('Enter');
        await expect(page.getByRole('heading', { name: 'Acesso à ficha indisponível' })).toBeFocused();
      }
      await expect(editor).toHaveCount(0);
      await expect(download).toHaveCount(0);
      await expect(recover).toHaveCount(0);
      await page.getByRole('button', { name: 'Voltar aos sistemas', exact: true }).press('Enter');
      await expect(page).toHaveURL('/dashboard');
      expect(downloads).toEqual([]);
    }
    expect(writes).toEqual([]);
  });
}

for (const action of ['save', 'publish', 'restore'] as const) {
  test('sheet concurrent revision during ' + action, async ({ page, context, request }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await login(page);
    await page.goto(path + '#sheet');
    const review = page.getByRole('button', { name: 'Revisar e publicar' });
    const history = page.getByRole('button', { name: 'Histórico de versões' });
    const save = page.getByRole('button', { name: 'Salvar rascunho', exact: true });
    const editor = (tab: Page) => tab.getByRole('region', { name: 'Editor profissional de ficha' });
    const rename = async (tab: Page, label: string) => {
      await editor(tab).getByRole('button', { name: 'História', exact: true }).click();
      await editor(tab).getByLabel(/^Nome do (campo selecionado|atributo)$/).fill(label);
    };
    if (action === 'restore') {
      await review.click();
      await page.getByRole('button', { name: 'Confirmar publicação' }).click();
      await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
      await history.click();
      await page.getByRole('button', { name: 'Restaurar versão 1' }).click();
    } else if (action === 'publish') await review.click();
    else await rename(page, 'Texto desta aba');
    if (action !== 'save') await expect(page.getByRole('button', { name: /^Confirmar/ })).toBeVisible();

    const other = await context.newPage();
    await other.goto(path + '#sheet');
    await rename(other, 'Texto da outra aba');
    await other.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
    await expect(other.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
    await other.close();
    const readDraft = async () => (await (await request.post('http://127.0.0.1:41901/__qa/sheet', { data: { p_action: 'draft' } })).json()).data;
    const latest = await readDraft();
    const writes: string[] = [];
    page.on('request', req => {
      if (req.method() !== 'GET' && req.url().includes('/character-sheet/')) writes.push(req.url());
    });
    await (action === 'save' ? save : page.getByRole('button', { name: /^Confirmar/ })).press('Enter');
    const conflict = page.getByText('Outra edição alterou a ficha.', { exact: true });
    await expect(conflict).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    for (const button of [review, history, save]) await expect(button).toBeDisabled();
    const reload = page.getByRole('button', { name: 'Carregar revisão atual' });
    if (action === 'save') {
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Baixar rascunho desta aba' }).press('Enter');
      const contents = await (await download).createReadStream();
      let text = '';
      for await (const chunk of contents) text += chunk.toString();
      expect(JSON.parse(text).steps.flatMap((step: {components: unknown[]}) => step.components))
        .toContainEqual(expect.objectContaining({ key: 'history', label: 'Texto desta aba' }));
      await page.route('**/character-sheet/draft', route => route.fulfill({ status: 503, json: {error: 'Falha temporária'} }), { times: 1 });
      await reload.press('Enter');
      await expect(page.getByText('Falha temporária', { exact: true })).toBeVisible();
      await expect(editor(page).getByRole('button', { name: 'Texto desta aba', exact: true })).toBeVisible();
    }
    await reload.press('Enter');
    if (action === 'save') {
      await page.getByRole('button', { name: 'Manter cópia local' }).press('Enter');
      await expect(conflict).toBeFocused();
      await expect(editor(page).getByRole('button', { name: 'Texto desta aba', exact: true })).toBeVisible();
      await reload.press('Enter');
      await page.getByRole('button', { name: 'Descartar alterações locais e usar esta revisão' }).press('Enter');
    }
    await expect(page.getByText('Revisão ' + latest.revision + ' carregada.', { exact: false })).toBeFocused();
    await expect(editor(page).getByRole('button', { name: 'Texto da outra aba', exact: true })).toBeVisible();
    await expect(review).toBeEnabled();
    await expect(conflict).toHaveCount(0);
    expect(writes).toHaveLength(1);
    expect(await readDraft()).toEqual(latest);
    if (action === 'save') {
      await editor(page).getByRole('button', { name: 'Texto da outra aba', exact: true }).click();
      await editor(page).getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Texto conciliado');
      const next = page.waitForRequest(req => req.method() === 'PUT' && req.url().endsWith('/character-sheet/draft'));
      await save.press('Enter');
      expect((await next).postDataJSON().expected_revision).toBe(latest.revision);
      await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
    }
    await page.reload();
    await expect(editor(page).getByRole('button', { name: action === 'save' ? 'Texto conciliado' : 'Texto da outra aba', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Descartar cópia local' })).toHaveCount(0);
  });
}

for (const restore of [false, true]) {
  test('sheet impact changes during ' + (restore ? 'restore' : 'publication'), async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await login(page);
    await page.goto(path + '#sheet');
    const review = page.getByRole('button', { name: 'Revisar e publicar' });
    const history = page.getByRole('button', { name: 'Histórico de versões' });
    if (restore) {
      await review.click();
      await page.getByRole('button', { name: 'Confirmar publicação' }).click();
      await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
    }
    const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
    await editor.getByRole('button', { name: 'História', exact: true }).click();
    await editor.getByLabel(/^Nome do (campo selecionado|atributo)$/).fill('Memórias locais');
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
    const issues = ['1', '2'].map(id => ({ key: 'history', reason: 'used_type_changed', character_id: 'd5000000-0000-4000-8000-00000000000' + id }));
    let attempts = 0;
    await page.route('**/character-sheet/' + (restore ? 'versions/*/restore' : 'publish'), route => {
      attempts++;
      return route.fulfill({ status: 409, json: { error: 'Impacto alterado', impact: { compatible: false, existing_characters: 2, issues } } });
    });
    if (restore) {
      await history.click();
      await page.getByRole('button', { name: 'Restaurar versão 1' }).click();
    } else await review.click();
    const dialog = page.getByRole('dialog', { name: restore ? 'Restaurar versão da ficha' : 'Impacto da publicação' });
    await dialog.getByRole('button', { name: /^Confirmar/ }).press('Enter');
    await expect(dialog.getByRole('alert')).toContainText(restore ? 'Restauração bloqueada' : 'Publicação bloqueada');
    await expect(dialog.getByRole('alert')).toBeFocused();
    await expect(dialog.getByRole('listitem')).toHaveCount(1);
    await expect(dialog.getByRole('listitem')).toContainText('2 personagens');
    await expect(dialog.getByRole('button', { name: /^Confirmar/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(restore ? history : review).toBeFocused();
    await page.reload();
    await expect(editor.getByRole('button', { name: 'Memórias locais', exact: true })).toBeVisible();
    expect(attempts).toBe(1);
  });
}

for (const fallback of [false, true]) test('ORG-09 creation history ' + (fallback ? 'fallback' : 'native'), async ({ page }) => {
  if (fallback) await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined, configurable: true }));
  await page.setViewportSize({ width: fallback ? 360 : 1440, height: 850 });
  await login(page);
  await page.getByRole('button', { name: 'Criar novo sistema', exact: true }).click();
  const name = page.getByLabel('Nome do sistema');
  await name.fill('Rascunho de campanha');
  const dialog = page.getByRole('dialog', { name: 'Descartar alterações?' });
  await page.evaluate(() => history.back());
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/systems\/new$/);
  await dialog.getByText('Continuar editando').click();
  await expect(name).toHaveValue('Rascunho de campanha');
  await page.evaluate(() => history.back());
  await dialog.getByText('Descartar e sair').click();
  await expect(page).toHaveURL(/dashboard$/);
  await page.evaluate(() => history.forward());
  await expect(name).toHaveValue('');
});

test('ORG-09 creation header protects logout and keeps the chosen destination', async ({ page }) => {
  await login(page);
  await page.goto('/dashboard/systems/new');
  const name = page.getByLabel('Nome do sistema');
  await name.fill('Aurora');
  const dialog = page.getByRole('dialog', { name: 'Descartar alterações?' });
  await page.getByRole('link', { name: 'Bifrost RPG início' }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(name).toHaveValue('Aurora');
  await page.getByLabel('Abrir conta', { exact: true }).click();
  await page.getByRole('button', { name: 'Sair da conta' }).click();
  await dialog.getByText('Continuar editando').click();
  await expect(name).toHaveValue('Aurora');
  const profile = page.getByRole('link', { name: /Meu perfil/ });
  if (!await profile.isVisible()) await page.getByLabel('Abrir conta', { exact: true }).click();
  await profile.click();
  await dialog.getByText('Descartar e sair').click();
  await expect(page).toHaveURL(/\/profile$/);
});

test('creation recovery keeps system fields and retries only the cover', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 850 });
  await login(page);
  let creates = 0, uploads = 0;
  await page.route('**/api/v1/game-systems', route => {
    if (route.request().method() !== 'POST') return route.continue();
    creates++;
    return route.fulfill({ json: { system: { id: system, is_public: true } } });
  });
  await page.route('**/storage/v1/object/game-system-covers/**', route => {
    if (route.request().method() === 'POST') uploads++;
    return route.fulfill({ status: 503, json: { message: 'Falha na capa' } });
  });
  await page.goto('/dashboard/systems/new');
  const name = page.getByLabel('Nome do sistema');
  await name.fill('Terras altas');
  await page.getByRole('link', { name: /Voltar aos sistemas/ }).click();
  await page.getByRole('button', { name: 'Continuar editando' }).click();
  await expect(name).toHaveValue('Terras altas');
  const next = page.getByRole('button', { name: /Continuar para ficha/ });
  await next.click();
  await expect(page.getByRole('heading', { name: 'Como são os personagens?' })).toBeFocused();
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await expect(name).toHaveValue('Terras altas');
  await page.locator('input[type=file]').first().setInputFiles({
    name: 'capa.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'),
  });
  await next.click();
  await page.getByRole('button', { name: 'Criar sistema', exact: true }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'Sistema criado. Falha na capa' });
  await expect(alert).toBeFocused();
  await page.getByRole('button', { name: 'Tentar salvar imagem novamente' }).click();
  await expect.poll(() => uploads).toBe(2);
  await page.getByRole('button', { name: 'Continuar sem imagem' }).click();
  await expect(page).toHaveURL(new RegExp(path + '#localities$'));
  expect(creates).toBe(1);
});

for (const reason of ['submit', 'cancel', 'focus']) test('ORG-09 character access revoked on ' + reason, async ({ page }) => {
  await login(page);
  await page.goto('/systems/' + system + '/characters');
  const open = page.getByRole('button', { name: 'Criar novo personagem', exact: true });
  await open.click();
  const name = page.getByPlaceholder('Como seu personagem se chama?');
  await name.fill('Aurora');
  let denied = true;
  let writes = 0;
  await page.route('**/api/v1/game-systems/' + system + '/characters', route => {
    if (route.request().method() === 'POST') writes++;
    return denied ? route.fulfill({ status: 403, json: { error: 'Acesso revogado' } }) : route.continue();
  });
  if (reason === 'submit') await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  if (reason === 'focus') await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  if (reason === 'cancel') {
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await page.getByRole('button', { name: 'Descartar e sair' }).click();
  }
  await expect(page.getByRole('button', { name: 'Tentar novamente', exact: true })).toBeVisible({ timeout: 3000 });
  await expect(name).toHaveCount(0);
  await expect(open).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Entrar com/ })).toHaveCount(0);
  denied = false;
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(open).toBeFocused();
  expect(writes).toBe(reason === 'submit' ? 1 : 0);
});

test('creation recovery focuses character errors and protects cancellation', async ({ page }) => {
  await login(page);
  await page.goto('/systems/' + system + '/characters');
  const open = page.getByRole('button', { name: 'Criar novo personagem', exact: true });
  await open.click();
  const name = page.getByPlaceholder('Como seu personagem se chama?');
  const submit = page.getByRole('button', { name: 'Criar personagem', exact: true });
  await submit.click();
  await expect(name).toBeFocused();
  await name.fill('Aurora');
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(name).toHaveValue('Aurora');
  await page.route('**/api/v1/game-systems/' + system + '/characters', route =>
    route.fulfill({ status: 409, json: { error: 'Nome indisponível' } }), { times: 1 });
  await submit.click();
  await expect(page.getByRole('alert').filter({ hasText: 'Nome indisponível' })).toBeFocused();
  await expect(name).toHaveValue('Aurora');
  await name.fill('Aurora do Norte');
  await submit.click();
  await expect(page.getByRole('button', { name: 'Entrar com Aurora do Norte' })).toBeVisible();
  await open.click();
  await name.fill('Descartar');
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.getByRole('button', { name: 'Descartar e sair' }).click();
  await expect(open).toBeFocused();
});
