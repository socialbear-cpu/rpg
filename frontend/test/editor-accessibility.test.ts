import { createElement, type KeyboardEvent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CharacterSheetBuilder } from '../src/features/system-creation/character-sheet-builder.js';
import type { CharacterSheetDefinition } from '../src/api.js';
import { handleTabListKeyDown } from '../src/features/shell/tab-navigation.js';
import { SystemPresentationFields } from '../src/features/system-creation/system-presentation-fields.js';

const definition: CharacterSheetDefinition = { version: 1, steps: [{
  key: 'identity', label: 'Identidade', position: 0,
  components: [
    { key: 'art', label: 'Aparência', type: 'visual_composition', composition_key: 'composition_1', position: 0, width: 'full', required: false, show_on_card: false },
    { key: 'history', label: 'História', type: 'visual_composition', composition_key: 'composition_2', position: 1, width: 'full', required: false, show_on_card: false },
    { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'canvas', composition_key: 'composition_1', position: 2, width: 'full', required: false, show_on_card: false, options: [{ label: 'Floresta', value: 'forest', x: 5, y: 5, width: 28, height: 35 }] },
  ],
  elements: [{ key: 'caption', type: 'text', text: 'Seu retrato', x: 5, y: 5, width: 30, height: 20, rotation: 0, composition_key: 'composition_1' }],
}] };

describe('sheet editor accessibility', () => {
  it('connects mode and image errors to their controls without changing the validation rules', () => {
    const html = renderToStaticMarkup(createElement(SystemPresentationFields, {
      playMode: [], tags: [], imagePreviewUrl: null, focusX: 50, focusY: 50,
      onPlayModeChange: vi.fn(), onTagsChange: vi.fn(), onImageChange: vi.fn(), onRemoveImage: vi.fn(), onFocusXChange: vi.fn(), onFocusYChange: vi.fn(),
      modeError: 'Escolha ao menos uma modalidade.', imageError: 'Imagem inválida.',
    }));
    const controls = [...html.matchAll(/<input[^>]*aria-invalid="true"[^>]*>/g)].map(([tag]) => tag);
    expect(controls).toHaveLength(3);
    for (const control of controls) {
      const errorId = control.match(/aria-describedby="([^"]+)"/)?.[1];
      expect(errorId).toBeTruthy();
      expect(html).toContain(`id="${errorId}"`);
    }
  });
  it('exposes existing artwork and visual choices as named selection buttons, not form submissions', () => {
    const html = renderToStaticMarkup(createElement(CharacterSheetBuilder, { definition, onChange: vi.fn() }));
    expect(html).toMatch(/<button[^>]*type="button"[^>]*aria-label="Editar texto: Seu retrato"/);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*aria-label="Editar opção: Floresta"/);
  });

  it('associates each composition tab with a panel and keeps only the selected tab in the tab sequence', () => {
    const html = renderToStaticMarkup(createElement(CharacterSheetBuilder, { definition, onChange: vi.fn() }));
    const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map(([tag]) => tag);
    expect(tabs).toHaveLength(2);
    expect(tabs[0]).toContain('tabindex="0"');
    expect(tabs[1]).toContain('tabindex="-1"');
    for (const tab of tabs) {
      const id = tab.match(/id="([^"]+)"/)?.[1];
      const panelId = tab.match(/aria-controls="([^"]+)"/)?.[1];
      expect(id).toBeTruthy(); expect(panelId).toBeTruthy();
      expect(html).toContain(`id="${panelId}"`);
      expect(html).toContain(`aria-labelledby="${id}"`);
    }
  });
});

describe('tab keyboard navigation', () => {
  it.each([['ArrowRight', 2, 0], ['ArrowLeft', 0, 2], ['Home', 2, 0], ['End', 0, 2]] as const)('handles %s from tab %s', (key, current, next) => {
    const controls = Array.from({ length: 3 }, (_, index) => ({ contains: (target: unknown) => target === index, focus: vi.fn(), click: vi.fn() }));
    const preventDefault = vi.fn();
    handleTabListKeyDown({ key, target: current, preventDefault, currentTarget: { querySelectorAll: () => controls } } as unknown as KeyboardEvent<HTMLElement>);
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(controls[next].focus).toHaveBeenCalledOnce();
    expect(controls[next].click).toHaveBeenCalledOnce();
    expect(controls.filter((_, index) => index !== next).every(control => control.click.mock.calls.length === 0)).toBe(true);
  });
});
