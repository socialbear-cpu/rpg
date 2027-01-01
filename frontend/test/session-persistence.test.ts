import { afterEach, expect, it, vi } from 'vitest';
import * as auth from '../src/supabase-auth';

afterEach(async () => { await auth.signOut().catch(() => {}); vi.unstubAllGlobals(); vi.useRealTimers(); });
it('restores once for concurrent requests and never exposes the refresh token to client storage', async () => {
  const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ access_token: 'restored', expires_in: 3600, user: { id: 'player', factors: [] } }));
  vi.stubGlobal('fetch', fetch);
  expect(await Promise.all([auth.getValidAccessToken(), auth.getValidAccessToken()])).toEqual(['restored', 'restored']);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(String(fetch.mock.calls[0]?.[0])).toBe('/api/auth/session');
  expect(auth.hasSession()).toBe(true);
});
it('persists a login refresh token through the same-origin endpoint and uses the rotated access token', async () => {
  const calls: { path: string; body: unknown }[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ path: String(input), body: JSON.parse(String(init?.body ?? '{}')) });
    return Response.json(String(input) === '/api/auth/session'
      ? { access_token: 'rotated', expires_in: 3600, user: { id: 'player', factors: [] } }
      : { access_token: 'initial', refresh_token: 'provider-refresh', expires_in: 3600 });
  });
  await auth.signIn({ email: 'player@example.invalid', password: 'password' });
  expect(calls[1]).toEqual({ path: '/api/auth/session', body: { action: 'establish', refresh_token: 'provider-refresh', recovery: false } });
  expect(auth.currentAccessToken()).toBe('rotated');
});
it('renews an expired token before returning it to API consumers', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => Response.json(String(input) === '/api/auth/session'
    ? { access_token: 'renewed', expires_in: 3600, user: { id: 'player' } }
    : { access_token: 'short', expires_in: 60 }));
  await auth.signIn({ email: 'player@example.invalid', password: 'password' });
  vi.advanceTimersByTime(61_000);
  expect(await auth.getValidAccessToken()).toBe('renewed');
});
it('does not deliver a different account to callers waiting on renewal', async () => {
  vi.useFakeTimers();
  const session = (sub: string) => ({
    access_token: 'test.' + btoa(JSON.stringify({ sub })) + '.test', expires_in: 60, user: { id: sub },
  });
  vi.stubGlobal('fetch', async (url: string) => Response.json(session(url === '/api/auth/session' ? 'other' : 'owner')));
  await auth.signIn({ email: 'owner@example.invalid', password: 'password' });
  vi.advanceTimersByTime(61_000);
  expect(auth.currentAccessToken()).toBeNull();
  expect(await Promise.all([auth.getValidAccessToken(), auth.getValidAccessToken()])).toEqual([null, null]);
});
it('does not resurrect the session when logout overlaps an in-flight refresh', async () => {
  let resolve!: (response: Response) => void;
  vi.stubGlobal('fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (JSON.parse(String(init?.body)).action === 'logout') return Response.json({ signed_out: true });
    return new Promise<Response>(done => { resolve = done; });
  });
  const restore = auth.getValidAccessToken();
  await vi.waitFor(() => expect(resolve).toBeTypeOf('function'));
  const logout = auth.signOut();
  resolve(Response.json({ access_token: 'stale', expires_in: 3600, user: { id: 'player' } }));
  await Promise.all([restore, logout]);
  expect(auth.hasSession()).toBe(false);
});
it('checks the cookie again after a cached return even if an older refresh is pending', async () => {
  let finish!: (response: Response) => void;
  const fetch = vi.fn()
    .mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(Response.json({ access_token: 'current', expires_in: 3600 }));
  vi.stubGlobal('fetch', fetch);
  const previous = auth.getValidAccessToken();
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
  auth.revalidateRestoredSession();
  const current = auth.getValidAccessToken();
  finish(Response.json({ access_token: 'old', expires_in: 3600 }));
  expect(await previous).toBeNull();
  expect(await current).toBe('current');
  expect(fetch).toHaveBeenCalledTimes(2);
});
it('retains recovery context while restoring the session and rejects transient refresh failures', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ access_token: 'recovery', expires_in: 3600, recovery: true, user: { id: 'player' } }));
  await auth.getValidAccessToken();
  expect(auth.hasRecoverySession()).toBe(true);
  await auth.signOut();
  vi.stubGlobal('fetch', async () => Response.json({ error: 'Authentication service unavailable' }, { status: 503 }));
  await expect(auth.getValidAccessToken()).rejects.toThrow();
});
it('does not reinstall an MFA response after logout', async () => {
  let complete!: (response: Response) => void;
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path === '/api/auth/session') return Response.json({ signed_out: true });
    if (path.endsWith('/challenge')) return Response.json({ id: 'challenge' });
    if (path.endsWith('/verify')) return new Promise<Response>(resolve => { complete = resolve; });
    return Response.json({ access_token: 'initial', expires_in: 3600 });
  });
  await auth.signIn({ email: 'player@example.invalid', password: 'password' });
  const verify = auth.verifyTotp('factor', '123456');
  await vi.waitFor(() => expect(complete).toBeTypeOf('function'));
  await auth.signOut();
  complete(Response.json({ access_token: 'late-mfa', expires_in: 3600 }));
  await expect(verify).rejects.toThrow();
  expect(auth.hasSession()).toBe(false);
});
it('keeps shared pending email actions when another tab announces a session change', () => {
  const values = new Map<string, string>([['rpg.pending-account-action', '{"kind":"reactivate","userId":"player"}']]);
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, removeItem: (key: string) => values.delete(key) });
  vi.stubGlobal('window', new EventTarget());
  let receive!: (event: MessageEvent) => void;
  class Channel {
    onmessage: ((event: MessageEvent) => void) | null = null;
    constructor() { receive = event => this.onmessage?.(event); }
    postMessage() {}
    close() {}
  }
  vi.stubGlobal('BroadcastChannel', Channel);
  const changed = vi.fn();
  const unsubscribe = auth.subscribeSessionChanges(changed);
  receive(new MessageEvent('message', { data: 'changed' }));
  window.dispatchEvent(Object.assign(new Event('storage'), { key: 'bifrost:session-change', newValue: 'switch' }));
  receive(new MessageEvent('message', { data: { type: 'changed', id: 'switch' } }));
  expect(changed).toHaveBeenCalledTimes(2);
  expect(values.has('rpg.pending-account-action')).toBe(true);
  unsubscribe();
});
