// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { filterDashboardSystems } from '../src/features/dashboard/system-filters';
import { SystemsSection } from '../src/features/dashboard/systems-section';
import type { GameSystem, SystemRole } from '../src/api';

const fantasy = { slug: 'fantasia', label: 'Fantasia' };
const futuristic = { slug: 'futurista', label: 'Futurista' };
const systems: GameSystem[] = [
  { id: 'b', slug: 'b', name: 'Órbita de Aço', description: null, is_public: true, tags: [futuristic] },
  { id: 'a', slug: 'a', name: 'Aventura Lunar', description: null, is_public: false, tags: [fantasy, futuristic] },
  { id: 'c', slug: 'c', name: 'Lunar em pausa', description: null, is_active: false, tags: [fantasy] },
];
const roles = new Map<string, SystemRole>([['b', 'owner'], ['a', 'user']]);
const all = { query: '', themes: [], visibility: 'all' } as const;
let host: HTMLDivElement, root: Root;
const onCreate = vi.fn();
async function render(status: 'ready' | 'loading' | 'error' = 'ready', items = systems) {
  await act(async () => root.render(createElement(SystemsSection, { systems: items, loading: false, error: null, onCreate, onEnter: vi.fn(), systemRoles: roles, rolesStatus: status })));
}
const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
async function click(element: HTMLElement) { await act(async () => { element.focus(); element.click(); }); }
async function search(value: string) {
  const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); });
}
const inputFor = (text: string) => [...host.querySelectorAll('label')].find(label => label.textContent === text)!.querySelector<HTMLInputElement>('input')!;
const cardNames = () => [...host.querySelectorAll('.worlds-stop h2')].map(element => element.textContent);
const clear = () => [...host.querySelectorAll('button')].find(b => b.textContent === 'Limpar filtros')!;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.clearAllMocks();
  // JSDOM has no native dialog API; focus trapping and geometry are checked in the browser.
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal'); Reflect.deleteProperty(HTMLDialogElement.prototype, 'close'); });

describe('dashboard discovery filters', () => {
  it('matches partial names ignoring accents and case while preserving recency order', () => {
    expect(filterDashboardSystems(systems, { ...all, query: '  ORBITA de aCO ' }).map(s => s.id)).toEqual(['b']);
    expect(filterDashboardSystems(systems, { ...all, query: 'lunar' }).map(s => s.id)).toEqual(['a', 'c']);
    expect(filterDashboardSystems(systems, all)).toEqual(systems);
    expect(systems.map(s => s.id)).toEqual(['b', 'a', 'c']);
  });
  it('uses OR between selected themes and AND between query and access', () => {
    expect(filterDashboardSystems(systems, { query: 'lunar', themes: ['fantasia'], visibility: 'private' }).map(s => s.id)).toEqual(['a']);
    expect(filterDashboardSystems(systems, { ...all, themes: ['fantasia', 'futurista'] }).map(s => s.id)).toEqual(['b', 'a', 'c']);
    expect(filterDashboardSystems(systems, { ...all, visibility: 'public' }).map(s => s.id)).toEqual(['b']);
    expect(filterDashboardSystems(systems, { ...all, visibility: 'private' }).map(s => s.id)).toEqual(['a']);
  });
  it('never invents privacy or thematic metadata', () => {
    const unknown = [{ ...systems[2], tags: undefined, is_public: undefined }];
    expect(filterDashboardSystems(unknown, all)).toHaveLength(1);
    for (const filters of [{ ...all, visibility: 'private' as const }, { ...all, visibility: 'public' as const }, { ...all, themes: ['fantasia'] }]) {
      expect(filterDashboardSystems(unknown, filters)).toEqual([]);
    }
  });
  it('opens a labelled native filter dialog with decorative runes and discovery controls', async () => {
    await render();
    expect(host.querySelector('section')?.getAttribute('aria-labelledby')).toBe('systems-title');
    expect(host.querySelector<HTMLInputElement>('input[type="search"]')!.placeholder).toBe('Pesquisar sistemas…');
    const trigger = button('Filtrar sistemas');
    const panel = host.querySelector<HTMLDialogElement>('.worlds-filter-panel')!;
    expect(panel.tagName).toBe('DIALOG');
    expect(panel.open).toBe(false);
    await click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(panel.open).toBe(true);
    expect(panel.getAttribute('aria-modal')).toBe('true');
    expect(panel.querySelector('.worlds-filter-runes')!.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelector('[aria-label="Papel no sistema"]')).toBeNull();
    expect([...panel.querySelectorAll('legend')].map(e => e.textContent?.trim())).toEqual(['Temáticas', 'Acesso']);
    expect(panel.textContent).toContain('Sistemas privados podem exigir senha, convite ou aprovação.');
    expect(panel.querySelectorAll('input[type="checkbox"]')).toHaveLength(2);
    expect(panel.textContent!.match(/Fantasia/g)!.length).toBe(1);
  });
  it('preserves filters on close, displays removable selections and restores focus on Escape', async () => {
    await render(); await click(button('Filtrar sistemas'));
    await click(inputFor('Fantasia')); await click(inputFor('Privados'));
    expect(cardNames()).toEqual(['Aventura Lunar']);
    await act(async () => inputFor('Privados').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(host.querySelector<HTMLDialogElement>('.worlds-filter-panel')!.open).toBe(false);
    expect(document.activeElement).toBe(button('Filtrar sistemas'));
    expect(cardNames()).toEqual(['Aventura Lunar']);
    await click(button('Remover temática Fantasia'));
    expect(document.activeElement).toBe(button('Filtrar sistemas'));
    await click(button('Remover filtro de acesso Privados'));
    expect(cardNames()).toHaveLength(3);
    expect(button('Filtrar sistemas').getAttribute('aria-describedby')).toBeNull();
  });
  it('closes with the explicit button or native cancel while preserving selections and focus', async () => {
    await render(); await click(button('Filtrar sistemas')); await click(inputFor('Fantasia'));
    await click(button('Fechar filtros'));
    expect(host.querySelector<HTMLDialogElement>('dialog')!.open).toBe(false);
    expect(document.activeElement).toBe(button('Filtrar sistemas'));
    await click(button('Filtrar sistemas'));
    await act(async () => host.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true })));
    expect(host.querySelector<HTMLDialogElement>('dialog')!.open).toBe(false);
    expect(cardNames()).toEqual(['Aventura Lunar', 'Lunar em pausa']);
  });
  it('clears only the query, preserving the applied filters and restoring focus', async () => {
    await render();
    await search('pausa');
    expect(clear()).toBeUndefined();
    await click(button('Filtrar sistemas'));
    await click(inputFor('Fantasia'));
    await click(button('Fechar filtros'));
    expect(cardNames()).toEqual(['Lunar em pausa']);
    await click(button('Limpar pesquisa'));
    expect(cardNames()).toEqual(['Aventura Lunar', 'Lunar em pausa']);
    expect(button('Limpar pesquisa')).toBeNull();
    expect(document.activeElement).toBe(host.querySelector('input[type="search"]'));
  });
  it('keeps creation with zero matches and clears all criteria including the query', async () => {
    await render(); await click(button('Filtrar sistemas')); await click(inputFor('Fantasia')); await click(inputFor('Privados'));
    await search('inexistente'); expect(cardNames()).toEqual([]);
    expect(host.textContent).toContain('Nenhum sistema corresponde');
    await click(button('Criar novo sistema')); expect(onCreate).toHaveBeenCalledOnce();
    await click(clear());
    expect(cardNames()).toEqual(systems.map(s => s.name));
    expect(host.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
    expect(document.activeElement).toBe(host.querySelector('input[type="search"]'));
  });
  it.each(['loading', 'error'] as const)('discovery filters still work with memberships %s and never invent roles', async status => {
    await render(status); await click(button('Filtrar sistemas'));
    await click(inputFor('Futurista')); await click(inputFor('Públicos'));
    expect(cardNames()).toEqual(['Órbita de Aço']);
    expect(host.textContent).not.toContain('Seu papel:');
    expect(inputFor('Públicos').disabled).toBe(false);
  });
  it('supports systems with no tags and preserves the original empty state', async () => {
    await render('ready', systems.map(s => ({ ...s, tags: [] })));
    await click(button('Filtrar sistemas'));
    expect(host.textContent).toContain('Nenhuma temática informada nos sistemas disponíveis.');
    expect(host.querySelectorAll('input[name$="-mode"]')).toHaveLength(0);
    await render('ready', []);
    expect(host.textContent).toContain('Toda ponte leva a uma história.');
    expect(host.querySelector('input[type="search"]')).toBeNull();
  });
});
