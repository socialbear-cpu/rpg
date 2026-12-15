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

async function readBody(request: Request): Promise<Buffer | undefined> {
  if (['GET', 'HEAD'].includes(request.method) || !request.body) return undefined;
  if (Number(request.headers.get('content-length')) > maxBodyBytes) {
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
      if (size > maxBodyBytes) { await reader.cancel(); throw new RangeError('Request body is too large'); }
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
  try { body = await readBody(request); }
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
