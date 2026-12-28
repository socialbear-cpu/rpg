import { signalChat, watchChat } from './server/chat-updates';
import { buildApp } from '../../backend/dist/create-app.js';
import { isIP } from 'node:net';

const bodylessStatuses = new Set([204, 205, 304]);
const hopByHopHeaders = new Set([
  'connection',
  'content-length',
  'host',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

let app: ReturnType<typeof buildApp> | undefined;
const maxBodyBytes = 1024 * 1024;
const maxTemplateImportBytes = 2_100_000;

async function readBody(request: Request, limit: number): Promise<Buffer | undefined> {
  if (['GET', 'HEAD'].includes(request.method) || !request.body) return undefined;
  if (Number(request.headers.get('content-length')) > limit) {
    await request.body.cancel();
    throw new RangeError('Request body is too large');
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new RangeError('Request body is too large'); }
      chunks.push(value);
    }
    return Buffer.concat(chunks, size);
  } finally { reader.releaseLock(); }
}

function getApp() {
  app ??= buildApp({
    nodeEnv: 'production',
    logger: { redact: ['req.headers.authorization'] },
  });
  return app;
}

export async function handleFastifyRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const headers = Object.fromEntries(
    [...request.headers].filter(([name]) => !hopByHopHeaders.has(name.toLowerCase())),
  );
  let body: Buffer | undefined;
  const isTemplateImport = request.method === 'POST'
    && ['/api/v1/system-templates/imports', '/api/v1/system-templates/imports/preview'].includes(url.pathname);
  try { body = await readBody(request, isTemplateImport ? maxTemplateImportBytes : maxBodyBytes); }
  catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return Response.json({ error: 'Request body is too large' }, { status: 413, headers: { 'Cache-Control': 'private, no-store' } });
  }

  const forwarded = process.env.VERCEL === '1'
    ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() : undefined;
  const result = await getApp().inject({
    method: request.method,
    url: `${url.pathname}${url.search}`,
    headers,
    // inject has no client socket. Outside this trusted Vercel boundary, use
    // the unknown-peer sentinel and leave IP quotas to the upstream proxy.
    remoteAddress: forwarded && isIP(forwarded) ? forwarded : '0.0.0.0',
    ...(body === undefined ? {} : { payload: body }),
  });

  if (result.statusCode >= 200 && result.statusCode < 300) {
    const room = /^\/api\/v1\/me\/characters\/[^/]+\/chats\/([a-f0-9-]+)\/(messages|membership)$/i.exec(url.pathname);
    const master = /^\/api\/v1\/owner\/game-systems\/[^/]+\/master$/.test(url.pathname) && body;
    const chat = room?.[1] ?? (master ? JSON.parse(result.payload).chat : null);
    if (chat) {
      const read = room ? request.method === 'GET' : master && JSON.parse(master.toString()).action === 'read';
      if (!read) signalChat(chat);
      else if (request.headers.get('accept') === 'text/event-stream') return watchChat(chat,request.signal);
    }
  }

  const responseHeaders = new Headers();
  for (const [name, value] of Object.entries(result.headers)) {
    if (value === undefined || hopByHopHeaders.has(name.toLowerCase())) continue;
    for (const headerValue of Array.isArray(value) ? value : [value]) {
      responseHeaders.append(name, String(headerValue));
    }
  }

  return new Response(bodylessStatuses.has(result.statusCode) ? null : result.payload, {
    status: result.statusCode,
    headers: responseHeaders,
  });
}
