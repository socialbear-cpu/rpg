import { build } from 'esbuild';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

// Loopback-only fixture for the real TradingCard with a simulated API boundary.
const bundle = await build({
  entryPoints: [fileURLToPath(new URL('./fixtures/trading-preview.tsx', import.meta.url))],
  bundle: true, platform: 'browser', jsx: 'automatic', write: false, outfile: 'fixture.js',
  define: { 'process.env.NODE_ENV': '"development"' },
  plugins: [{ name: 'fixture-boundaries', setup(builder) {
    builder.onResolve({ filter: /^\.\.\/\.\.\/api$/ }, () => ({ path: fileURLToPath(new URL('./fixtures/trading-preview-api.ts', import.meta.url)) }));
    builder.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: 'navigation', namespace: 'fixture' }));
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'export const usePathname = () => "/";', loader: 'js' }));
  } }],
});
const files = new Map(bundle.outputFiles.map(file => [file.path.endsWith('.css') ? '/fixture.css' : '/fixture.js', file.contents]));
const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  if (request.url === '/') {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Regressão das negociações</title><link rel="stylesheet" href="/fixture.css"><style>*{box-sizing:border-box}:root{--muted:#b7b3c4;--line:#393542}body{max-width:1100px;margin:auto;padding:20px;background:#100e16;color:#eee;font:16px sans-serif}header label{display:inline-block;margin:10px}button,input,select{font:inherit}button{padding:8px}button:disabled{opacity:.5}pre{white-space:pre-wrap}.notice{padding:12px;background:#263d2b}.notice.error{background:#4a252d}</style><div id="root"></div><script src="/fixture.js"></script></html>');
  } else if (files.has(request.url)) {
    response.setHeader('Content-Type', request.url.endsWith('.css') ? 'text/css' : 'application/javascript'); response.end(files.get(request.url));
  } else { response.writeHead(404); response.end(); }
});
server.listen(3103, '127.0.0.1', () => console.log('Trading fixture: http://127.0.0.1:3103'));
process.on('SIGINT', () => server.close());
