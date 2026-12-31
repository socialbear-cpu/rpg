import { afterEach, expect, it, vi } from 'vitest';
import * as auth from '../src/supabase-auth.js';

it.each([
  { factors: [], required: false },
  { factors: [{ id: 'factor', factor_type: 'totp', status: 'unverified' }], required: false },
  { factors: [{ id: 'factor', factor_type: 'totp', status: 'verified' }], required: true },
])('requires a second factor only after enrollment is verified: $required', async ({ factors, required }) => {
  const token = `header.${btoa(JSON.stringify({ aal: 'aal1' }))}.signature`;
  vi.stubGlobal('fetch', async () => Response.json({ access_token: token, user: { id: 'user', factors } }));
  await auth.signIn({ email: 'test@example.invalid', password: 'password' });
  expect(auth.sessionRequiresMfa()).toBe(required);
});

it('does not remove a verified factor from a password-only session', async () => {
  const token = `header.${btoa(JSON.stringify({ aal: 'aal1' }))}.signature`;
  const fetch = vi.fn(async () => Response.json({ access_token: token, user: { id: 'user', factors: [{ id: 'factor', factor_type: 'totp', status: 'verified' }] } }));
  vi.stubGlobal('fetch', fetch);
  await auth.signIn({ email: 'test@example.invalid', password: 'password' });
  await expect(auth.disableTotpFactor('factor')).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it.each([true, false])('removes the factor once with AAL2 even when refresh fails (%s)', async (failRefresh) => {
  const token = `header.${btoa(JSON.stringify({ aal: 'aal2' }))}.signature`;
  let factors = [{ id: 'factor', factor_type: 'totp', status: 'verified' }];
  const methods: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url.endsWith('/factors/factor')) { methods.push(init?.method ?? 'GET'); factors = []; return Response.json({ id: 'factor' }); }
    if (failRefresh && !factors.length) return Response.json({}, { status: 503 });
    return Response.json({ access_token: token, user: { id: 'user', factors }, id: 'user', factors });
  });
  await auth.signIn({ email: 'test@example.invalid', password: 'password' });
  expect(await auth.disableTotpFactor('factor')).toEqual(failRefresh ? null : []);
  expect(methods).toEqual(['DELETE']);
  if (!failRefresh) expect(await auth.listAuthFactors()).toEqual([]);
});

it('resolves an email callback without verified factors without requiring enrollment', async () => {
  const token = `header.${btoa(JSON.stringify({ aal: 'aal1' }))}.signature`;
  vi.stubGlobal('fetch', async () => Response.json({ access_token: token }));
  await auth.signIn({ email: 'test@example.invalid', password: 'password' });
  expect(auth.sessionRequiresMfa()).toBe(true);
  vi.stubGlobal('fetch', async () => Response.json({ id: 'user', factors: [] }));
  await auth.listAuthFactors();
  expect(auth.sessionRequiresMfa()).toBe(false);
});

afterEach(async () => { await auth.signOut().catch(() => {}); vi.unstubAllGlobals(); vi.useRealTimers(); });

it('enrolls TOTP, verifies a fresh challenge and installs the AAL2 session', async () => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = new URL(url, 'https://auth.example').pathname;
    calls.push(path);
    if (path.endsWith('/token')) return Response.json({ access_token: 'initial', expires_in: 3600 });
    if (path.endsWith('/factors/factor-1/challenge')) return Response.json({ id: 'challenge-1' });
    if (path.endsWith('/factors/factor-1/verify')) {
      expect(JSON.parse(String(init?.body))).toEqual({ challenge_id: 'challenge-1', code: '123456' });
      return Response.json({ access_token: 'verified', expires_in: 3600 });
    }
    if (path.endsWith('/factors')) return Response.json({ id: 'factor-1', type: 'totp', totp: { qr_code: '<svg></svg>', secret: 'test-secret', uri: 'otpauth://totp/Test?secret=test-secret' } });
    return Response.json({});
  });
  await auth.signIn({ email: 'test@example.invalid', password: 'password' });
  const factor = await auth.enrollTotp();
  expect(factor.id).toBe('factor-1');
  await auth.verifyTotp(factor.id, '123456');
  expect(auth.currentAccessToken()).toBe('verified');
  expect(calls.filter((path) => path.endsWith('/challenge'))).toHaveLength(1);
});

it('keeps a failed MFA verification from elevating or replacing the session', async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('/token')) return Response.json({ access_token: 'initial', expires_in: 3600 });
    if (url.endsWith('/challenge')) return Response.json({ id: 'challenge' });
    return Response.json({ msg: 'Código inválido' }, { status: 422 });
  });
  await auth.signIn({ email: 'test@example.invalid', password: 'password' });
  await expect(auth.verifyTotp('factor-1', '123456')).rejects.toThrow('Código inválido');
  expect(auth.currentAccessToken()).toBe('initial');
});

it('rejects malformed TOTP locally without sending it', async () => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  await expect(auth.verifyTotp('factor-1', '12bad')).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
});

it('expires in-memory access tokens instead of treating an old session as authenticated', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', async () => Response.json({ access_token: 'short-lived', expires_in: 60 }));
  await auth.signIn({ email: 'test@example.invalid', password: 'password' });
  expect(auth.hasSession()).toBe(true);
  vi.advanceTimersByTime(61_000);
  expect(auth.currentAccessToken()).toBeNull();
  expect(auth.hasSession()).toBe(false);
});
