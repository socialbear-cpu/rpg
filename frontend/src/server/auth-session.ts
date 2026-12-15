import { loadConfig } from '../../../backend/dist/config.js';
import { isIP } from 'node:net';

const cookiePath = '/api/auth/session';
const refreshPattern = /^[A-Za-z0-9._~-]{1,4096}$/;
const requests = new Map<string, { count: number; until: number }>();

function limitRequest(request: Request) {
  const ip = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() : undefined;
  if (!ip || !isIP(ip)) return null;
  const now = Date.now();
  let bucket = requests.get(ip);
  if (!bucket || bucket.until <= now) {
    if (requests.size >= 10_000) {
      for (const [key, entry] of requests) if (entry.until <= now) requests.delete(key);
      if (requests.size >= 10_000) return response(request, 503, { error: 'Request capacity reached' });
    }
    bucket = { count: 0, until: now + 60_000 }; requests.set(ip, bucket);
  }
  if (++bucket.count <= 300) return null;
  const result = response(request, 429, { error: 'Too many requests' });
  result.headers.set('Retry-After', String(Math.ceil((bucket.until - now) / 1000)));
  return result;
}

function response(request: Request, status: number, data: unknown, session?: { refresh: string; recovery: boolean } | null) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store', Pragma: 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  if (session !== undefined) {
    const secure = process.env.NODE_ENV === 'production' || new URL(request.url).protocol === 'https:';
    const flags = `Path=${cookiePath}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}; Max-Age=${session ? 31_536_000 : 0}`;
    headers.append('Set-Cookie', `rpg_refresh=${session?.refresh ?? ''}; ${flags}`);
    headers.append('Set-Cookie', `rpg_recovery=${session?.recovery ? '1' : ''}; ${flags}`);
  }
  return Response.json(data, { status, headers });
}

function cookie(request: Request, name: string) {
  return request.headers.get('cookie')?.split(';').map(value => value.trim()).find(value => value.startsWith(`${name}=`))?.slice(name.length + 1) ?? '';
}

async function readInput(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new Error('invalid_body');
  const reader = request.body?.getReader();
  if (!reader) throw new Error('invalid_body');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) { await reader.cancel(); throw new Error('body_too_large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const data: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid_body');
  return data as Record<string, unknown>;
}

export async function handleAuthSession(request: Request): Promise<Response> {
  if (request.method !== 'POST') return response(request, 405, { error: 'Method not allowed' });
  if (request.headers.get('origin') !== new URL(request.url).origin || request.headers.get('sec-fetch-site') === 'cross-site') {
    return response(request, 403, { error: 'Invalid request origin' });
  }
  let input: Record<string, unknown>;
  try { input = await readInput(request); }
  catch (error) { return response(request, error instanceof Error && error.message === 'body_too_large' ? 413 : 400, { error: 'Invalid session request' }); }
  if (!['establish', 'refresh', 'logout'].includes(String(input.action)) || Object.keys(input).some(key => !['action', 'refresh_token', 'recovery'].includes(key))) {
    return response(request, 400, { error: 'Invalid session request' });
  }
  const logout = input.action === 'logout';
  const limited = limitRequest(request);
  if (limited) {
    if (!logout) return limited;
    const ended = response(request, limited.status, { error: 'Too many requests' }, null);
    const retry = limited.headers.get('retry-after');
    if (retry) ended.headers.set('Retry-After', retry);
    return ended;
  }
  const refresh = input.action === 'establish' ? input.refresh_token : cookie(request, 'rpg_refresh');
  if (!logout && (typeof refresh !== 'string' || !refreshPattern.test(refresh))) {
    return response(request, 401, { error: 'Session expired' }, null);
  }
  if (input.action === 'establish' && input.recovery !== undefined && typeof input.recovery !== 'boolean') return response(request, 400, { error: 'Invalid session request' });
  try {
    const config = loadConfig(process.env);
    const base = `${config.supabaseUrl.replace(/\/$/, '')}/auth/v1`;
    const headers = { apikey: config.supabasePublishableKey, 'Content-Type': 'application/json' };
    let access = /^Bearer ([A-Za-z0-9._~+\/-]+=*)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
    let session: Record<string, unknown> = {};
    if (!logout || (!access && typeof refresh === 'string' && refreshPattern.test(refresh))) {
      const result = await fetch(`${base}/token?grant_type=refresh_token`, {
        method: 'POST', headers, body: JSON.stringify({ refresh_token: refresh }), signal: AbortSignal.timeout(10_000), cache: 'no-store',
      });
      if (!result.ok) {
        const invalid = [400, 401, 403].includes(result.status);
        const rejected = response(request, logout ? 200 : invalid ? 401 : result.status === 429 ? 429 : 503,
          { error: invalid ? 'Session expired' : 'Authentication service unavailable' }, logout || invalid ? null : undefined);
        const retry = result.headers.get('retry-after');
        if (result.status === 429 && retry && /^\d+$/.test(retry)) rejected.headers.set('Retry-After', String(Math.min(Number(retry), 3600)));
        return rejected;
      }
      session = await result.json() as Record<string, unknown>;
      access = typeof session.access_token === 'string' ? session.access_token : undefined;
    }
    if (logout) {
      if (access) {
        const result = await fetch(`${base}/logout?scope=local`, { method: 'POST', headers: { ...headers, Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(10_000), cache: 'no-store' });
        if (!result.ok && ![401, 403].includes(result.status)) return response(request, 503, { error: 'Authentication service unavailable' }, null);
      }
      return response(request, 200, { signed_out: true }, null);
    }
    const user = session.user as { id?: unknown; email?: unknown; factors?: unknown } | undefined;
    if (!access || typeof session.refresh_token !== 'string' || !refreshPattern.test(session.refresh_token)
      || typeof session.expires_in !== 'number' || !Number.isFinite(session.expires_in) || session.expires_in <= 0 || typeof user?.id !== 'string') {
      return response(request, 502, { error: 'Invalid authentication response' });
    }
    const recovery = input.action === 'establish' ? input.recovery === true : cookie(request, 'rpg_recovery') === '1';
    const factors = Array.isArray(user.factors) ? user.factors.filter((factor): factor is Record<string, unknown> =>
      factor !== null && typeof factor === 'object' && typeof factor.id === 'string' && typeof factor.factor_type === 'string' && typeof factor.status === 'string')
      .map(factor => ({ id: factor.id, factor_type: factor.factor_type, status: factor.status,
        ...(typeof factor.friendly_name === 'string' ? { friendly_name: factor.friendly_name } : {}) })) : undefined;
    return response(request, 200, {
      access_token: access, expires_in: session.expires_in, recovery,
      user: { id: user.id, email: typeof user.email === 'string' ? user.email : null, factors },
    }, { refresh: session.refresh_token, recovery });
  } catch {
    return response(request, 503, { error: 'Authentication service unavailable' }, logout ? null : undefined);
  }
}
