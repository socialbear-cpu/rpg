import { describe, expect, it } from 'vitest';
import { characterAttributesSchemaFor, characterSheetDefinitionSchema } from '@rpg/contracts/game-systems';

const base = { version: 1, steps: [{ key: 'main', label: 'Ficha', position: 0, components: [] }] };
const resource = { key: 'energy', label: 'Energia', minimum: 0, initial: 5, maximum: 10, edit_mode: 'player' };

describe('versioned sheet resources', () => {
  it('preserves optional resource definitions and accepts legacy sheets', () => {
    expect(characterSheetDefinitionSchema.parse(base)).toEqual(base);
    const definition = characterSheetDefinitionSchema.parse({ ...base, resources: [resource] });
    expect(definition.resources).toEqual([resource]);
    expect(characterAttributesSchemaFor(definition).safeParse({ energy: 6 }).success).toBe(false);
  });

  it.each([
    [{ ...resource, initial: -1 }],
    [{ ...resource, maximum: 4 }],
    [{ ...resource, minimum: 6 }],
    [{ ...resource, initial: 4.5 }],
    [{ ...resource, edit_mode: 'anyone' }],
    [{ ...resource, current: 10 }],
    [resource, resource],
    Array.from({ length: 21 }, (_, index) => ({ ...resource, key: 'resource_' + index })),
  ].map((resources) => [resources]))('rejects invalid resource definitions', (resources) => {
    expect(characterSheetDefinitionSchema.safeParse({ ...base, resources }).success).toBe(false);
  });
});
