// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSheetDefinition } from '../src/api';
import { CharacterSheetBuilder } from '../src/features/system-creation/character-sheet-builder';

let host: HTMLDivElement;
let root: Root;
let definition: CharacterSheetDefinition;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

function render() {
  root.render(createElement(CharacterSheetBuilder, {
    definition,
    onChange(next) {
      definition = next;
      render();
    },
  }));
}

async function choose(label: string, value: string) {
  const select = host.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('character sheet builder', () => {
  it('distinguishes visual composition tabs with duplicate labels', async () => {
    definition = {
      version: 1,
      steps: [{
        key: 'identity', label: 'Identidade', position: 0,
        components: [
          { key: 'visual_a', label: 'Composição visual', type: 'visual_composition', composition_key: 'visual_a', required: false, position: 0, width: 'full', show_on_card: false },
          { key: 'visual_b', label: 'Composição visual', type: 'visual_composition', composition_key: 'visual_b', required: false, position: 1, width: 'full', show_on_card: false },
        ],
      }],
    };
    await act(async () => render());

    expect([...host.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent)).toEqual([
      'Composição visual (1)',
      'Composição visual (2)',
    ]);
  });

  it('blocks changing the type of a field referenced by another field formula', async () => {
    definition = {
      version: 1,
      steps: [{
        key: 'identity', label: 'Identidade', position: 0,
        components: [
          { key: 'strength', label: 'Força', type: 'number', position: 0, width: 'full', required: false, show_on_card: false },
          { key: 'load', label: 'Carga', type: 'number', position: 1, width: 'full', required: false, show_on_card: false, formula: { kind: 'field', key: 'strength' } },
        ],
      }],
    };
    const onChange = vi.fn();
    await act(async () => root.render(createElement(CharacterSheetBuilder, {
      definition,
      managed: { stepKey: 'identity', fieldKey: 'strength' },
      onChange,
    })));

    const type = host.querySelector<HTMLSelectElement>('.sheet-field-type-control select')!;
    await act(async () => {
      type.value = 'short_text';
      type.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(onChange).not.toHaveBeenCalled();
    expect(definition.steps[0]!.components[0]!.type).toBe('number');
    expect(host.querySelector('[role="status"]')?.textContent).toContain('Fórmula de Carga');
  });

  it('maps ordinary list options to compositions and previews only the selected composition', async () => {
    definition = {
      version: 1,
      steps: [{
        key: 'identity', label: 'Identidade', position: 0,
        components: [
          { key: 'city_art', label: 'Arte urbana', type: 'visual_composition', composition_key: 'city_art', required: false, position: 0, width: 'full', show_on_card: false },
          { key: 'field_art', label: 'Arte rural', type: 'visual_composition', composition_key: 'field_art', required: false, position: 1, width: 'full', show_on_card: false },
          { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: true, position: 2, width: 'full', show_on_card: false, options: [
            { label: 'Cidade', value: 'city' },
            { label: 'Campo', value: 'field' },
          ] },
          { key: 'city_choice', label: 'Nova escolha', type: 'single_select', presentation: 'canvas', composition_key: 'city_art', required: false, position: 3, width: 'full', show_on_card: false, options: [
            { label: 'Centro', value: 'center', x: 5, y: 5, width: 28, height: 35, rotation: 0 },
          ] },
          { key: 'field_choice', label: 'Nova escolha', type: 'single_select', presentation: 'canvas', composition_key: 'field_art', required: false, position: 4, width: 'full', show_on_card: false, options: [
            { label: 'Sítio', value: 'farm', x: 5, y: 5, width: 28, height: 35, rotation: 0 },
          ] },
        ],
      }],
    };
    await act(async () => render());

    expect(host.querySelector('.sheet-visual-layout')).not.toBeNull();
    expect(host.querySelector('.sheet-visual-layout .sheet-selection-hint')).not.toBeNull();

    await choose('Composição visual da opção Cidade', 'city_art');
    await choose('Composição visual da opção Campo', 'field_art');
    expect(definition.steps[0]!.components.find(component => component.key === 'origin')).toMatchObject({
      type: 'single_select',
      options: [{ composition_key: 'city_art' }, { composition_key: 'field_art' }],
    });
    expect(host.querySelectorAll('.visual-sheet-preview .character-sheet-visual-component')).toHaveLength(0);

    await choose('Origem', 'city');
    expect(host.querySelectorAll('.visual-sheet-preview .character-sheet-visual-component')).toHaveLength(1);
    expect(host.querySelector('.visual-sheet-preview [aria-label="Arte urbana"]')).not.toBeNull();

    await choose('Origem', 'field');
    expect(host.querySelectorAll('.visual-sheet-preview .character-sheet-visual-component')).toHaveLength(1);
    expect(host.querySelector('.visual-sheet-preview [aria-label="Arte rural"]')).not.toBeNull();
    expect(host.querySelector('.visual-sheet-preview [aria-label="Arte urbana"]')).toBeNull();
  });

  it('removes a general-list option and offers a separate action for removing the whole list', async () => {
    definition = {
      version: 1,
      steps: [{
        key: 'identity', label: 'Identidade', position: 0,
        components: [{
          key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: false,
          position: 0, width: 'full', show_on_card: false,
          options: [{ label: 'Cidade', value: 'city' }, { label: 'Campo', value: 'field' }],
        }],
      }],
    };
    await act(async () => render());

    const removeOption = host.querySelector<HTMLButtonElement>('.sheet-list-option-row button')!;
    await act(async () => removeOption.click());
    const updatedList = definition.steps[0]!.components[0]!;
    expect(updatedList.type === 'single_select' ? updatedList.options : []).toHaveLength(1);

    const removeList = [...host.querySelectorAll('button')].find(button => button.textContent === 'Remover lista e todas as opções')!;
    await act(async () => removeList.click());
    expect(definition.steps[0]!.components).toHaveLength(0);
  });
});
