// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RpgApp } from '../app/rpg-app';

const api = vi.hoisted(() => ({
  list: vi.fn(), cover: vi.fn(), remove: vi.fn(), clear: vi.fn(), replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: api.replace }) }));
vi.mock('../src/api', () => ({
  getGameSystems: api.list, deleteGameSystemCover: api.cover, deleteGameSystem: api.remove,
}));
vi.mock('../src/supabase-auth', () => ({
  consumeAuthCallback: () => ({}), hasRecoverySession: () => false, hasSession: () => true,
  sessionRequiresMfa: () => false, getCurrentAuthUser: async () => ({ id: 'u' }),
  consumeSystemDeletionConfirmation: () => ({ systemName: 'Aurora', systemId: 's', userId: 'u' }),
  clearPendingSystemDeletion: api.clear,
}));

const host = document.createElement('div');
let root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  vi.clearAllMocks();
  api.remove.mockResolvedValue({ status: 'deleted' });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(host);
  await act(async () => root.render(createElement(RpgApp)));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});
async function click(label: string) {
  await act(async () => {
    Array.from(host.querySelectorAll('button')).find(b => b.textContent === label)!.click();
  });
}
it('cancels after email confirmation without deleting anything', async () => {
  await click('Cancelar exclusão');
  expect(api.clear).toHaveBeenCalledOnce();
  expect(api.replace).toHaveBeenCalledWith('/dashboard');
  expect(api.list).not.toHaveBeenCalled();
  expect(api.remove).not.toHaveBeenCalled();
  expect(api.cover).not.toHaveBeenCalled();
});
it('stops before removing the cover if the confirmed name changed', async () => {
  api.list.mockResolvedValue({ systems: [{ id: 's', name: 'Outro', cover_image_path: 'capa' }] });
  await click('Confirmar exclusão permanente');
  expect(api.cover).not.toHaveBeenCalled();
  expect(api.remove).not.toHaveBeenCalled();
  expect(host.querySelector('[role=alert]')?.textContent).toContain('nome');
});
it('only removes the confirmed system', async () => {
  api.list.mockResolvedValue({ systems: [{ id: 'other', name: 'Aurora' }, { id: 's', name: 'Aurora' }] });
  await click('Confirmar exclusão permanente');
  expect(api.remove).toHaveBeenCalledExactlyOnceWith('s');
  expect(api.replace).toHaveBeenCalledWith('/dashboard');
});

const covered = { id: 's', name: 'Aurora', cover_image_path: 's/capa.webp' };
it.each(['rejected', 'unconfirmed'])('preserves the cover on %s deletion', async outcome => {
  api.list.mockResolvedValue({ systems: [covered] });
  if (outcome === 'rejected') api.remove.mockRejectedValueOnce(new Error('Falha'));
  else api.remove.mockResolvedValueOnce({});
  await click('Confirmar exclusão permanente');
  expect(api.cover).not.toHaveBeenCalled();
  expect(api.clear).not.toHaveBeenCalled();
  expect(api.replace).not.toHaveBeenCalled();
  expect(host.querySelector('[role=alert]')).toBeTruthy();
});
it('cleans up the exact cover only after confirmed deletion', async () => {
  api.list.mockResolvedValue({ systems: [covered] });
  await click('Confirmar exclusão permanente');
  expect(api.cover).toHaveBeenCalledExactlyOnceWith(covered.cover_image_path);
  expect(api.remove).toHaveBeenCalledBefore(api.cover);
  expect(api.replace).toHaveBeenCalledWith('/dashboard');
});
it('does not offer another deletion after a cleanup failure', async () => {
  api.list.mockResolvedValue({ systems: [covered] });
  api.cover.mockRejectedValueOnce(new Error('Falha'));
  await click('Confirmar exclusão permanente');
  expect(api.clear).toHaveBeenCalledOnce();
  expect(host.textContent).toContain('Sistema excluído');
  expect(host.textContent).not.toContain('Confirmar exclusão permanente');
  await click('Voltar aos sistemas');
  expect(api.replace).toHaveBeenCalledWith('/dashboard');
});
