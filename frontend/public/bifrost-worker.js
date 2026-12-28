// Only handle failed page navigation. Never store authenticated responses.
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(fetch(request).catch(() => new Response(
    '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bifrost · Sem conexão</title><body style="background:#0c0a14;color:#f0eafa;font:1.15rem system-ui;padding:10vw"><main><h1>Bifrost RPG</h1><p>Você está sem conexão. Reconecte-se para voltar à aventura.</p><a href="" style="color:#dec3ff">Tentar novamente</a></main></body></html>',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
