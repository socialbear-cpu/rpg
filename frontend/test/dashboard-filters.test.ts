// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { filterDashboardSystems } from '../src/features/dashboard/system-filters';
import { SystemsSection } from '../src/features/dashboard/systems-section';
import type { GameSystem, SystemRole } from '../src/api';

const systems: GameSystem[] = [
  { id: 'b', slug: 'b', name: 'Órbita de Aço', description: null, play_mode: ['text', 'voice'] },
  { id: 'a', slug: 'a', name: 'Aventura Lunar', description: null, play_mode: ['text'] },
  { id: 'c', slug: 'c', name: 'Lunar em pausa', description: null, play_mode: ['voice'], is_active: false },
];
const roles = new Map<string, SystemRole>([['b', 'owner'], ['a', 'user']]);
const all = { query: '', role: 'all', mode: 'all' } as const;
let host: HTMLDivElement, root: Root;
const onCreate = vi.fn();
async function render(status: 'ready' | 'loading' | 'error' = 'ready', items = systems) {
  await act(async () => root.render(createElement(SystemsSection, { systems: items, loading: false, error: null, onCreate, onEnter: vi.fn(), systemRoles: roles, rolesStatus: status })));
}
async function change(selector: string, value: string) {
  const element = host.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
  await act(async () => {
    if (element instanceof HTMLInputElement) Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(element, value);
    else element.value = value;
    element.dispatchEvent(new Event(element instanceof HTMLInputElement ? 'input' : 'change', { bubbles: true }));
  });
}
const cardNames = () => [...host.querySelectorAll('.worlds-stop h2')].map(element => element.textContent);
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

describe('dashboard search and filters', () => {
  it('presents exploration search with filters hidden behind the right-hand disclosure', async () => {
    await render();
    expect(host.querySelector('h1')!.textContent).toBe('Explorar sistemas');
    expect(host.querySelector('.worlds-section-heading button')).toBeNull();
    expect(host.querySelectorAll('button[aria-label="Criar novo sistema"]')).toHaveLength(1);
    expect(host.querySelector<HTMLInputElement>('input[type="search"]')!.placeholder).toBe('Pesquisar sistemas…');
    const disclosure = host.querySelector<HTMLDetailsElement>('.worlds-filter-disclosure')!;
    expect(disclosure).not.toBeNull();
    expect(disclosure.open).toBe(false);
    const trigger = disclosure.querySelector<HTMLElement>('summary')!;
    expect(trigger.getAttribute('aria-label')).toBe('Filtrar sistemas');
    await act(async () => trigger.click());
    expect(disclosure.open).toBe(true);
    await change('select[aria-label="Modalidade"]', 'text');
    expect(cardNames()).toEqual(['Órbita de Aço', 'Aventura Lunar']);
    await act(async () => disclosure.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(disclosure.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(cardNames()).toEqual(['Órbita de Aço', 'Aventura Lunar']);
    await act(async () => trigger.click());
    await act(async () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(disclosure.open).toBe(false);
  });

  it('matches partial names ignoring accents, case and surrounding whitespace without reordering', () => {
    expect(filterDashboardSystems(systems, { ...all, query: '  ORBITA de aCO ' }, roles).map(s => s.id)).toEqual(['b']);
    expect(filterDashboardSystems(systems, { ...all, query: 'lunar' }, roles).map(s => s.id)).toEqual(['a', 'c']);
    expect(filterDashboardSystems(systems, all, roles)).toEqual(systems);
    expect(systems.map(s => s.id)).toEqual(['b', 'a', 'c']);
  });
  it('combines query, confirmed role and inclusive modality; never infers unknown roles or modes', () => {
    expect(filterDashboardSystems(systems, { query: 'órbita', role: 'owner', mode: 'voice' }, roles).map(s => s.id)).toEqual(['b']);
    expect(filterDashboardSystems(systems, { ...all, mode: 'text' }, roles).map(s => s.id)).toEqual(['b', 'a']);
    expect(filterDashboardSystems(systems, { ...all, role: 'user' }, roles).map(s => s.id)).toEqual(['a']);
    expect(filterDashboardSystems([{ ...systems[2], play_mode: undefined }], { ...all, mode: 'voice' }, roles)).toEqual([]);
  });
  it('keeps creation, distinguishes no results and clears every criterion', async () => {
    await render();
    await change('input[type="search"]', 'inexistente');
    expect(cardNames()).toEqual([]);
    expect(host.textContent).toContain('Nenhum sistema corresponde');
    await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="Criar novo sistema"]')!.click());
    expect(onCreate).toHaveBeenCalledOnce();
    await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === 'Limpar filtros')!.click());
    expect(cardNames()).toEqual(systems.map(s => s.name));
    await change('select[aria-label="Papel no sistema"]', 'owner');
    await change('select[aria-label="Modalidade"]', 'voice');
    expect(cardNames()).toEqual(['Órbita de Aço']);
  });
  it('disables role filtering when confirmation is pending or fails, preserving the list', async () => {
    await render(); await change('select[aria-label="Papel no sistema"]', 'owner');
    await render('loading');
    expect(host.querySelector<HTMLSelectElement>('select[aria-label="Papel no sistema"]')!.disabled).toBe(true);
    expect(cardNames()).toHaveLength(3);
    await render('error'); expect(cardNames()).toHaveLength(3);
    await render('ready'); expect(cardNames()).toHaveLength(3);
  });
  it('omits modality controls when every system has the same modes and preserves the original empty state', async () => {
    await render('ready', systems.map(s => ({ ...s, play_mode: ['voice'] })));
    expect(host.querySelector('select[aria-label="Modalidade"]')).toBeNull();
    await render('ready', []);
    expect(host.textContent).toContain('Toda ponte leva a uma história.');
    expect(host.querySelector('input[type="search"]')).toBeNull();
  });
});
