import {test,expect,type Page} from '@playwright/test';
const system='d2000000-0000-4000-8000-000000000001',path=`/dashboard/systems/${system}/manage`;
async function login(page:Page){await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill('qa@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('Synthetic-test-2026!');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page).toHaveURL(/dashboard/);}
test.beforeEach(async({request})=>{expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);});

test('applies a published maximum formula to the character resource', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Número', exact: true }).click();
  await editor.getByLabel('Nome do campo selecionado').fill('Nível');
  const levelKey = await editor.locator('.sheet-properties p').filter({ hasText: 'Chave estável:' }).locator('code').innerText();
  await editor.getByText('Recursos da ficha', { exact: true }).click();
  await editor.getByRole('button', { name: 'Adicionar recurso' }).click();
  await editor.getByLabel('Nome do recurso').fill('Fôlego');
  const formula = editor.getByLabel('Fórmula do máximo', { exact: true });
  await formula.fill(`${levelKey} +`);
  await expect(page.getByRole('button', { name: 'Revisar e publicar' })).toBeDisabled();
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
  await expect(resources.getByText('6 / 6', { exact: true })).toBeVisible();
  const value = resources.getByRole('spinbutton', { name: 'Valor de Fôlego' });
  await expect(value).toHaveAttribute('max', '6');
  await value.fill('7');
  await expect(resources.getByRole('button', { name: 'Salvar Fôlego' })).toBeDisabled();
});

test('publishes a resource formula and recalculates it when spending, recovering and editing', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByText('Recursos da ficha', { exact: true }).click();
  await editor.getByRole('button', { name: 'Adicionar recurso' }).click();
  await editor.getByLabel('Nome do recurso').fill('Energia');
  await editor.getByLabel('Mínimo').fill('2');
  await editor.getByLabel('Valor inicial').fill('5');
  await editor.getByLabel('Custo por uso').fill('3');
  await editor.getByRole('combobox', { name: 'Recuperação', exact: true }).selectOption('fixed');
  await editor.getByLabel('Quantidade recuperada').fill('5');
  await editor.getByRole('button', { name: 'Número', exact: true }).click();
  await editor.getByLabel('Nome do campo selecionado').fill('Total de energia');
  const reference = editor.getByRole('combobox', { name: 'Referência de recurso' });
  await reference.selectOption({ label: 'Valor atual de Energia' });
  const current = await reference.inputValue();
  await reference.selectOption({ label: 'Máximo de Energia' });
  const maximum = await reference.inputValue();
  await editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true }).fill(`${current} + ${maximum}`);
  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  await expect(page.getByRole('dialog', { name: 'Prévia e teste da ficha' })
    .getByRole('spinbutton', { name: 'Total de energia' })).toHaveValue('15');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação' }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();

  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Heroína de teste');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Heroína de teste' }).click();
  await expect(page).toHaveURL(/\/home\//);
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();

  const dialog = page.getByRole('dialog', { name: 'Ficha do personagem' });
  const resources = dialog.getByRole('region', { name: 'Recursos do personagem' });
  const total = dialog.locator('.character-record-field').filter({ has: page.getByRole('heading', { name: 'Total de energia', exact: true }) });
  await expect(resources.getByText('5 / 10', { exact: true })).toBeVisible();
  await expect(total.getByText('15', { exact: true })).toBeVisible();
  const spend = resources.getByRole('button', { name: 'Consumir 3 de Energia' });
  const recover = resources.getByRole('button', { name: 'Recuperar Energia' });
  await spend.click();
  await expect(resources.getByText('2 / 10', { exact: true })).toBeVisible();
  await expect(total.getByText('12', { exact: true })).toBeVisible();
  await expect(spend).toBeDisabled();
  await recover.click();
  await expect(resources.getByText('7 / 10', { exact: true })).toBeVisible();
  await expect(total.getByText('17', { exact: true })).toBeVisible();
  await recover.click();
  await expect(resources.getByText('10 / 10', { exact: true })).toBeVisible();
  await expect(recover).toBeDisabled();
  await resources.getByRole('spinbutton', { name: 'Valor de Energia' }).fill('7');
  await resources.getByRole('button', { name: 'Salvar Energia' }).click();
  await expect(resources.getByText('7 / 10', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await expect(resources.getByText('7 / 10', { exact: true })).toBeVisible();
  await expect(total.getByText('17', { exact: true })).toBeVisible();
});

test('builds and publishes a formula using an option reference from the editor', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const fieldName = editor.getByLabel('Nome do campo selecionado', { exact: true });
  await editor.getByRole('button', { name: 'Lista de opções', exact: true }).click();
  await fieldName.fill('Origem');
  await editor.getByRole('button', { name: 'Número', exact: true }).click();
  await fieldName.fill('Bônus');
  const reference = editor.getByRole('combobox', { name: 'Referência de opção' });
  await reference.selectOption({ label: 'Opção 1' });
  const selection = await reference.inputValue();
  await expect(editor.locator('.sheet-properties code').filter({ hasText: 'selected(' })).toHaveText(selection);
  const formula = editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true });
  await formula.fill(selection);

  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  const preview = page.getByRole('dialog', { name: 'Prévia e teste da ficha' });
  const bonus = preview.getByRole('spinbutton', { name: 'Bônus' });
  const origin = preview.getByRole('combobox', { name: 'Origem' });
  await expect(bonus).toHaveValue('0');
  await origin.selectOption({ label: 'Opção 1' });
  await expect(bonus).toHaveValue('1');
  await origin.selectOption({ label: 'Opção 2' });
  await expect(bonus).toHaveValue('0');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação', exact: true }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
  await page.reload();
  await editor.getByRole('button', { name: 'Bônus', exact: true }).click();
  await expect(formula).toHaveValue(selection);
});

test('previews a conditional formula and preserves it after publishing and reloading', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const addNumber = editor.getByRole('button', { name: 'Número', exact: true });
  const fieldName = editor.getByLabel('Nome do campo selecionado', { exact: true });
  await addNumber.click();
  await fieldName.fill('Entrada');
  const key = await editor.locator('.sheet-properties p').filter({ hasText: 'Chave estável:' }).locator('code').innerText();
  await addNumber.click();
  await fieldName.fill('Resultado');
  const formula = editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true });
  await formula.fill(`if(${key} >= 3, ${key} * 2, 0)`);

  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  const preview = page.getByRole('dialog', { name: 'Prévia e teste da ficha' });
  const result = preview.getByRole('spinbutton', { name: 'Resultado' });
  await preview.getByRole('spinbutton', { name: 'Entrada' }).fill('3');
  await expect(result).toHaveValue('6');
  await expect(result).toBeDisabled();
  await preview.getByRole('spinbutton', { name: 'Entrada' }).fill('2');
  await expect(result).toHaveValue('0');
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();

  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(page.getByText('Rascunho salvo.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Revisar e publicar' }).click();
  await page.getByRole('button', { name: 'Confirmar publicação', exact: true }).click();
  await expect(page.getByText('Nova versão publicada.', { exact: false })).toBeVisible();
  await page.reload();
  await editor.getByRole('button', { name: 'Resultado', exact: true }).click();
  await expect(formula).toHaveValue(`if((${key} >= 3), (${key} * 2), 0)`);
});
test('publishes a progression formula and updates the character sheet after claiming XP', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  await editor.getByRole('button', { name: 'Número', exact: true }).click();
  await editor.getByLabel('Nome do campo selecionado').fill('Bônus de progressão');
  const formula = editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true });
  await formula.fill('progression_level(2)');
  await expect(page.getByRole('button', { name: 'Revisar e publicar' })).toBeDisabled();
  await formula.fill('progression_level() * 10 + progression_xp()');
  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  await expect(page.getByRole('dialog', { name: 'Prévia e teste da ficha' })
    .getByRole('spinbutton', { name: 'Bônus de progressão' })).toHaveValue('10');
  await page.keyboard.press('Escape');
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
  await expect(field.getByText('10', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Recompensa diária', exact: true }).click();
  const rewards = page.getByRole('dialog', { name: 'Recompensa de login diário' });
  await rewards.getByRole('combobox', { name: 'Personagem que receberá a recompensa' }).selectOption({ label: 'Herói da progressão' });
  await rewards.getByRole('button', { name: 'Resgatar recompensa' }).click();
  await expect(rewards.getByText(/\+150 XP/)).toBeVisible();
  await rewards.getByRole('button', { name: 'Fechar login diário' }).click();
  await page.getByRole('button', { name: 'Abrir ficha', exact: true }).first().click();
  await expect(field.getByText('170', { exact: true })).toBeVisible();
});

test('publishes a modifier formula and displays the base and effective attribute independently', async ({ page }) => {
  await login(page);
  await page.goto(path + '#sheet');
  const editor = page.getByRole('region', { name: 'Editor profissional de ficha' });
  const addNumber = editor.getByRole('button', { name: 'Número', exact: true });
  const selectedName = editor.getByLabel('Nome do campo selecionado');
  await addNumber.click();
  await selectedName.fill('Força');
  await editor.getByLabel('Valor inicial', { exact: true }).filter({ visible: true }).fill('10');
  const target = await editor.locator('.sheet-properties p').filter({ hasText: 'Chave estável:' }).locator('code').innerText();
  await editor.getByText('Modificadores da ficha', { exact: true }).click();
  await editor.getByRole('button', { name: 'Adicionar modificador' }).click();
  await editor.getByLabel('Nome do modificador').fill('Treino');
  await editor.getByRole('spinbutton', { name: 'Ajuste', exact: true }).fill('3');
  const modifier = await editor.getByRole('group', { name: 'Treino', exact: true }).locator('code').innerText();
  await addNumber.click();
  await selectedName.fill('Impacto');
  await editor.getByLabel('Fórmula', { exact: true }).filter({ visible: true }).fill(`effective(${target}) + ${modifier}`);
  await editor.getByRole('button', { name: 'Prévia e teste' }).click();
  const preview = page.getByRole('dialog', { name: 'Prévia e teste da ficha' });
  await expect(preview.getByRole('spinbutton', { name: 'Força' })).toHaveValue('10');
  await expect(preview.getByRole('spinbutton', { name: 'Impacto' })).toHaveValue('16');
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
  const addNumber = editor.getByRole('button', { name: 'Número', exact: true });
  await addNumber.click();
  await editor.getByLabel('Nome do campo selecionado').fill('Força');
  await editor.getByLabel('Valor inicial', { exact: true }).filter({ visible: true }).fill('10');
  const target = await editor.locator('.sheet-properties p').filter({ hasText: 'Chave estável:' }).locator('code').innerText();
  await editor.getByText('Efeitos e condições da ficha', { exact: true }).click();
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
  await addNumber.click();
  await editor.getByLabel('Nome do campo selecionado').fill('Impacto');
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

test('progression simulator and publication use the scoped application API',async({page})=>{await login(page);await page.goto(path+'#game');await page.getByLabel('XP de teste').fill('250');await page.getByRole('button',{name:'Simular progressão'}).click();await expect(page.getByRole('heading',{name:'Nível 3',exact:true})).toBeVisible();await page.getByLabel('Custo por nível').fill('200');const published=page.waitForResponse(r=>r.url().includes('/progression/publish')&&r.request().method()==='POST');await page.getByRole('button',{name:'Publicar para novos personagens'}).click();expect((await published).ok()).toBe(true);await expect(page.getByLabel('Custo por nível')).toHaveValue('200');});
test('catalog duplicates and archives while list and economy stay navigable',async({page})=>{await login(page);await page.goto(path+'#store');await page.getByRole('button',{name:'Duplicar Poção sintética',exact:true}).click();await expect(page.getByRole('button',{name:'Duplicar Poção sintética (cópia)',exact:true})).toBeVisible();await page.getByRole('button',{name:'Listagem administrativa'}).click();await expect(page.getByRole('table')).toContainText('Poção sintética (cópia)');await page.getByRole('button',{name:'Arquivar Poção sintética',exact:true}).click();await page.getByRole('button',{name:'Confirmar alteração',exact:true}).click();await page.getByLabel('Situação dos itens').selectOption('archived');await expect(page.getByRole('table')).toContainText('Arquivado');await page.getByRole('button',{name:'Economia',exact:true}).click();await expect(page.getByRole('heading',{name:'Histórico de transações'})).toBeVisible();});
for(const width of [360,768,1440])test(`sheet draft, publish, history and restore at ${width}px`,async({page})=>{await page.setViewportSize({width,height:1000});await login(page);await page.goto(path+'#sheet');const editor=page.getByRole('region',{name:'Editor profissional de ficha'});await expect(editor).toBeVisible();if(width<768)await editor.getByRole('button',{name:'Ficha',exact:true}).click();await editor.getByRole('button',{name:'História',exact:true}).click();await editor.getByLabel('Nome do campo selecionado',{exact:true}).fill('História revisada');await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click();await expect(page.getByText('Rascunho salvo.',{exact:false})).toBeVisible();await page.getByRole('button',{name:'Revisar e publicar'}).click();await expect(page.getByRole('dialog')).toContainText('personagens existentes');await page.getByRole('button',{name:'Confirmar publicação',exact:true}).click();await expect(page.getByText('Nova versão publicada.',{exact:false})).toBeVisible();await page.getByRole('button',{name:'Restaurar versão 1',exact:true}).click();await page.getByRole('button',{name:'Confirmar restauração'}).click();await expect(page.getByText('Versão 3 ·',{exact:false})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);await page.screenshot({path:`.test-tools/phase3-sheet-${width}.png`,fullPage:true});});
test('removing a used field shows impact and blocks publication',async({page})=>{await login(page);await page.goto(path+'#sheet');const editor=page.getByRole('region',{name:'Editor profissional de ficha'});await editor.getByRole('button',{name:'História',exact:true}).click();await editor.getByRole('button',{name:'Remover campo'}).click();await page.getByRole('button',{name:'Revisar e publicar'}).click();await expect(page.getByRole('dialog')).toContainText('Publicação bloqueada');await expect(page.getByRole('button',{name:'Confirmar publicação',exact:true})).toHaveCount(0);});
