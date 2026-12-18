import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { CharacterSheetStep } from '../src/api';
import { CharacterSheetStepRenderer } from '../src/features/character-sheet/character-sheet-step-renderer';
import { CharacterRecord } from '../src/features/characters/character-record';
import { getCharacterSheetOptionLayout } from '../src/features/character-sheet/visual-layout';

const choice = (key: string, composition: string) => ({
  key, label: key, type: 'single_select' as const, presentation: 'canvas' as const,
  composition_key: composition, required: false, position: 0, width: 'full' as const, show_on_card: false,
  options: [{ label: `${key} opção`, x: 20, y: 30, width: 25, height: 35, rotation: 15 }],
});

describe('sheet layout regressions', () => {
  it('renders independent legacy choice-only compositions without requiring decorative elements', () => {
    const step: CharacterSheetStep = { key: 'step', label: 'Ficha', position: 0, components: [choice('first', 'front'), choice('second', 'back')] };
    const html = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values: {}, onValueChange: vi.fn(), mode: 'entry' }));
    expect(html.match(/aria-label="Composição visual da ficha"/g)).toHaveLength(2);
    expect(html.match(/>Ampliar composição<\/button>/g)).toHaveLength(2);
    expect(html).toContain('first opção');
    expect(html).toContain('second opção');
    expect(html.match(/left:20%;top:30%;width:25%;height:35%;transform:rotate\(15deg\)/g)).toHaveLength(2);
    const [first, second] = html.split('</section>');
    expect(first).toContain('first opção');
    expect(first).not.toContain('second opção');
    expect(second).toContain('second opção');
    expect(second).not.toContain('first opção');
  });

  it('also renders a choice-only legacy composition alongside an element-only composition', () => {
    const step: CharacterSheetStep = { key: 'step', label: 'Ficha', position: 0, components: [choice('choice', 'back')],
      elements: [{ key: 'title', composition_key: 'front', type: 'text', text: 'Frente', x: 10, y: 10, width: 20, height: 20, rotation: 0 }] };
    const html = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values: {}, onValueChange: vi.fn(), mode: 'preview' }));
    expect(html.match(/aria-label="Composição visual da ficha"/g)).toHaveLength(2);
    expect(html).toContain('choice opção');
    expect(html).toContain('Frente');
  });

  it('honors composition visibility in the final record including its canvas choice summaries', () => {
    const step: CharacterSheetStep = { key: 'step', label: 'Ficha', position: 0, components: [
      { key: 'hidden', label: 'Arte oculta', type: 'visual_composition', composition_key: 'hidden_art', required: false, position: 0, width: 'full', show_on_card: false,
        condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
      choice('hidden_choice', 'hidden_art'),
    ], elements: [{ key: 'title', composition_key: 'hidden_art', type: 'text', text: 'Segredo visual', x: 10, y: 10, width: 20, height: 20, rotation: 0 }] };
    const render = (origin: string) => renderToStaticMarkup(createElement(CharacterRecord, {
      character: { id: 'char', game_system_id: 'system', character_name: 'Teste', status: 'active', attributes: { origin, hidden_choice: 'hidden_choice opção' } },
      definition: { version: 1, steps: [step] }, experience: null, inventory: null, activeTab: 'sheet', onTabChange: vi.fn(), loading: false,
      sheetError: null, inventoryError: null, onRefresh: vi.fn(), onClose: vi.fn(),
    }));
    expect(render('field')).not.toContain('Segredo visual');
    expect(render('field')).not.toContain('hidden_choice');
    expect(render('city')).toContain('Segredo visual');
    expect(render('city')).toContain('hidden_choice opção');
  });

  it('does not expose orphaned artwork outside hidden compositions in the character record', () => {
    const step: CharacterSheetStep = { key: 'step', label: 'Ficha', position: 0, components: [
      { key: 'hidden', label: 'Arte oculta', type: 'visual_composition', composition_key: 'hidden_art', required: false, position: 0, width: 'full', show_on_card: false,
        condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
      { key: 'other', label: 'Outra arte', type: 'visual_composition', composition_key: 'other_art', required: false, position: 1, width: 'full', show_on_card: false,
        condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
    ], elements: [
      { key: 'orphan', type: 'text', text: 'Não deve aparecer', x: 10, y: 10, width: 20, height: 20, rotation: 0 },
      { key: 'invalid', composition_key: 'missing', type: 'text', text: 'Nem este', x: 10, y: 10, width: 20, height: 20, rotation: 0 },
    ] };
    const html = renderToStaticMarkup(createElement(CharacterRecord, {
      character: { id: 'char', game_system_id: 'system', character_name: 'Teste', status: 'active', attributes: { origin: 'field' } },
      definition: { version: 1, steps: [step] }, experience: null, inventory: null, activeTab: 'sheet', onTabChange: vi.fn(), loading: false,
      sheetError: null, inventoryError: null, onRefresh: vi.fn(), onClose: vi.fn(),
    }));

    expect(html).not.toContain('Não deve aparecer');
    expect(html).not.toContain('Nem este');
    expect(html).toContain('Esta ficha ainda não possui campos preenchidos ou visíveis.');
  });

  it('keeps all default options inside the canvas without overlap up to the supported maximum', () => {
    for (let count = 1; count <= 50; count++) {
      const layouts = Array.from({ length: count }, (_, i) => getCharacterSheetOptionLayout({ label: `Opção ${i}` }, i, count));
      for (const layout of layouts) {
        expect(layout.x + layout.width).toBeLessThanOrEqual(100);
        expect(layout.y + layout.height).toBeLessThanOrEqual(100);
      }
      for (let i = 0; i < layouts.length; i++) for (let j = i + 1; j < layouts.length; j++) {
        const a = layouts[i]!, b = layouts[j]!;
        expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
      }
    }
  });

  it('preserves explicit intentional overlap and rotation-related coordinates', () => {
    const option = { label: 'Sobreposto', x: 10, y: 20, width: 60, height: 50, rotation: 30 };
    expect(getCharacterSheetOptionLayout(option, 0, 16)).toEqual({ x: 10, y: 20, width: 60, height: 50 });
    expect(getCharacterSheetOptionLayout(option, 1, 16)).toEqual(getCharacterSheetOptionLayout(option, 0, 16));
  });
});
