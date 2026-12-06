// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CharacterGallery } from '../src/features/characters/character-gallery';

vi.mock('../src/features/shell/app-header', () => ({ AppHeader: () => createElement('header', null, 'Bifrost') }));
vi.mock('next/link', () => ({ default: (props: Record<string, unknown>) => createElement('a', props) }));
const onCreate = vi.fn(), onEnter = vi.fn(), onConfigureLobby = vi.fn();
let root: Root, host: HTMLDivElement;
const characters = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `char-${i}`, game_system_id: 'system', character_name: `Personagem ${i}`, attributes: {}, status: 'active' as const }));
async function render(count: number, owner = false) {
  await act(async () => root.render(createElement(CharacterGallery, { systemName: 'Crônicas', fields: [], characters: characters(count), selectedCharacterId: 'char-0', experienceByCharacterId: { 'char-0': 7 }, onCreate, onEnter, onConfigureLobby: owner ? onConfigureLobby : undefined, headerAction: createElement('a', { href: '/rooms' }, 'Salas de RPG') })));
}
async function click(selector: string) { await act(async () => host.querySelector<HTMLButtonElement>(selector)!.click()); }
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

describe('empty character gallery', () => {
  it('offers a named creation state without decorative slots or empty selection controls', async () => {
    await render(0);
    expect(host.querySelector('.character-gallery-empty h2')?.textContent).toBe('Crie seu primeiro personagem');
    expect(host.textContent).toContain('Seu próximo aventureiro começa aqui.');
    expect(host.querySelector('.character-card-placeholder')).toBeNull();
    expect(host.querySelector('.character-grid')).toBeNull();
    expect(host.querySelector('.character-carousel-control')).toBeNull();
    await click('.character-gallery-empty button');
    expect(onCreate).toHaveBeenCalledTimes(1); expect(onEnter).not.toHaveBeenCalled();
  });

  it('preserves footer creation, context actions and optional owner configuration in the empty state', async () => {
    await render(0, true);
    expect(host.querySelector('a[href="/rooms"]')).not.toBeNull();
    await click('.character-gallery-footer button'); expect(onCreate).toHaveBeenCalledTimes(1);
    await click('.character-gallery-owner-button'); expect(onConfigureLobby).toHaveBeenCalledTimes(1);
    await render(0); expect(host.querySelector('.character-gallery-owner-button')).toBeNull();
  });

  it.each([1, 5, 6, 7])('preserves cards, level, selected state and entry for %i characters', async count => {
    await render(count);
    expect(host.querySelector('.character-gallery-empty')).toBeNull();
    expect(host.querySelectorAll('.character-portal-button')).toHaveLength(count);
    expect(host.querySelector('.character-card-selected h2')?.textContent).toBe('Personagem 0');
    expect(host.textContent).toContain('Nível 7');
    expect(Boolean(host.querySelector('.character-carousel-next'))).toBe(count > 5);
    await click('button[aria-label="Entrar com Personagem 0"]');
    expect(onEnter).toHaveBeenCalledWith('char-0'); expect(onCreate).not.toHaveBeenCalled();
  });

  it('preserves desktop paging in both directions', async () => {
    await render(7); await click('.character-carousel-next');
    const visible = () => [...host.querySelectorAll('article:not(.character-card-create):not([data-page-hidden]) h2')].map(n => n.textContent);
    expect(visible()).toEqual(['Personagem 5', 'Personagem 6']);
    await click('.character-carousel-previous');
    expect(visible()).toEqual(['Personagem 0', 'Personagem 1', 'Personagem 2', 'Personagem 3', 'Personagem 4']);
  });

  it.each([0, 1, 4, 5, 6, 7, 10, 11])('offers one creation card only for a partial final page (%i characters)', async count => {
    await render(count);
    const card = host.querySelector<HTMLElement>('.character-card-create');
    const partial = count > 0 && count % 5 !== 0;
    expect(host.querySelectorAll('.character-card-placeholder')).toHaveLength(0);
    expect(host.querySelectorAll('.character-card-create')).toHaveLength(partial ? 1 : 0);
    expect(host.querySelectorAll('.character-portal-button')).toHaveLength(count);
    if (card) {
      expect(card.querySelector('h2')?.textContent).toBe('Novo personagem');
      expect(card.textContent).toContain('Comece outra aventura neste sistema.');
      expect(card.dataset.pageHidden).toBe(count > 5 ? 'true' : undefined);
      await click('.character-card-create button');
      expect(onCreate).toHaveBeenCalledTimes(1); expect(onEnter).not.toHaveBeenCalled();
      expect(card.querySelector('.character-card-level')).toBeNull();
      expect(card.classList.contains('character-card-selected')).toBe(false);
    }
  });

  it.each([5, 6, 7, 10, 11])('keeps page count and shows creation only on the final partial page (%i)', async count => {
    await render(count);
    const pages = Math.ceil(count / 5);
    for (let page = 0; page < pages; page++) {
      const actual = [...host.querySelectorAll('article:not(.character-card-create):not([data-page-hidden]) h2')].map(n => n.textContent);
      expect(actual).toEqual(characters(count).slice(page * 5, (page + 1) * 5).map(c => c.character_name));
      const creation = host.querySelector('.character-card-create:not([data-page-hidden])');
      expect(Boolean(creation)).toBe(count % 5 !== 0 && page === pages - 1);
      expect(Boolean(host.querySelector('.character-carousel-next'))).toBe(page < pages - 1);
      if (page < pages - 1) await click('.character-carousel-next');
    }
    for (let page = pages - 1; page > 0; page--) await click('.character-carousel-previous');
    expect(host.querySelector('.character-carousel-previous')).toBeNull();
    expect(host.querySelector('.character-card-create:not([data-page-hidden])')).toBeNull();
  });
});
