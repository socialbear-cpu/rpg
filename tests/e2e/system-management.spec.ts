import { test, expect, type Page } from '@playwright/test';
const ownerId='d2000000-0000-4000-8000-000000000001';
const path=`/dashboard/systems/${ownerId}/manage`;
async function login(page:Page){
 await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill('qa@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('Synthetic-test-2026!');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page).toHaveURL(/dashboard/);
}
async function openIdentity(page:Page){
 await expect(page.getByLabel('Nome do sistema',{exact:true})).toBeVisible();
}
test.beforeEach(async({request})=>{const response=await request.post('http://127.0.0.1:41901/__qa/administration/reset');expect(response.ok()).toBe(true);});
test('hash navigation, reload, back and forward use the selected section',async({page})=>{
 await login(page);await page.goto(path+'#settings');await expect(page.getByRole('heading',{name:'Configurações',exact:true})).toBeVisible();
 const icons = page.getByRole('navigation', { name: 'Seções de gerenciamento' }).locator('svg use');
 await expect(icons).toHaveCount(10);
 await expect.poll(() => icons.evaluateAll(elements => elements.every(element => (element as SVGUseElement).getBBox().width > 0))).toBe(true);
 await page.getByRole('button',{name:'Comunidade',exact:true}).click();await expect(page).toHaveURL(/#community$/);await page.reload();await expect(page.getByRole('heading',{name:'Mural',level:1,exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Visão geral',exact:true}).click();await page.goBack();await expect(page.getByRole('heading',{name:'Mural',level:1,exact:true})).toBeVisible();await page.goForward();await openIdentity(page);await expect(page.getByLabel('Nome do sistema',{exact:true})).toBeVisible();
});
test('Codex opens a specific topic and keeps the shared app shell', async ({page}) => {
 await login(page);
 await page.goto(path);
 await expect(page.getByRole('banner').getByRole('link', {name:'Início',exact:true})).toBeVisible();
 await expect(page.getByRole('contentinfo').getByRole('link', {name:'Privacidade'})).toBeVisible();
 const search = page.getByRole('searchbox', {name:'Buscar no Códice'});
 await search.fill('auditoria');
 await search.press('Enter');
 await expect(page).toHaveURL(/#settings\/audit$/);
 await expect(page.getByRole('button', {name:'Auditoria', exact:true})).toHaveAttribute('aria-current', 'location');
 await expect(page.getByRole('heading', {name:'Auditoria administrativa'})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button', {name:'Auditoria', exact:true})).toHaveAttribute('aria-current', 'location');
});
test('pending changes survive failed saves, browser back, and staying',async({page})=>{
 await login(page);await page.goto(path+'#community');await page.getByRole('button',{name:'Visão geral',exact:true}).click();await openIdentity(page);
 await page.getByLabel('Nome do sistema',{exact:true}).fill('Rascunho preservado');
 await page.evaluate(()=>history.back());await expect(page.getByRole('dialog',{name:'Alterações não salvas'})).toBeVisible();await expect(page).toHaveURL(/#overview$/);
 await page.getByRole('button',{name:'Permanecer na página'}).click();await expect(page.getByLabel('Nome do sistema',{exact:true})).toHaveValue('Rascunho preservado');
 await page.evaluate(()=>{location.hash='#events';});await expect(page.getByRole('dialog',{name:'Alterações não salvas'})).toBeVisible();await expect(page).toHaveURL(/#overview$/);await page.getByRole('button',{name:'Permanecer na página'}).click();
 await page.route(`**/api/v1/game-systems/${ownerId}`,route=>route.request().method()==='PUT'?route.fulfill({status:500,json:{error:'Falha de teste'}}):route.continue());
 await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByRole('button',{name:'Salvar e continuar'}).click();await expect(page.getByRole('dialog',{name:'Alterações não salvas'})).toBeVisible();
 await page.getByRole('button',{name:'Permanecer na página'}).click();await expect(page.getByLabel('Nome do sistema',{exact:true})).toHaveValue('Rascunho preservado');
 await page.getByRole('button',{name:'Comunidade',exact:true}).click();await page.getByRole('button',{name:'Descartar alterações'}).click();await expect(page).toHaveURL(/#community$/);
});
test('protects leaving the management route and preserves forward history',async({page})=>{
 await login(page);await page.getByRole('button',{name:'Gerenciar Órbita de Aço',exact:true}).click();await openIdentity(page);await expect(page.getByLabel('Nome do sistema',{exact:true})).toBeVisible();await page.getByLabel('Nome do sistema',{exact:true}).fill('Não perder');
 await expect(page.getByText('Alterações não salvas. Salve antes de trocar de seção.')).toBeVisible();
 await page.evaluate(()=>history.back());await expect(page.getByRole('dialog',{name:'Alterações não salvas'})).toBeVisible();await page.getByRole('button',{name:'Permanecer na página'}).click();await expect(page.getByLabel('Nome do sistema',{exact:true})).toHaveValue('Não perder');
 await page.evaluate(()=>history.back());await expect(page.getByRole('dialog',{name:'Alterações não salvas'})).toBeVisible();await page.getByRole('button',{name:'Descartar alterações'}).click();await expect(page).toHaveURL(/\/dashboard$/);
 await page.goForward();await expect(page).toHaveURL(/manage#overview$/);await openIdentity(page);await expect(page.getByLabel('Nome do sistema',{exact:true})).toBeVisible();
 await page.getByLabel('Nome do sistema',{exact:true}).fill('Proteger saída');await page.getByLabel('Abrir conta',{exact:true}).click();await page.getByRole('button',{name:'Sair da conta',exact:true}).click();await expect(page.getByRole('dialog',{name:'Alterações não salvas'})).toBeVisible();await page.getByRole('button',{name:'Permanecer na página'}).click();await expect(page.getByLabel('Nome do sistema',{exact:true})).toHaveValue('Proteger saída');
});
test('denies a player and limits a moderator to localities',async({page})=>{
 await login(page);await page.goto('/dashboard/systems/d2000000-0000-4000-8000-000000000002/manage');await expect(page.getByRole('heading',{name:'Você não pode gerenciar este sistema'})).toBeVisible();
 await page.goto('/dashboard/systems/d2000000-0000-4000-8000-000000000003/manage#settings');await expect(page).toHaveURL(/#localities$/);await expect(page.getByRole('button',{name:'Configurações',exact:true})).toHaveCount(0);
});
for(const width of [360,768,1440])test(`management layout and dialog at ${width}px`,async({page},testInfo)=>{
 await page.setViewportSize({width,height:900});await login(page);await page.goto(path+'#overview');await openIdentity(page);await expect(page.getByLabel('Nome do sistema',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:testInfo.outputPath('overview.png'),fullPage:true});
 await page.getByLabel('Nome do sistema',{exact:true}).fill('Alterado');await page.getByRole('button',{name:'Comunidade',exact:true}).click();
 await expect(page.getByRole('complementary',{name:'Prévia da apresentação'})).toContainText('Alterado');
 await expect(page.getByRole('dialog',{name:'Alterações não salvas'})).toBeVisible();await expect(page.getByRole('button',{name:'Permanecer na página'})).toBeFocused();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:testInfo.outputPath('unsaved.png'),fullPage:true});
 await page.keyboard.press('Escape');await expect(page.getByRole('dialog',{name:'Alterações não salvas'})).not.toBeVisible();
});

test('phase 2 overview shows real counts, pending setup and shortcuts',async({page})=>{
 await login(page);await page.goto(path+'#overview');
 await expect(page.locator('.admin-counts > div').filter({hasText:'Membros'}).locator('dd')).toHaveText('2');
 await expect(page.locator('.admin-counts > div').filter({hasText:'Personagens'}).locator('dd')).toHaveText('1');
 await expect(page.locator('.admin-counts > div').filter({hasText:'Chats'}).locator('dd')).toHaveText('3');
 await expect(page.getByText('Agende um evento.',{exact:true})).toBeVisible();
 await expect(page.getByLabel('Nome do sistema',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Abrir Pessoas',exact:true}).click();await expect(page).toHaveURL(/#people$/);await expect(page.getByRole('heading',{name:'Ayla',exact:true})).toBeVisible();
});

test('phase 2 localities filter and create through the real API',async({page})=>{
 await login(page);await page.goto(path+'#localities');
 await page.getByLabel('Tipo',{exact:true}).selectOption('arena');await page.getByLabel('Vagas',{exact:true}).selectOption('full');
 await expect(page.locator('.admin-list > li')).toHaveCount(1);await expect(page.getByRole('button',{name:'Editar Arena sintética',exact:true})).toBeVisible();
 await page.getByLabel('Tipo',{exact:true}).selectOption('');await page.getByLabel('Vagas',{exact:true}).selectOption('');
 await page.getByRole('button',{name:'Criar chat',exact:true}).click();const dialog=page.getByRole('region',{name:'Criar chat',exact:true});await expect(dialog).toBeVisible();
 await dialog.getByLabel('Nome',{exact:true}).fill('Jardim criado no navegador');await dialog.getByLabel('Tipo',{exact:true}).selectOption('locality');
 const saved=page.waitForResponse(response=>response.url().endsWith('/administration/locations')&&response.request().method()==='POST');
 await dialog.getByRole('button',{name:'Salvar chat',exact:true}).click();expect((await saved).status()).toBe(200);await expect(dialog).not.toBeVisible();
 await page.getByLabel('Buscar chat',{exact:true}).fill('Jardim criado');await expect(page.locator('.admin-list > li')).toHaveCount(1);await expect(page.getByRole('button',{name:'Editar Jardim criado no navegador',exact:true})).toBeVisible();
});

test('phase 2 locality editor retains failed changes, saves and archives with confirmation',async({page})=>{
 await login(page);await page.goto(path+'#localities');await page.getByRole('button',{name:'Editar Bosque sintético',exact:true}).click();
 const dialog=page.getByRole('region',{name:'Editar chat',exact:true});await dialog.getByLabel('Nome',{exact:true}).fill('Bosque revisado');
 const endpoint=`**/api/v1/owner/game-systems/${ownerId}/administration/locations/d3000000-0000-4000-8000-000000000001`;
 await page.route(endpoint,route=>route.request().method()==='PUT'?route.fulfill({status:500,json:{error:'Falha sintética ao salvar'}}):route.continue());
 await dialog.getByRole('button',{name:'Salvar chat',exact:true}).click();await expect(dialog.getByText('Falha sintética ao salvar',{exact:true})).toBeFocused();await expect(dialog.getByLabel('Nome',{exact:true})).toHaveValue('Bosque revisado');
 await page.unroute(endpoint);await dialog.getByRole('button',{name:'Salvar chat',exact:true}).click();await expect(dialog.getByText('Chat salvo.',{exact:true})).toBeVisible();
 await dialog.getByRole('button',{name:'Arquivar chat',exact:true}).click();const confirmation=dialog.getByRole('alertdialog',{name:'Confirmar administração'});await expect(confirmation).toBeVisible();await expect(confirmation.getByText('O histórico será preservado.',{exact:true})).toBeVisible();
 const archived=page.waitForResponse(response=>response.url().endsWith('/archive')&&response.request().method()==='POST');await confirmation.getByRole('button',{name:'Confirmar ação',exact:true}).click();expect((await archived).status()).toBe(200);
 await expect(dialog.getByRole('button',{name:'Restaurar chat',exact:true})).toBeVisible();await dialog.getByRole('button',{name:'Fechar',exact:true}).click();
 await page.getByLabel('Situação',{exact:true}).selectOption('archived');await expect(page.locator('.admin-list > li')).toHaveCount(1);await expect(page.getByRole('button',{name:'Editar Bosque revisado',exact:true})).toBeVisible();
});

test('phase 2 people search characters and confirm a local suspension',async({page})=>{
 await login(page);await page.goto(path+'#people');const people=page.locator('.admin-people');
 await expect(people.getByText('Owner protegido',{exact:true})).toBeVisible();await people.getByLabel('Buscar usuário ou personagem',{exact:true}).fill('Luna');await expect(people.locator('article')).toHaveCount(1);
 await people.getByRole('button',{name:'Suspender',exact:true}).click();const confirmation=page.getByRole('dialog',{name:'Suspender Ayla',exact:true});await expect(confirmation).toBeVisible();
 await expect(confirmation.getByText(/Personagens, inventários e histórico serão preservados/)).toBeVisible();
 const suspended=page.waitForResponse(response=>response.url().endsWith('/members/d4000000-0000-4000-8000-000000000001/status')&&response.request().method()==='PUT');await confirmation.getByRole('button',{name:'Confirmar',exact:true}).click();expect((await suspended).status()).toBe(200);
 await expect(confirmation).not.toBeVisible();await expect(people.getByRole('button',{name:'Reativar',exact:true})).toBeVisible();await expect(people.locator('article').getByText('Suspenso',{exact:true})).toBeVisible();
 await people.getByRole('button',{name:'Histórico',exact:true}).click();await expect(page.getByRole('dialog',{name:'Histórico de Ayla',exact:true}).getByText('Suspendeu um membro',{exact:false})).toBeVisible();
});

test('phase 2 keyboard ordering persists the full order through the API',async({page})=>{
 await login(page);await page.goto(path+'#localities');await page.getByRole('button',{name:'Organizar ordem',exact:true}).click();
 const down=page.getByRole('button',{name:'Mover Bosque sintético para baixo',exact:true});await down.focus();await page.keyboard.press('Enter');
 await expect(page.locator('.admin-list > li').first()).toContainText('Arena sintética');
 const saved=page.waitForResponse(response=>response.url().endsWith('/locations/order')&&response.request().method()==='PUT');const save=page.getByRole('button',{name:'Salvar ordem',exact:true});await save.focus();await page.keyboard.press('Enter');
 const response=await saved;expect(response.status()).toBe(200);expect(response.request().postDataJSON().ids).toEqual(['d3000000-0000-4000-8000-000000000002','d3000000-0000-4000-8000-000000000001','d3000000-0000-4000-8000-000000000003']);
 await page.reload();await expect(page.locator('.admin-list > li').first()).toContainText('Arena sintética');
});

test('legacy owner link opens chat management without choosing a character',async({page})=>{
 await login(page);
 await page.goto('/systems/'+ownerId+'/master');
 await expect(page).toHaveURL(path+'#localities');
 await expect(page.getByRole('heading',{name:'Chat',exact:true,level:1})).toBeVisible();
 await expect(page.getByText('Modo Mestre',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Jogar com personagem'})).toBeVisible();
});

test('installable manifest and offline fallback leave private pages uncached',async({page,context})=>{
 await page.goto('/');
 await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href','/manifest.webmanifest');
 expect(await page.evaluate(async()=> (await (await fetch('/manifest.webmanifest')).json()).display)).toBe('standalone');
 await page.evaluate(async()=>{await navigator.serviceWorker.ready});
 await page.reload();
 await context.setOffline(true);
 try {
   await page.goto('/dashboard');
   await expect(page.getByText(/Você está sem conexão/)).toBeVisible();
 } finally { await context.setOffline(false); }
});

test('Codex groups preserve original anchors and history', async ({page}) => {
  await login(page);
  await page.goto(path+'#people');
  const sidebar = page.locator('.system-management-sidebar');
  const click = (name:string) => sidebar.getByRole('button',{name,exact:true}).click();
  await click('Convites');
  await expect(page).toHaveURL(/#settings\/invites$/);
  await click('Pedidos de entrada');
  await expect(page).toHaveURL(/#community\/requests$/);
  await page.goBack();
  await expect(sidebar.getByRole('button',{name:'Convites',exact:true})).toHaveAttribute('aria-current','location');
  await click('Economia');
  await click('Moedas');
  await expect(page).toHaveURL(/#game\/currencies$/);
  await page.reload();
  await expect(sidebar.getByRole('button',{name:'Economia',exact:true})).toHaveAttribute('aria-current','page');
  await click('Mundo');
  await click('Mapa e rotas');
  await expect(page.getByRole('region',{name:'Editar mapa de chats'})).toBeVisible();
});

test('locality panel retries loading and preserves the search on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 820 });
  await login(page);
  await page.goto(path + '#localities');
  const search = page.getByLabel('Buscar chat', { exact: true });
  await search.fill('Bosque');
  const open = page.getByRole('button', { name: 'Editar Bosque sintético', exact: true });
  await page.route('**/administration/locations/d3000000-0000-4000-8000-000000000001', route =>
    route.fulfill({ status: 503, json: { error: 'Falha ao carregar chat' } }), { times: 1 });
  await open.press('Enter');
  const loading = page.getByRole('region', { name: 'Carregar chat' });
  await expect(loading.getByRole('alert')).toBeFocused();
  await loading.getByRole('button', { name: 'Tentar novamente' }).click();
  const panel = page.getByRole('region', { name: 'Editar chat' });
  await expect(panel.getByRole('heading', { name: 'Editar chat' })).toBeFocused();
  expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  expect(await panel.getByRole('button', { name: /^Salvar / }).first().evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(42);
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await expect(search).toHaveValue('Bosque');
});

for (const width of [360, 1440]) test('economy panel retains stock and promotion after conflict at ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 820 });
  await login(page);
  const offer = { id: 'd3000000-0000-4000-8000-000000000004', item_id: 'd3000000-0000-4000-8000-000000000005',
    item_name: 'Poção', price: 10, is_available: true, stock_remaining: 4, promotional_price: null,
    promotion_starts_at: null, promotion_ends_at: null, revision: 1 };
  const endpoint = '**/owner/game-systems/' + ownerId + '/store/offers';
  await page.route(endpoint + '?*', route => route.fulfill({ json: {
    currency_name: 'Ouro', offers: [offer], total: 1, page: 1, page_size: 20,
  } }));
  const attempts: unknown[] = [];
  await page.route(endpoint + '/' + offer.id, route => {
    attempts.push(route.request().postDataJSON());
    if (attempts.length === 1) return route.fulfill({ status: 409, json: { error: 'Conflito de estoque' } });
    offer.stock_remaining = 6;
    return route.fulfill({ json: { status: 'ok' } });
  });
  await page.goto(path + '#store/offers');
  const open = page.getByRole('button', { name: 'Estoque e promoção de Poção' });
  await open.press('Enter');
  const panel = page.getByRole('region', { name: 'Estoque e promoção de Poção' });
  await expect(panel.getByRole('heading')).toBeFocused();
  expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  expect(await panel.getByRole('button', { name: /^Salvar / }).first().evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(42);
  const stock = panel.getByLabel('Estoque disponível');
  await stock.fill('6');
  await panel.getByLabel('Preço promocional').fill('8');
  await panel.getByLabel('Início da promoção').fill('2030-04-01T12:00');
  await panel.getByLabel('Fim da promoção').fill('2030-04-02T12:00');
  await stock.press('Escape');
  await page.getByRole('button', { name: 'Permanecer na página' }).click();
  const save = panel.getByRole('button', { name: 'Salvar estoque e promoção' });
  await save.click();
  await expect(panel.getByRole('alert')).toBeFocused();
  await expect(stock).toHaveValue('6');
  await expect(panel.getByLabel('Preço promocional')).toHaveValue('8');
  await save.click();
  await expect(open).toBeVisible();
  await expect(page.getByText(/6 em estoque/)).toBeVisible();
  expect(attempts).toHaveLength(2);
  expect(attempts[0]).toMatchObject({ stock_remaining: 6, promotional_price: 8, expected_revision: 1 });
  expect(attempts[1]).toEqual(attempts[0]);
});
