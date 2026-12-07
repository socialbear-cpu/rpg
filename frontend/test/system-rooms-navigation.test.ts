// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { SystemRoomsPage } from '../src/features/chats/system-rooms-page';

const mocks = vi.hoisted(() => ({ router: { replace: vi.fn() } }));
vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }));
vi.mock('../src/features/shell/app-header', () => ({ AppHeader: () => null }));
vi.mock('../src/features/shell/page-navigation', () => ({ PageNavigation: () => null }));
vi.mock('../src/supabase-auth', () => ({ getValidAccessToken: async () => 'token' }));
vi.mock('../src/api', () => ({ getSystemChats: async () => ({ chats: [] }), getMySystemMemberships: async () => ({ memberships: [] }) }));

it('redirects the former rooms screen to the same system locality settings', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div'), root = createRoot(host);
  try {
    await act(async () => root.render(createElement(SystemRoomsPage, { systemId: 'system a' })));
    expect(mocks.router.replace).toHaveBeenCalledWith('/dashboard/systems/system%20a/manage#localities');
    expect(host.querySelector('form')).toBeNull();
  } finally { await act(async () => root.unmount()); vi.unstubAllGlobals(); }
});
