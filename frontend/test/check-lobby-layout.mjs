import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from '@playwright/test';
const css=['frontend/app/design-tokens.css','frontend/src/features/characters/characters.css','frontend/src/features/shell/workspace.css'].map(path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8')).join('\n');
const browser=await chromium.launch();
try{
 const page=await browser.newPage();await page.route('**/*',route=>route.abort());
 for(const width of [360,520,650,651,760,761,768,1440]){
  await page.setViewportSize({width,height:1000});
  await page.setContent(`<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}*{box-sizing:border-box}</style><style>${css}</style></head><body><main class="character-entry-page character-home-page bifrost-workspace"><div class="lobby-layout"><div class="lobby-main"><h1>Saguão da campanha</h1><section class="lobby-stats" aria-label="Resumo da campanha">${['Próxima sessão','Jogadores online','Personagem'].map(label=>`<article class="lobby-stat-card"><strong>${label}</strong></article>`).join('')}</section><section class="lobby-rooms lobby-rooms-default"><div class="lobby-section-slot" data-section="chat"><section class="chat chat-directory"><h2>Salas e conversas</h2><p>Salas do sistema</p></section><section class="chat chat-recents"><h2>Conversas recentes</h2><p>Últimas mensagens</p></section></div><div class="lobby-section-slot" data-section="events"><section class="system-events-card"><h2>Próxima sessão</h2><p>Agenda da campanha</p></section></div><div class="lobby-section-slot" data-section="store"><section class="store-card"><h2>Mercado</h2><p>Ofertas do sistema</p></section></div></section></div></div></main></body></html>`);
  const layout=await page.evaluate(()=>{const box=(selector)=>{const r=document.querySelector(selector).getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom}};return {areas:getComputedStyle(document.querySelector('.lobby-rooms-default')).gridTemplateAreas,statsColumns:getComputedStyle(document.querySelector('.lobby-stats')).gridTemplateColumns.split(' ').length,chat:box('.chat-directory'),events:box('[data-section=events]'),recent:box('.chat-recents'),store:box('[data-section=store]'),overflow:document.documentElement.scrollWidth>innerWidth+1}});
  assert.equal(layout.statsColumns,width<=650?1:3,`${width}px summary columns`);
  assert.equal(layout.overflow,false,`${width}px horizontal overflow`);
  if(width>760){assert(Math.abs(layout.chat.y-layout.events.y)<=2,`${width}px rooms/session row`);assert(Math.abs(layout.recent.y-layout.store.y)<=2,`${width}px recents/market row`);assert(layout.recent.y>layout.chat.y,`${width}px second row`);assert(layout.chat.right<=layout.events.x+1);assert(layout.recent.right<=layout.store.x+1);}else{assert.equal(layout.areas,'none');assert(layout.recent.y>=layout.chat.bottom);assert(layout.events.y>=layout.recent.bottom);assert(layout.store.y>=layout.events.bottom);}
  if([360,768,1440].includes(width)){mkdirSync(new URL('../../.test-tools',import.meta.url),{recursive:true});await page.screenshot({path:fileURLToPath(new URL(`../../.test-tools/lobby-css-${width}.png`,import.meta.url)),fullPage:true});}
  console.log(`PASS lobby CSS ${width}px: ${layout.statsColumns} summary columns; ${width>760?'two panel rows':'stacked panels'}; no overflow`);
 }
}finally{await browser.close();}
