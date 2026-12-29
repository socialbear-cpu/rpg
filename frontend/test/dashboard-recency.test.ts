// @vitest-environment jsdom
import { act, createElement, type AnchorHTMLAttributes } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveAdventure } from '../src/features/dashboard/adventure';
import { Dashboard } from '../src/features/dashboard/dashboard';

const mocks = vi.hoisted(() => ({ systems: vi.fn(), memberships: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push, replace: vi.fn() }) }));
vi.mock('next/link', () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => createElement('a', props) }));
vi.mock('../src/api', () => ({ getGameSystems: mocks.systems, getMySystemMemberships: mocks.memberships, getGameSystemCoverUrl: () => null }));
vi.mock('../src/features/shell/app-header', () => ({ AppHeader: () => createElement('header', null, 'Bifrost') }));
const key = (user: string) => `bifrost:recent-systems:v1:${user}`;
const systems = ['first', 'second', 'paused'].map(id => ({ id, slug: id, name: id, description: null, is_active: id !== 'paused' }));
let root: Root, host: HTMLDivElement;
async function render(userId?: string) { await act(async () => { root.render(createElement(Dashboard, { userId, onLogout: vi.fn() })); }); }
const order = () => [...host.querySelectorAll('.worlds-stop h2')].map(n => n.textContent);
async function click(label: string) { await act(async () => { host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click(); }); }

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.clearAllMocks(); localStorage.clear();
  mocks.systems.mockResolvedValue({ systems }); mocks.memberships.mockResolvedValue({ memberships: [{ game_system_id: 'first', game_system_name: 'first', role: 'owner' }], is_platform_admin: false });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => { root.unmount(); }); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('dashboard per-account recency', () => {
  it('highlights the last accessible active adventure and continues through the existing entry flow', async () => {
    localStorage.setItem(key('a'), JSON.stringify({ version: 1, ids: ['missing', 'paused', 'second'] }));
    await render('a');
    const carousel = host.querySelector('.runic-carousel')!;
    expect(carousel.textContent).toContain('Última aventura acessada');
    expect(carousel.textContent).toContain('second');
    expect(carousel.textContent).not.toContain('Seu papel:');
    await click('Continuar aventura em second');
    expect(mocks.push).toHaveBeenCalledWith('/systems/second/characters');
    expect(JSON.parse(localStorage.getItem(key('a'))!).ids[0]).toBe('missing');
  });

  it('keeps the original fallback without a usable history until the player actually enters', async () => {
    localStorage.setItem(key('a'), JSON.stringify({ version: 1, ids: ['missing', 'paused'] }));
    await render('a');
    expect(host.querySelector('.runic-carousel')!.textContent).toContain('A mesa está pronta.');
    await click('Jogar no sistema first');
    expect(host.querySelector('.runic-carousel')!.textContent).not.toContain('Última aventura acessada');
    await render('b');
    expect(host.querySelector('.runic-carousel')!.textContent).not.toContain('Última aventura acessada');
  });

  it('restores this account history while preserving archived placement', async () => {
    localStorage.setItem(key('a'), JSON.stringify({ version: 1, ids: ['paused', 'second', 'missing'] }));
    await render('a'); expect(order()).toEqual(['second', 'first', 'paused']);
  });

  it('defers recording until admission and keeps all destinations and role actions', async () => {
    await render('a'); await click('Gerenciar first'); await click('Criar novo sistema');
    expect(localStorage.getItem(key('a'))).toBeNull();
    await click('Jogar no sistema second');
    expect(localStorage.getItem(key('a'))).toBeNull();
    expect(order()).toEqual(['first', 'second', 'paused']);
    expect(mocks.push.mock.calls.map(a => a[0])).toEqual(['/dashboard/systems/first/manage', '/dashboard/systems/new', '/systems/second/characters']);
    expect(host.textContent).toContain('Seu papel: Mestre'); expect(host.querySelector('button[aria-label="Jogar no sistema paused"]')).toBeNull();
  });

  it('clears the projection on account changes and identity removal', async () => {
    localStorage.setItem(key('a'), JSON.stringify({ version: 1, ids: ['second'] }));
    localStorage.setItem(key('b'), JSON.stringify({ version: 1, ids: ['first'] }));
    await render('a'); expect(order()).toEqual(['second', 'first', 'paused']);
    await render('b'); expect(order()).toEqual(['first', 'second', 'paused']);
    await render(); expect(order()).toEqual(['first', 'second', 'paused']);
    await click('Jogar no sistema second'); expect(localStorage.length).toBe(2);
  });

  it('still navigates without reordering when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    await render('a'); await click('Jogar no sistema second');
    expect(mocks.push).toHaveBeenCalledWith('/systems/second/characters'); expect(order()).toEqual(['first', 'second', 'paused']);
  });

  it('recovers persisted opening order after remounting', async () => {
    await render('a'); await click('Jogar no sistema second');
    saveAdventure('a','second',{characterId:'hero',mode:'chat',roomId:null});
    await act(async () => { root.unmount(); }); root = createRoot(host);
    await render('a'); expect(order()).toEqual(['second', 'first', 'paused']);
    expect(mocks.systems).toHaveBeenCalledTimes(2); expect(mocks.memberships).toHaveBeenCalledTimes(2);
  });
});
