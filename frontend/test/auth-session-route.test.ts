import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { handleAuthSession } from '../src/server/auth-session';

const origin = 'https://rpg.example';
function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request(`${origin}/api/auth/session`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
}
beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://auth.example');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'publishable-test');
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it('validates a refresh token with Auth, persists it only in a protected cookie, and returns memory session data', async () => {
  const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ access_token: 'access-new', refresh_token: 'refresh-new', expires_in: 3600, user: { id: 'player', factors: [] } }));
  vi.stubGlobal('fetch', fetch);
  const response = await handleAuthSession(request({ action: 'establish', refresh_token: 'refresh-old', recovery: true }));
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body.access_token).toBe('access-new');
  expect(body.recovery).toBe(true);
  expect(body).not.toHaveProperty('refresh_token');
  const cookies = response.headers.get('set-cookie')!;
  expect(cookies).toContain('rpg_refresh=refresh-new');
  expect(cookies).toContain('HttpOnly');
  expect(cookies).toContain('Secure');
  expect(cookies).toContain('SameSite=Lax');
  expect(cookies).toContain('Path=/api/auth/session');
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toEqual({ refresh_token: 'refresh-old' });
});
it('restores from the cookie without requiring browser access to its refresh token', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ access_token: 'restored', refresh_token: 'rotated', expires_in: 60, user: { id: 'player' } }));
  const response = await handleAuthSession(request({ action: 'refresh' }, { Cookie: 'rpg_refresh=saved; rpg_recovery=1' }));
  expect(await response.json()).toMatchObject({ access_token: 'restored', recovery: true });
});
const deniedOrigins: Record<string, string>[] = [{ Origin: 'https://other.example' }, { Origin: '' }, { 'Sec-Fetch-Site': 'cross-site' }];
it.each(deniedOrigins)('rejects cross-origin or missing-origin session changes', async headers => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  expect((await handleAuthSession(request({ action: 'refresh' }, headers))).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
});
it('rejects oversized bodies even without a content length', async () => {
  expect((await handleAuthSession(request({ action: 'establish', refresh_token: 'a'.repeat(9000) }))).status).toBe(413);
});
it('clears invalid refresh cookies but retains them during a provider outage', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ msg: 'invalid refresh' }, { status: 400 }));
  const invalid = await handleAuthSession(request({ action: 'refresh' }, { Cookie: 'rpg_refresh=bad' }));
  expect(invalid.status).toBe(401);
  expect(invalid.headers.get('set-cookie')).toContain('Max-Age=0');
  vi.stubGlobal('fetch', async () => new Response('', { status: 503 }));
  const unavailable = await handleAuthSession(request({ action: 'refresh' }, { Cookie: 'rpg_refresh=valid' }));
  expect(unavailable.status).toBe(503);
  expect(unavailable.headers.has('set-cookie')).toBe(false);
});
it('clears the persistent session on logout, including when provider revocation fails', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 503 }));
  const response = await handleAuthSession(request({ action: 'logout' }, { Authorization: 'Bearer current', Cookie: 'rpg_refresh=saved' }));
  expect(response.status).toBe(503);
  expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
});
it('does not reflect unneeded provider fields or factor secrets into the browser response', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ access_token: 'access', refresh_token: 'refresh', expires_in: 3600,
    user: { id: 'player', private_provider_field: 'private', factors: [{ id: 'factor', factor_type: 'totp', status: 'verified', secret: 'private-seed' }] } }));
  const response = await handleAuthSession(request({ action: 'refresh' }, { Cookie: 'rpg_refresh=saved' }));
  const body = await response.json();
  expect(body.user).not.toHaveProperty('private_provider_field');
  expect(body.user.factors[0]).not.toHaveProperty('secret');
});
it('bounds repeated session requests using only a trusted Vercel client address', async () => {
  vi.stubEnv('VERCEL', '1');
  for (let i = 0; i < 300; i++) {
    expect((await handleAuthSession(request({ action: 'refresh' }, { 'x-vercel-forwarded-for': '203.0.113.17' }))).status).toBe(401);
  }
  const limited = await handleAuthSession(request({ action: 'refresh' }, { 'x-vercel-forwarded-for': '203.0.113.17' }));
  expect(limited.status).toBe(429);
  expect(limited.headers.has('retry-after')).toBe(true);
  const logout = await handleAuthSession(request({ action: 'logout' }, { 'x-vercel-forwarded-for': '203.0.113.17', Cookie: 'rpg_refresh=saved' }));
  expect(logout.headers.get('set-cookie')).toContain('Max-Age=0');
});
