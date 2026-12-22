import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {chromium} from '@playwright/test';
const paths=['frontend/app/design-tokens.css','frontend/src/features/system-management/system-management-page.css','frontend/src/features/system-management/system-administration.css','frontend/src/features/system-management/system-management-controls.css'];
const css=paths.filter(existsSync).map(p=>readFileSync(p,'utf8')).join('\n');
const luminance=c=>{const rgb=c.match(/\d+/g).slice(0,3).map(n=>{const v=Number(n)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const browser=await chromium.launch();
try{
const page=await browser.newPage();await page.route('**/*',route=>route.abort());
for(const width of [360,768,1440]){
await page.setViewportSize({width,height:1000});
await page.setContent(`<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}.professional-sheet button{min-height:30px;padding:3px;background:#123456}.events-calendar button{min-height:28px;padding:2px;background:#123456}</style><style>${css}</style></head><body><main class="system-management-page"><div class="system-management-content"><header class="system-management-header"><div><p class="system-management-eyebrow">GERENCIAMENTO DO SISTEMA</p><h1>Identidade Bifrost</h1></div></header><div class="system-management-workspace"><section class="admin-form"><h2>Controles administrativos</h2><div class="admin-actions"><button class="button primary">Salvar alterações</button><button data-secondary>Selecionar localidade</button><button class="button danger">Confirmar revogação</button><button class="button primary" disabled>Salvando…</button><button>Confirmar publicação da versão para novos personagens</button></div><div class="professional-sheet"><button>Widget editor</button></div><div class="events-calendar"><button>Widget calendário</button></div></section></div></div></main><button data-outside>Controle fora do gerenciamento</button></body></html>`);
const info=await page.evaluate(()=>{const read=s=>{const e=document.querySelector(s),c=getComputedStyle(e),r=e.getBoundingClientRect();return{height:r.height,padding:c.padding,background:c.backgroundColor,color:c.color,radius:c.borderRadius,font:c.fontFamily,opacity:c.opacity,cursor:c.cursor}};return{primary:read('.button.primary'),secondary:read('[data-secondary]'),danger:read('.button.danger'),disabled:read('button:disabled'),editor:read('.professional-sheet button'),calendar:read('.events-calendar button'),outside:read('[data-outside]'),overflow:document.documentElement.scrollWidth>innerWidth+1}});
assert(info.secondary.height>=44,`${width}px secondary touch target`);
assert.equal(info.secondary.color,'rgb(241, 237, 247)');assert.equal(info.secondary.radius,'5px');
assert.equal(info.primary.background,'rgb(188, 164, 245)');assert.equal(info.primary.color,'rgb(32, 21, 46)');
assert(contrast(info.primary.color,info.primary.background)>=4.5);assert(contrast(info.secondary.color,info.secondary.background)>=4.5);assert(contrast(info.danger.color,info.danger.background)>=4.5);
assert.equal(info.danger.background,'rgb(75, 38, 59)');assert.equal(info.danger.color,'rgb(255, 225, 235)');
assert.equal(info.disabled.cursor,'not-allowed');assert(Number(info.disabled.opacity)<=.55);
assert.equal(info.editor.background,'rgb(18, 52, 86)');assert.equal(info.editor.height,30);
assert.equal(info.calendar.background,'rgb(18, 52, 86)');assert.equal(info.calendar.height,28);
assert(info.outside.height<44,'scoped controls must not bleed outside management');assert.equal(info.overflow,false);
await page.keyboard.press('Tab');assert.equal(await page.locator('.button.primary').first().evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('[data-secondary]').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');await page.emulateMedia({reducedMotion:'no-preference'});
mkdirSync('.test-tools',{recursive:true});await page.screenshot({path:'.test-tools/bifrost-controls-'+width+'.png',fullPage:true});
console.log('PASS management controls '+width+'px: variants, focus, disabled, widgets and overflow');
}
}finally{await browser.close();}
