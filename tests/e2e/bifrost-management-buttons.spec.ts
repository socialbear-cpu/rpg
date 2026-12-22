import{test,expect,type Page,type Locator}from'@playwright/test';
import type { DailyLoginOwnerCalendar } from '@rpg/contracts/http/daily-login';
import type { StorefrontPage } from '@rpg/contracts/http/storefronts';
import type { SystemCurrencyWallet } from '@rpg/contracts/http/currencies';
const system='d2000000-0000-4000-8000-000000000001',path=`/dashboard/systems/${system}/manage`;
async function login(page:Page){await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill('qa@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('Synthetic-test-2026!');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page).toHaveURL(/dashboard/);}
async function style(button:Locator){return button.evaluate(e=>{const c=getComputedStyle(e);return{background:c.backgroundColor,color:c.color,radius:c.borderRadius,height:e.getBoundingClientRect().height,font:c.fontFamily,outline:c.outlineStyle,opacity:c.opacity};});}
test.beforeEach(async({request,page})=>{await page.clock.setFixedTime(new Date('2026-12-08T12:00:00Z'));expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);});
for(const width of[360,768,1440])test('Bifrost administrative buttons at '+width+'px',async({page})=>{
 await page.setViewportSize({width,height:1000});await login(page);await page.goto(path+'#events');
 const create=page.getByRole('button',{name:'Novo evento',exact:true});await expect(create).toBeVisible();
 const primary=await style(create);expect(primary.background).toBe('rgb(188, 164, 245)');expect(primary.color).toBe('rgb(32, 21, 46)');expect(primary.radius).toBe('5px');expect(primary.height).toBeGreaterThanOrEqual(44);expect(primary.font).toContain('DM Sans');
 const next=page.getByRole('button',{name:'Próximo período',exact:true});expect((await style(next)).color).toBe('rgb(241, 237, 247)');expect((await style(next)).height).toBeGreaterThanOrEqual(44);
 await create.click();const editor=page.getByRole('dialog',{name:'Novo evento',exact:true});await expect(editor).toBeVisible();expect((await style(editor.getByRole('button',{name:'Salvar evento',exact:true}))).background).toBe('rgb(188, 164, 245)');await editor.getByRole('button',{name:'Fechar',exact:true}).click();
 await page.goto(path+'#settings');await expect(page.getByRole('heading',{name:'Configurações',exact:true})).toBeVisible();
 const invite=page.getByRole('button',{name:'Convidar amigo',exact:true});expect((await style(invite)).color).toBe('rgb(241, 237, 247)');
 const transfer=page.getByRole('button',{name:'Revisar transferência',exact:true});await expect(transfer).toBeDisabled();expect(Number((await style(transfer)).opacity)).toBeLessThanOrEqual(.55);
 await page.getByRole('button',{name:'Desativar sistema',exact:true}).click();const danger=page.getByRole('dialog',{name:'Desativar sistema?',exact:true});await expect(danger).toBeVisible();const confirm=danger.getByRole('button',{name:'Desativar sistema',exact:true});expect((await style(confirm)).background).toBe('rgb(75, 38, 59)');expect((await style(confirm)).color).toBe('rgb(255, 225, 235)');await danger.getByRole('button',{name:'Cancelar',exact:true}).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:'.test-tools/bifrost-management-settings-'+width+'.png',fullPage:true});
});

for (const width of [360, 768, 1440]) test(`Codex topic layout at ${width}px`, async ({ page }, testInfo) => {
  const coin = { id: 'd5000000-0000-4000-8000-000000000023', name: 'Rubis', active: true };
  await page.route(`**/api/v1/owner/game-systems/${system}/daily-login/rewards`, route => route.fulfill({
    json: {
      system: {
        id: system, name: 'Órbita de Aço', is_active: true, currency_name: coin.name,
        daily_login_timezone: 'America/Sao_Paulo', daily_login_rewards_enabled: true,
      },
      is_active: false,
      items: [],
      rewards: [{ weekday: 1, item_id: null, item_name: null, quantity: 0, currency_amount: 4 }],
    } satisfies DailyLoginOwnerCalendar,
  }));
  await page.route(`**/api/v1/game-systems/${system}/currencies`, route => route.fulfill({
    json: {
      status: 'ok', rates: [], entries: [], has_more: false,
      currencies: [{ ...coin, code: 'primary', symbol: 'R', image_url: null, precision: 2, revision: 1, balance: null }],
    } satisfies SystemCurrencyWallet,
  }));
  await page.route(`**/api/v1/owner/game-systems/${system}/storefronts?*`, route => route.fulfill({
    json: {
      status: 'ok', stores: [], offers: [], orders: [], has_more: false, items: [], locations: [], currencies: [coin],
    } satisfies StorefrontPage,
  }));
  await page.setViewportSize({ width, height: 1000 });
  await login(page);
  await page.goto(path);
  const main = page.locator('.system-management-workspace');
  await expect(main.getByRole('heading', { level: 1, name: 'Visão geral' })).toBeVisible();
  await expect(main.locator('.system-management-preview-card')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('visao-geral.png'), fullPage: true });

  for (const [topic, control] of [
    ['Localidades', 'Criar localidade'],
    ['Progressão', 'Simular progressão'],
    ['Recompensas diárias', 'Editar recompensa'],
    ['Moedas', 'Salvar moeda'],
    ['Catálogo', 'Adicionar item'],
    ['Lojas da campanha', 'Salvar loja'],
  ]) {
    const search = page.getByRole('searchbox', { name: 'Buscar no Códice' });
    await search.fill(topic);
    await search.press('Enter');
    await expect(main.getByRole('heading', { level: 1, name: topic, exact: true })).toBeVisible();
    const action = main.getByRole('button', { name: control }).first();
    await expect(action).toBeVisible();
    expect((await style(action)).height, control).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), topic).toBe(true);
    if (topic === 'Localidades') {
      await main.getByRole('searchbox', { name: 'Buscar localidade' }).fill('localidade inexistente');
      await expect(main.getByRole('status')).toHaveText('Nenhuma localidade encontrada.');
      await expect(main.getByRole('button', { name: 'Próxima', exact: true })).toHaveCount(0);
    }
    if (topic === 'Recompensas diárias') {
      await expect(main.getByRole('button', { name: 'Editar recompensa', exact: false })).toHaveCount(7);
      await expect(action).toContainText('+4 Rubis');
      await page.screenshot({ path: testInfo.outputPath('recompensas.png'), fullPage: true });
      await action.click();
      await expect(page.getByRole('dialog', { name: 'Recompensa de segunda-feira' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(action).toBeFocused();
    }
  }
});
