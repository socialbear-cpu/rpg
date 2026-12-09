import{test,expect,type Page,type Locator}from'@playwright/test';
const system='d2000000-0000-4000-8000-000000000001',path=`/dashboard/systems/${system}/manage`;
async function login(page:Page){await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill('qa@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('Synthetic-test-2026!');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page).toHaveURL(/dashboard/);}
async function style(button:Locator){return button.evaluate(e=>{const c=getComputedStyle(e);return{background:c.backgroundColor,color:c.color,radius:c.borderRadius,height:e.getBoundingClientRect().height,font:c.fontFamily,outline:c.outlineStyle,opacity:c.opacity};});}
test.beforeEach(async({request,page})=>{await page.clock.setFixedTime(new Date('2026-12-08T12:00:00Z'));expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);});
for(const width of[360,768,1440])test('Bifrost administrative buttons at '+width+'px',async({page})=>{
 await page.setViewportSize({width,height:1000});await login(page);await page.goto(path+'#events');
 const create=page.getByRole('button',{name:'Novo evento',exact:true});await expect(create).toBeVisible();
 const primary=await style(create);expect(primary.background).toBe('rgb(206, 180, 255)');expect(primary.color).toBe('rgb(32, 16, 47)');expect(primary.radius).toBe('5px');expect(primary.height).toBeGreaterThanOrEqual(44);expect(primary.font).toContain('DM Sans');
 const next=page.getByRole('button',{name:'Próximo período',exact:true});expect((await style(next)).color).toBe('rgb(243, 239, 255)');expect((await style(next)).height).toBeGreaterThanOrEqual(44);
 await create.click();const editor=page.getByRole('dialog',{name:'Novo evento',exact:true});await expect(editor).toBeVisible();expect((await style(editor.getByRole('button',{name:'Salvar evento',exact:true}))).background).toBe('rgb(206, 180, 255)');await editor.getByRole('button',{name:'Fechar',exact:true}).click();
 await page.goto(path+'#settings');await expect(page.getByRole('heading',{name:'Configurações',exact:true})).toBeVisible();
 const invite=page.getByRole('button',{name:'Convidar amigo',exact:true});expect((await style(invite)).color).toBe('rgb(243, 239, 255)');
 const transfer=page.getByRole('button',{name:'Revisar transferência',exact:true});await expect(transfer).toBeDisabled();expect(Number((await style(transfer)).opacity)).toBeLessThanOrEqual(.55);
 await page.getByRole('button',{name:'Desativar sistema',exact:true}).click();const danger=page.getByRole('dialog',{name:'Desativar sistema?',exact:true});await expect(danger).toBeVisible();const confirm=danger.getByRole('button',{name:'Desativar sistema',exact:true});expect((await style(confirm)).background).toBe('rgb(54, 28, 44)');expect((await style(confirm)).color).toBe('rgb(255, 225, 235)');await danger.getByRole('button',{name:'Cancelar',exact:true}).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:'.test-tools/bifrost-management-settings-'+width+'.png',fullPage:true});
});
