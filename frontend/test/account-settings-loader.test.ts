import { afterEach, expect, it, vi } from 'vitest';
import { loadAccountSettings } from '../src/features/account/account-settings-loader';
vi.mock('../src/supabase-auth', () => ({ getValidAccessToken: async () => 'test-token' }));
afterEach(() => vi.unstubAllGlobals());

it('loads inactive recovery without requesting the protected profile', async () => {
  const account = { user_id: 'user', email: 'user@example.invalid', is_active: false,
    profile: { username: null, display_name: 'Conta desativada', phone: null }, owned_systems: [], incoming_transfers: [] };
  const paths: string[] = [];
  vi.stubGlobal('fetch', async (path: string) => {
    paths.push(path);
    if (path !== '/api/v1/me/account') return Response.json({ error: 'Account is deactivated' }, { status: 403 });
    return Response.json(account);
  });
  const result = await loadAccountSettings();
  expect(result.account.is_active).toBe(false);
  expect(result.profile).toBeNull();
  expect(paths).toEqual(['/api/v1/me/account']);
});
