const fs = require('fs');
const vm = require('vm');
const source = fs.readFileSync('frontend/app/rpg-app.tsx', 'utf8');
const destination = 'work/saguao-voz-bifrost-mockup.html';
let html = fs.readFileSync(destination, 'utf8');
function asset(svg) {
  return 'data:image/svg+xml;base64,' + Buffer.from(svg
    .replace(/className="[^"]*"/g, '')
    .replaceAll('strokeWidth=', 'stroke-width=')
    .replaceAll('stopColor=', 'stop-color=')
    .replaceAll('stopOpacity=', 'stop-opacity=')
    .replaceAll('fillOpacity=', 'fill-opacity=')
    .replaceAll('textAnchor=', 'text-anchor=')
    .replaceAll('currentColor', '#ceb4ff')
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
    .replace('<text ', '<text font-family="sans-serif" font-size="11" ')).toString('base64');
}
const bridge = source.match(/<svg className="auth-bridge"[\s\S]*?<\/svg>/)[0];
const brand = source.match(/<svg className="auth-brand-mark"[\s\S]*?<\/svg>/)[0];
const d20 = source.match(/<div className="auth-tabletop-mark"[\s\S]*?(<svg[\s\S]*?<\/svg>)/)[1];
html = html.replace('__BIFROST_BRIDGE__', asset(bridge)).replace('__BIFROST_BRAND__', asset(brand)).replace('__BIFROST_D20__', asset(d20));
new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
if (html.includes('__BIFROST_') || html.includes('Sua próxima aventura começa aqui')) throw new Error('Conteúdo inesperado');
fs.writeFileSync(destination, html);
console.log('Mockup atualizado com marca, d20 e ponte extraídos do login; sintaxe verificada.');
