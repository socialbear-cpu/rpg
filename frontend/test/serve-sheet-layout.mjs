// Local visual regression fixture. No application routes, credentials, or remote services.
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const bundle = await build({
  entryPoints: [fileURLToPath(new URL('./fixtures/sheet-layout-preview.tsx', import.meta.url))],
  bundle: true, platform: 'browser', jsx: 'automatic', write: false, outfile: 'fixture.js',
  define: { 'process.env.NODE_ENV': '"development"', __SHEET_WITHOUT_EDITOR_CSS__: String(process.argv.includes('--without-editor-css')) },
  // These isolated components do not navigate; the loading provider imports this hook.
  plugins: [{ name: 'fixture-navigation', setup(builder) {
    builder.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: 'navigation', namespace: 'fixture' }));
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'export const usePathname = () => "/";', loader: 'js' }));
    if (process.argv.includes('--without-editor-css')) builder.onLoad({ filter: /system-creation\.css$/ }, () => ({ contents: '', loader: 'css' }));
  } }],
});
const files = new Map(bundle.outputFiles.map(file => [file.path.endsWith('.css') ? '/fixture.css' : '/fixture.js', file.contents]));
const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  if (request.url === '/') {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Regressão visual das fichas</title><link rel="stylesheet" href="/fixture.css"><style>*{box-sizing:border-box}body{margin:0;background:#100e16;color:#eee;font:16px sans-serif}nav{position:sticky;top:0;z-index:10000;display:flex;gap:20px;padding:12px;background:#292333}nav select{margin-left:8px}#fixture{padding:8px}</style><div id="root"></div><script src="/fixture.js"></script></html>');
  } else if (files.has(request.url)) {
    response.setHeader('Content-Type', request.url.endsWith('.css') ? 'text/css' : 'application/javascript');
    response.end(files.get(request.url));
  } else { response.writeHead(404); response.end(); }
});
server.listen(3102, '127.0.0.1', () => console.log('Sheet fixture: http://127.0.0.1:3102'));
process.on('SIGINT', () => server.close());
