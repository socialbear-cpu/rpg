import { characterAttributesSchemaFor, characterSheetDefinitionSchema } from '@rpg/contracts/game-systems';
import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
import { describe, expect, it } from 'vitest';

const base = { width: 'full', show_on_card: false, required: false } as const;
const definition = {
  version: 1,
  actions: [{ key: 'inspect', label: 'Inspecionar' }],
  steps: [{ key: 'main', label: 'Ficha', position: 0, components: [
    { ...base, key: 'pledge', label: 'Voto', position: 0, type: 'single_select', presentation: 'select',
      options: [{ value: 'off', label: 'Não' }, { value: 'on', label: 'Sim' }], control: { kind: 'checkbox' } },
    { ...base, key: 'clues', label: 'Pistas', position: 1, type: 'long_text', control: { kind: 'repeater' } },
    { ...base, key: 'favorite', label: 'Favorita', position: 2, type: 'single_select', presentation: 'select',
      options: [{ value: 'inspect', label: 'Inspecionar' }], control: { kind: 'reference', source: 'actions' } },
    { ...base, key: 'learned', label: 'Aprendidas', position: 3, type: 'single_select', presentation: 'select',
      selection_mode: 'multiple', options: [{ value: 'inspect', label: 'Inspecionar' }],
      control: { kind: 'collection', source: 'actions' } },
  ] }],
} satisfies CharacterSheetDefinition;

describe('versioned sheet field controls', () => {
  it('keeps the original answer types and rejects values outside the published choices', () => {
    expect(characterSheetDefinitionSchema.safeParse(definition).success).toBe(true);
    const attributes = characterAttributesSchemaFor(definition);
    const answers = { pledge: 'off', clues: 'Mapa\nCarta', favorite: 'inspect', learned: ['inspect'] };
    expect(attributes.parse(answers)).toEqual(answers);
    for (const invalid of [{ pledge: true }, { favorite: 'unknown' }, { learned: 'inspect' },
      { clues: 'Mapa\n\nCarta' }, { clues: Array(21).fill('item').join('\n') }, { clues: 'é'.repeat(121) }]) {
      expect(attributes.safeParse({ ...answers, ...invalid }).success).toBe(false);
    }
  });

  it('rejects invalid editor metadata and preserves legacy long text', () => {
    const broken: CharacterSheetDefinition = structuredClone(definition);
    broken.actions = [];
    expect(characterSheetDefinitionSchema.safeParse(broken).success).toBe(false);
    broken.actions = definition.actions;
    const field = broken.steps[0]!.components[1]!;
    field.default_value = 'x'.repeat(121);
    expect(characterSheetDefinitionSchema.safeParse(broken).success).toBe(false);
    delete field.control;
    expect(characterSheetDefinitionSchema.safeParse(broken).success).toBe(true);
  });
});
