import { describe, expect, it } from 'vitest';
import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
import { sheetCreationFieldMissing, sheetFieldAppearsIn } from '@rpg/contracts/sheet-views';
import { sheetViewSteps } from './sheet-views';

const base = { width: 'full', required: false, show_on_card: false } as const;
const definition: CharacterSheetDefinition = {
  version: 1,
  steps: [{ key: 'main', label: 'Ficha', position: 0, components: [
    { ...base, key: 'map', label: 'Mapa', type: 'visual_composition', position: 0,
      composition_key: 'places', views: ['session'] },
    { ...base, key: 'place', label: 'Lugar', type: 'single_select', position: 1, required: true,
      presentation: 'canvas', composition_key: 'places', options: [{ label: 'Vila', value: 'village' }] },
    { ...base, key: 'notes', label: 'Notas', type: 'long_text', position: 2,
      access: { read: 'master', write: 'master' }, views: ['creation', 'session', 'master'] },
    { ...base, key: 'growth', label: 'Talento', type: 'number', position: 3,
      access: { read: 'player', write: 'evolution' } },
  ], elements: [{ key: 'legend', type: 'text', text: 'Mapa da vila', composition_key: 'places',
    x: 5, y: 5, width: 20, height: 10, rotation: 0 }] }],
};

describe('character sheet presentations', () => {
  it('keeps canvas art attached to its view and detects a required choice hidden from creation', () => {
    const step = definition.steps[0]!;
    const values = { place: 'village' };
    expect(sheetViewSteps(definition, 'overview', values)[0]?.elements).toEqual([]);
    expect(sheetViewSteps(definition, 'creation', values)[0]?.components.map(({ key }) => key)).toEqual(['growth']);
    expect(sheetViewSteps(definition, 'session', values)[0]?.elements).toEqual(step.elements);
    expect(sheetCreationFieldMissing(step.components)?.key).toBe('place');
  });

  it('retains legacy evolution defaults and limits private fields to the master view', () => {
    const [, , notes, growth] = definition.steps[0]!.components;
    expect(sheetFieldAppearsIn(notes!, 'master')).toBe(true);
    expect(sheetFieldAppearsIn(notes!, 'session')).toBe(false);
    expect(sheetViewSteps(definition, 'evolution', {})[0]?.components).toEqual([growth]);
  });
});
