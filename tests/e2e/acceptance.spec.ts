import {test,expect} from '@playwright/test';
test('signed-out protected page returns to login',async({page})=>{await page.goto('/messages');await expect(page).toHaveURL(/\/$|\/\?/);await expect(page.getByLabel('E-mail',{exact:true})).toBeVisible()});
for(const width of[360,768,1024,1440,1920])test(`institutional navigation and layout at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:900});for(const path of['/privacidade','/termos']){await page.goto(path);await expect(page.getByRole('navigation',{name:'Sumário do documento'})).toBeVisible();await page.getByRole('link',{name:'Responsável e contato',exact:true}).press('Enter');await expect(page.locator('#contato')).toBeFocused();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true)}
});
test('login, persistent session, private profile and messages',async({page})=>{
 await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill('qa@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('Synthetic-test-2026!');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page).toHaveURL(/dashboard/);await page.reload();await expect(page).toHaveURL(/dashboard/);
 await expect(page.getByRole('heading',{name:'Explorar sistemas',exact:true})).toBeVisible();await expect(page.getByRole('alert').filter({hasText:'Não foi possível carregar seus sistemas.'})).toHaveCount(0);
 await page.getByRole('button',{name:'Abrir mensagens',exact:true}).click();await expect(page.getByRole('heading',{name:'Mensagens',exact:true})).toBeVisible();await page.getByRole('button',{name:'Fechar',exact:true}).click();await page.goto('/profile');await expect(page.getByRole('heading',{name:'QA Player',exact:true})).toBeVisible();
});
for(const width of[360,768,1024,1440,1920])test(`editor preview, save and layout at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:900});await page.goto('http://127.0.0.1:41901/editor');await page.getByLabel('Nome do campo',{exact:true}).first().fill(`História ${width}`);await expect(page.getByText('Alterações não salvas.',{exact:false})).toBeVisible();await expect(page.locator('.visual-sheet-preview')).toContainText(`História ${width}`);await page.getByRole('button',{name:'Salvar ficha',exact:true}).click();await expect(page.getByText('Ficha salva com sucesso.',{exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
});
