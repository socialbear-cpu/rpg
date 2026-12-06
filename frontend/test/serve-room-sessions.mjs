import { build } from 'esbuild';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

// Isolate APIs and unrelated navigation/header tools; keep room components real.
const api = fileURLToPath(new URL('./fixtures/room-sessions-api.ts', import.meta.url));
const bundle = await build({ entryPoints: [fileURLToPath(new URL('./fixtures/room-sessions-preview.tsx', import.meta.url))], bundle: true, platform: 'browser', jsx: 'automatic', write: false, outfile: 'fixture.js', define: { 'process.env.NODE_ENV': '"development"' },
  plugins: [{ name: 'room-fixture', setup(builder) {
    builder.onResolve({ filter: /^\.\.\/\.\.\/(api|supabase-auth)$/ }, () => ({ path: api }));
    builder.onResolve({ filter: /^(next\/navigation|next\/link|.*\/(app-header|page-navigation|invite-friend-control|room-settings))$/ }, args => ({ path: args.path, namespace: 'fixture' }));
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({ loader: 'jsx', contents: args.path === 'next/navigation'
      ? 'export const usePathname=()=>"/"; const router={replace:path=>{document.getElementById("redirect").textContent=path}};export const useRouter=()=>router;'
      : args.path === 'next/link' ? 'import React from "react";export default function Link(props){return <a {...props}/>;}'
        : 'export const AppHeader=()=>null;export const PageNavigation=()=>null;export const InviteFriendControl=()=>null;export const RoomSettingsEditor=()=>null;' }));
  } }],
});
const files = new Map(bundle.outputFiles.map(file => [file.path.endsWith('.css') ? '/fixture.css' : '/fixture.js', file.contents]));
const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  if (request.url === '/') { response.setHeader('Content-Type', 'text/html; charset=utf-8'); response.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Regressão das salas</title><link rel="stylesheet" href="/fixture.css"><style>*{box-sizing:border-box}body{margin:0;padding:16px;background:#100e16;color:#eee;font:16px sans-serif}header label,header button{display:inline-block;margin:8px}button,input,textarea,select{font:inherit}button:disabled{opacity:.5}pre{white-space:pre-wrap}.chat-directory-list,.chat-directory{display:grid;gap:8px}#fixture{max-width:1200px;margin:auto}</style><p>Destino de login: <output id="redirect"></output></p><div id="root"></div><script src="/fixture.js"></script></html>'); }
  else if (files.has(request.url)) { response.setHeader('Content-Type', request.url.endsWith('.css') ? 'text/css' : 'application/javascript'); response.end(files.get(request.url)); }
  else { response.writeHead(404); response.end(); }
});
server.listen(3104, '127.0.0.1', () => console.log('Room sessions fixture: http://127.0.0.1:3104'));
process.on('SIGINT', () => server.close());
