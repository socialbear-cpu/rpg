import {test,expect,type Page} from '@playwright/test';
const system='d2000000-0000-4000-8000-000000000001',path=`/dashboard/systems/${system}/manage`;
async function login(page:Page){await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill('qa@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('Synthetic-test-2026!');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page).toHaveURL(/dashboard/);}
test.beforeEach(async({request,page})=>{await page.clock.setFixedTime(new Date('2026-12-08T12:00:00Z'));expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);});
for(const width of [360,768,1440])test(`pending improvements at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:1000});await login(page);await page.goto(path+'#events');
 await expect(page.getByRole('region',{name:'Calendário de eventos'}).or(page.locator('[aria-label="Calendário de eventos"]'))).toContainText('Início atrasado');
 await page.getByRole('tab',{name:'Lista',exact:true}).click();
 const event=page.getByRole('listitem').filter({has:page.getByRole('heading',{name:'Encontro sintético',exact:true})});
 await expect(event).toContainText('Programado');await expect(event).toContainText('Início atrasado');
 await page.goto(path+'#store');await page.getByRole('button',{name:'Saldos e transações',exact:true}).click();
 const unlimited=page.getByRole('listitem').filter({hasText:'Estoque agora ilimitado'});
 const zero=page.getByRole('listitem').filter({hasText:'Estoque finito zerado'});
 await expect(unlimited).toContainText('Estoque anterior: 0 · Estoque posterior: Ilimitado');await expect(zero).toContainText('Estoque anterior: Ilimitado · Estoque posterior: 0');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
});
