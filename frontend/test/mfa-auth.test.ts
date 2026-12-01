import { afterEach, expect, it, vi } from 'vitest';
import * as auth from '../src/supabase-auth.js';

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
