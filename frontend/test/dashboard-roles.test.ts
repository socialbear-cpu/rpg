// @vitest-environment jsdom
import { act, createElement, type AnchorHTMLAttributes } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dashboard } from '../src/features/dashboard/dashboard';
import { SystemsSection } from '../src/features/dashboard/systems-section';
import type { SystemMemberships, SystemRole } from '../src/api';

const mocks = vi.hoisted(() => ({ systems: vi.fn(), memberships: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push, replace: vi.fn() }) }));
vi.mock('next/link', () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => createElement('a', props) }));
vi.mock('../src/api', () => ({ getGameSystems: mocks.systems, getMySystemMemberships: mocks.memberships, getGameSystemCoverUrl: () => null }));
vi.mock('../src/features/shell/app-header', () => ({ AppHeader: () => createElement('header', null, 'Bifrost') }));

const system = { id: 'first', slug: 'first', name: 'Sistema primeiro', description: null };
const access = (role?: SystemRole, admin = false): SystemMemberships => ({
  is_platform_admin: admin,
  memberships: role ? [{ game_system_id: 'first', game_system_name: system.name, role }] : [],
});
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
let host: HTMLDivElement, root: Root;
async function dashboard(loadingProfile = false, userId?: string) {
  await act(async () => { root.render(createElement(Dashboard, { loadingProfile, userId, onLogout: vi.fn() })); });
}
const manage = () => host.querySelector('button[aria-label="Gerenciar Sistema primeiro"]');

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.resetAllMocks();
  mocks.systems.mockResolvedValue({ systems: [system] }); mocks.memberships.mockResolvedValue(access());
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => { root.unmount(); }); host.remove(); vi.unstubAllGlobals(); });

describe('confirmed dashboard roles', () => {
  it('distinguishes pending, absent and failed membership data and retries safely', async () => {
    const pending = deferred<SystemMemberships>();
    mocks.memberships.mockReturnValueOnce(pending.promise);
    await dashboard();
    expect(host.textContent).toContain('Verificando papel');
    await act(async () => pending.resolve(access()));
    expect(host.textContent).toContain('Sem vínculo confirmado');
    mocks.memberships.mockRejectedValueOnce(new Error('offline'));
    await dashboard(false, 'another');
    expect(host.textContent).toContain('Papel indisponível');
    expect(host.textContent).not.toContain('Sem vínculo confirmado');
    mocks.memberships.mockResolvedValueOnce(access('user'));
    await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="Tentar carregar papéis novamente"]')!.click());
    expect(host.textContent).toContain('Seu papel: Jogador');
  });

  it('reloads identity data and ignores stale system responses after switching accounts', async () => {
    const oldSystems = deferred<{ systems: typeof system[] }>();
    mocks.systems.mockReturnValueOnce(oldSystems.promise);
    mocks.memberships.mockResolvedValueOnce(access('owner'));
    await dashboard(false, 'a');
    mocks.systems.mockResolvedValueOnce({ systems: [{ ...system, id: 'other', name: 'Outra conta' }] });
    mocks.memberships.mockResolvedValueOnce(access());
    await dashboard(false, 'b');
    await act(async () => oldSystems.resolve({ systems: [system] }));
    expect(host.textContent).toContain('Outra conta');
    expect(host.textContent).not.toContain(system.name);
    expect(host.textContent).not.toContain('Seu papel: Mestre');
    expect(mocks.memberships).toHaveBeenCalledTimes(2);
  });

  it.each([['owner', 'Mestre'], ['mod', 'Moderador'], ['user', 'Jogador']] as const)('presents %s as %s with unchanged management rules', async (role, label) => {
    mocks.memberships.mockResolvedValue(access(role)); await dashboard();
    expect(host.textContent).toContain(`Seu papel: ${label}`);
    expect(Boolean(manage())).toBe(role === 'owner');
    expect(host.querySelector('button[aria-label="Jogar no sistema Sistema primeiro"]')).not.toBeNull();
  });

  it('does not turn a global admin into a master without membership', async () => {
    mocks.memberships.mockResolvedValue(access(undefined, true)); await dashboard();
    expect(host.textContent).not.toContain('Seu papel:'); expect(manage()).not.toBeNull();
  });

  it('keeps the known membership label for a global admin', async () => {
    mocks.memberships.mockResolvedValue(access('user', true)); await dashboard();
    expect(host.textContent).toContain('Seu papel: Jogador'); expect(manage()).not.toBeNull();
  });

  it('does not infer participation from a visible system', async () => {
    await dashboard(); expect(host.textContent).toContain(system.name);
    expect(host.textContent).not.toContain('Seu papel:'); expect(manage()).toBeNull();
  });

  it('does not block systems while memberships are pending', async () => {
    const pending = deferred<SystemMemberships>(); mocks.memberships.mockReturnValue(pending.promise); await dashboard();
    expect(host.querySelector('button[aria-label="Jogar no sistema Sistema primeiro"]')).not.toBeNull();
    expect(host.textContent).not.toContain('Seu papel:');
    await act(async () => { pending.resolve(access('owner')); });
    expect(host.textContent).toContain('Seu papel: Mestre');
    expect(mocks.memberships).toHaveBeenCalledTimes(1); expect(mocks.systems).toHaveBeenCalledTimes(1);
  });

  it('shows no invented role or management action after a membership failure', async () => {
    mocks.memberships.mockRejectedValue(new Error('offline')); await dashboard();
    expect(host.textContent).toContain(system.name); expect(host.textContent).not.toContain('Seu papel:'); expect(manage()).toBeNull();
  });

  it('clears the previous role when a new access load starts', async () => {
    mocks.memberships.mockResolvedValueOnce(access('owner')); await dashboard();
    expect(host.textContent).toContain('Seu papel: Mestre');
    const next = deferred<SystemMemberships>(); mocks.memberships.mockReturnValueOnce(next.promise);
    await dashboard(true); await dashboard(false);
    expect(host.textContent).not.toContain('Seu papel:'); expect(manage()).toBeNull();
    await act(async () => { next.resolve(access('user')); });
    expect(host.textContent).toContain('Seu papel: Jogador');
  });

  it.each(['resolve', 'reject'] as const)('ignores a stale %s from an ended effect generation', async outcome => {
    const old = deferred<SystemMemberships>(), next = deferred<SystemMemberships>();
    mocks.memberships.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);
    await dashboard(); await dashboard(true); await dashboard(false);
    await act(async () => { next.resolve(access('user')); });
    await act(async () => {
      if (outcome === 'resolve') old.resolve(access('owner'));
      else old.reject(new Error('old request failed'));
    });
    expect(host.textContent).toContain('Seu papel: Jogador'); expect(host.textContent).not.toContain('Seu papel: Mestre'); expect(manage()).toBeNull();
  });

  it('does not use the presentation map as a management permission', async () => {
    await act(async () => { root.render(createElement(SystemsSection, {
      systems: [system], loading: false, error: null, onCreate: vi.fn(), onEnter: vi.fn(),
      systemRoles: new Map<string, SystemRole>([['first', 'owner']]),
    })); });
    expect(host.textContent).toContain('Seu papel: Mestre'); expect(manage()).toBeNull();
  });

  it('keeps archived systems unavailable while showing a known role', async () => {
    mocks.systems.mockResolvedValue({ systems: [{ ...system, is_active: false }] });
    mocks.memberships.mockResolvedValue(access('owner')); await dashboard();
    expect(host.textContent).toContain('Seu papel: Mestre'); expect(host.textContent).toContain('Em pausa');
    expect(host.querySelector('button[aria-label="Jogar no sistema Sistema primeiro"]')).toBeNull();
  });

  it.each([['owner','/dashboard/systems/first/manage#localities'],['user','/systems/first/characters']] as const)('routes %s to the right entry point', async (role, destination) => {
    mocks.memberships.mockResolvedValue(access(role)); await dashboard();
    expect(host.textContent).not.toContain('Biblioteca de templates');
    for (const label of ['Jogar no sistema Sistema primeiro', ...(role === 'owner' ? ['Gerenciar Sistema primeiro'] : []), 'Criar novo sistema']) {
      await act(async () => { host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click(); });
    }
    expect(mocks.push.mock.calls.map(args => args[0])).toEqual([destination, ...(role === 'owner' ? ['/dashboard/systems/first/manage'] : []), '/dashboard/systems/new']);
  });
});
