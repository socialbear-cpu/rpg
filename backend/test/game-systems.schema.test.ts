import { describe, expect, it } from 'vitest';
import {
  characterAttributesSchemaFor,
  characterSheetDefinitionSchema,
  characterSheetDefinitionWriteSchema,
  createCharacterInputSchema,
  createSystemInputSchema,
  legacyFieldsToDefinition,
} from '../src/modules/game-systems/game-systems.schema.js';
import type { CharacterSheetComponent, CharacterSheetDefinition, LegacyCharacterSheetField } from '../src/modules/game-systems/game-systems.schema.js';

const allComponents: CharacterSheetComponent[] = [
  { key: 'origin', label: 'Origem', type: 'short_text', required: true, position: 0, width: 'full', show_on_card: true },
  { key: 'history', label: 'História', type: 'long_text', required: false, position: 1, width: 'full', show_on_card: false },
  { key: 'power', label: 'Poder', type: 'number', required: true, position: 2, width: 'half', show_on_card: true },
  { key: 'class', label: 'Classe', type: 'single_select', required: true, position: 0, width: 'full', show_on_card: true, presentation: 'select', options: [{ label: 'Guerreiro' }, { label: 'Mago' }] },
  { key: 'village', label: 'Vila', type: 'single_select', required: true, position: 1, width: 'full', show_on_card: false, presentation: 'cards', options: [{ label: 'Folha', image_url: 'https://cdn.example/folha.jpg', description: 'Uma vila escondida entre árvores.' }, { label: 'Areia' }] },
];

const definition: CharacterSheetDefinition = {
  version: 1,
  steps: [
    { key: 'identity', label: 'Identidade', position: 0, components: allComponents.slice(0, 3) },
    { key: 'origin_step', label: 'Origem', position: 1, components: allComponents.slice(3) },
  ],
};

const legacyFields: LegacyCharacterSheetField[] = [
  { key: 'class', label: 'Classe', type: 'single_select', required: true, position: 0, show_on_card: true, options: ['Guerreiro', 'Mago'] },
  { key: 'history', label: 'História', type: 'long_text', required: false, position: 1, show_on_card: false },
];

describe('versioned character-sheet definitions', () => {
  it('accepts both play modes together and expanded system descriptions', () => {
    const input = { name: 'Sistema', description: 'x'.repeat(10000), definition, play_mode: ['text', 'voice'], tags: [] };
    expect(createSystemInputSchema.safeParse(input).success).toBe(true);
    expect(createSystemInputSchema.safeParse({ ...input, description: 'x'.repeat(10001) }).success).toBe(false);
    expect(createSystemInputSchema.safeParse({ ...input, play_mode: ['invalid'] }).success).toBe(false);
  });

  it('accepts fields arranged across steps, including visual select cards', () => {
    expect(characterSheetDefinitionSchema.safeParse(definition)).toEqual({ success: true, data: definition });
  });

  it('accepts same-step composition links from general-list options and rejects broken links', () => {
    const linked: CharacterSheetDefinition = {
      version: 1,
      steps: [{
        key: 'identity', label: 'Identidade', position: 0,
        components: [
          { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', options: [
            { label: 'Cidade', value: 'city', composition_key: 'city_art' },
          ], required: false, position: 0, width: 'full', show_on_card: false },
          { key: 'city_visual', label: 'Arte urbana', type: 'visual_composition', composition_key: 'city_art',
            required: false, position: 1, width: 'full', show_on_card: false },
        ],
      }],
    };
    expect(characterSheetDefinitionSchema.safeParse(linked).success).toBe(true);
    const missingComposition = structuredClone(linked);
    const origin = missingComposition.steps[0]!.components[0]!;
    if (origin.type !== 'single_select') throw new Error('Expected select component');
    origin.options[0]!.composition_key = 'missing_art';
    expect(characterSheetDefinitionSchema.safeParse(missingComposition).success).toBe(false);
    const canvasSource = structuredClone(linked);
    const canvasChoice = canvasSource.steps[0]!.components[0]!;
    if (canvasChoice.type !== 'single_select') throw new Error('Expected select component');
    canvasChoice.presentation = 'canvas';
    expect(characterSheetDefinitionSchema.safeParse(canvasSource).success).toBe(false);
  });

  it('accepts the sheet presentation mode without breaking legacy definitions', () => {
    expect(characterSheetDefinitionSchema.safeParse({ ...definition, layout_mode: 'single_page' }).success).toBe(true);
    expect(characterSheetDefinitionSchema.safeParse({ ...definition, layout_mode: 'step_by_step' }).success).toBe(true);
    expect(characterSheetDefinitionSchema.safeParse({ ...definition, layout_mode: 'invalid' as never }).success).toBe(false);
  });

  it('rejects duplicate component keys and step positions', () => {
    const duplicateKey = structuredClone(definition);
    duplicateKey.steps[1]!.components[0]!.key = 'origin';
    const duplicateStepPosition = structuredClone(definition);
    duplicateStepPosition.steps[1]!.position = 0;
    expect(characterSheetDefinitionSchema.safeParse(duplicateKey).success).toBe(false);
    expect(characterSheetDefinitionSchema.safeParse(duplicateStepPosition).success).toBe(false);
  });

  it('rejects invalid image URLs, duplicate option labels, and oversized descriptions', () => {
    const invalidScheme = structuredClone(definition);
    const invalidSchemeVillage = invalidScheme.steps[1]!.components[1]!;
    if (invalidSchemeVillage.type !== 'single_select') throw new Error('Expected select component');
    invalidSchemeVillage.options[0]!.image_url = 'http://cdn.example/folha.jpg';
    const duplicateOption = structuredClone(definition);
    const duplicateVillage = duplicateOption.steps[1]!.components[1]!;
    if (duplicateVillage.type !== 'single_select') throw new Error('Expected select component');
    duplicateVillage.options[1]!.label = 'Folha';
    const longDescription = structuredClone(definition);
    const longDescriptionVillage = longDescription.steps[1]!.components[1]!;
    if (longDescriptionVillage.type !== 'single_select') throw new Error('Expected select component');
    longDescriptionVillage.options[0]!.description = 'x'.repeat(501);
    expect(characterSheetDefinitionSchema.safeParse(invalidScheme).success).toBe(false);
    expect(characterSheetDefinitionSchema.safeParse(duplicateOption).success).toBe(false);
    expect(characterSheetDefinitionSchema.safeParse(longDescription).success).toBe(false);
  });

  it('accepts positioned visual elements and rejects unsafe or out-of-bounds images', () => {
    const withVisuals = structuredClone(definition);
    withVisuals.steps[0]!.elements = [
      { key: 'title', type: 'text', text: 'Ficha de Ayla', x: 5, y: 8, width: 35, height: 12, rotation: -5 },
      { key: 'portrait', type: 'image', image_url: 'https://cdn.example/ayla.jpg', description: 'Retrato de Ayla', x: 60, y: 5, width: 30, height: 40, rotation: 12 },
    ];
    expect(characterSheetDefinitionSchema.safeParse(withVisuals).success).toBe(true);

    const unsafeImage = structuredClone(withVisuals);
    const unsafeImageElement = unsafeImage.steps[0]!.elements![1]!;
    if (unsafeImageElement.type !== 'image') throw new Error('Expected image element');
    unsafeImageElement.image_url = 'http://cdn.example/ayla.jpg';
    const outOfBounds = structuredClone(withVisuals);
    outOfBounds.steps[0]!.elements![1]!.x = 80;
    expect(characterSheetDefinitionSchema.safeParse(unsafeImage).success).toBe(false);
    expect(characterSheetDefinitionSchema.safeParse(outOfBounds).success).toBe(false);
  });

  it('accepts positioned multi-select choices', () => {
    const interactive: CharacterSheetDefinition = {
      version: 1,
      steps: [
        {
          key: 'origin_step',
          label: 'Origem',
          position: 0,
          components: [{
            key: 'origin',
            label: 'Origem',
            type: 'single_select',
            required: true,
            position: 0,
            width: 'full',
            show_on_card: true,
            presentation: 'select',
            options: [{ label: 'Cidade', value: 'city' }, { label: 'Floresta', value: 'forest' }],
          }],
        },
        {
          key: 'details',
          label: 'Detalhes',
          position: 1,

          components: [{
            key: 'interests',
            label: 'Interesses',
            type: 'single_select',
            required: true,
            position: 0,
            width: 'full',
            show_on_card: false,
            presentation: 'canvas',
            selection_mode: 'multiple',
            options: [
              { label: 'Explorar', value: 'explore', image_url: 'https://cdn.example/explore.jpg', x: 5, y: 5, width: 40, height: 45, rotation: -5 },
              { label: 'Estudar', value: 'study', image_url: 'https://cdn.example/study.jpg', x: 55, y: 5, width: 40, height: 45, rotation: 0 },
            ],
          }],
        },
      ],
    };
    expect(characterSheetDefinitionSchema.safeParse(interactive).success).toBe(true);


    const partialLayout = structuredClone(interactive);
    const interests = partialLayout.steps[1]!.components[0]!;
    if (interests.type !== 'single_select') throw new Error('Expected select component');
    delete interests.options[0]!.rotation;
    expect(characterSheetDefinitionSchema.safeParse(partialLayout).success).toBe(false);
  });

  it('converts legacy fields into a single step and defaults selects to the native menu', () => {
    expect(legacyFieldsToDefinition(legacyFields)).toEqual({
      version: 1,
      steps: [{
        key: 'step_1', label: 'Etapa 1', position: 0,
        components: [
          { key: 'class', label: 'Classe', type: 'single_select', required: true, position: 0, width: 'full', show_on_card: true, presentation: 'select', options: [{ label: 'Guerreiro' }, { label: 'Mago' }] },
          { key: 'history', label: 'História', type: 'long_text', required: false, position: 1, width: 'full', show_on_card: false },
        ],
      }],
    });
  });

  it('accepts ordered visual compositions and validates choices against earlier answers', () => {
    const conditionalDefinition: CharacterSheetDefinition = {
      version: 1,
      steps: [{
        key: 'identity', label: 'Identidade', position: 0,
        components: [
          { key: 'origin', label: 'Origem', type: 'single_select', required: false, position: 0, width: 'full', show_on_card: false, presentation: 'select', options: [{ label: 'Cidade', value: 'city' }, { label: 'Campo', value: 'country' }] },
          { key: 'role', label: 'Função', type: 'single_select', required: true, position: 1, width: 'full', show_on_card: false, presentation: 'select', options: [
            { label: 'Guarda', value: 'guard', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
            { label: 'Fazendeira', value: 'farmer', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'country' }] } },
          ] },
          { key: 'art', label: 'Retrato', type: 'visual_composition', composition_key: 'portrait', required: false, position: 2, width: 'full', show_on_card: false },
        ],
        elements: [{ key: 'portrait_title', composition_key: 'portrait', type: 'text', text: 'Retrato do personagem', x: 5, y: 5, width: 40, height: 15, rotation: 0 }],
      }],
    };

    expect(characterSheetDefinitionSchema.safeParse(conditionalDefinition).success).toBe(true);
    const attributesSchema = characterAttributesSchemaFor(conditionalDefinition);
    expect(attributesSchema.safeParse({ origin: 'city', role: 'guard' }).success).toBe(true);
    expect(attributesSchema.safeParse({ origin: 'city', role: 'farmer' }).success).toBe(false);
    expect(attributesSchema.safeParse({}).success).toBe(true);
    expect(attributesSchema.safeParse({ origin: 'city', role: 'guard', art: 'unexpected' }).success).toBe(false);
  });
  it('accepts conditional visual compositions and rejects dependencies on later choices', () => {
    const conditional: CharacterSheetDefinition = {
      version: 1,
      steps: [{ key: 'identity', label: 'Identidade', position: 0, components: [
        { key: 'origin', label: 'Origem', type: 'single_select', required: true, position: 0, width: 'full', show_on_card: false, presentation: 'select', options: [{ label: 'Cidade', value: 'city' }] },
        { key: 'portrait', label: 'Retrato', type: 'visual_composition', composition_key: 'portrait_art', required: false, position: 1, width: 'full', show_on_card: false, condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
      ], elements: [{ key: 'portrait_title', composition_key: 'portrait_art', type: 'text', text: 'Retrato', x: 5, y: 5, width: 30, height: 15, rotation: 0 }] }],
    };
    expect(characterSheetDefinitionSchema.safeParse(conditional).success).toBe(true);
    const invalid = structuredClone(conditional);
    invalid.steps[0]!.components[0] = { key: 'origin', label: 'Origem', type: 'single_select', required: true, position: 0, width: 'full', show_on_card: false, presentation: 'select', options: [{ label: 'Cidade', value: 'city', condition: { logic: 'all', rules: [{ component_key: 'portrait', operator: 'is_filled' }] } }] };
    expect(characterSheetDefinitionSchema.safeParse(invalid).success).toBe(false);
  });

  it('keeps only visible default choices while rejecting invisible submitted choices', () => {
    const fields = characterSheetDefinitionSchema.parse({
      version: 1,
      steps: [{ key: 'main', label: 'Main', position: 0, components: [
        { key: 'region', label: 'Region', type: 'single_select', position: 0, width: 'full',
          show_on_card: false, presentation: 'select', required: true, options: [{ label: 'Coast', value: 'coast' }, { label: 'Hills', value: 'hills' }] },
        { key: 'tools', label: 'Tools', type: 'single_select', position: 1, width: 'full', selection_mode: 'multiple',
          show_on_card: false, presentation: 'select', required: true, default_value: ['map', 'boat'], options: [
            { label: 'Map', value: 'map' },
            { label: 'Boat', value: 'boat', condition: { logic: 'all', rules: [{ component_key: 'region', operator: 'equals', value: 'coast' }] } },
          ] },
      ] }],
    });
    const schema = characterAttributesSchemaFor(fields);
    expect(schema.safeParse({ region: 'hills' })).toMatchObject({ success: true, data: { region: 'hills', tools: ['map'] } });
    expect(schema.safeParse({ region: 'coast' })).toMatchObject({ success: true, data: { region: 'coast', tools: ['map', 'boat'] } });
    expect(schema.safeParse({ region: 'hills', tools: ['map', 'boat'] }).success).toBe(false);
  });

  it('keeps legacy reads tolerant but validates composition associations on new writes', () => {
    const linked: CharacterSheetDefinition = {
      version: 1,
      steps: [{
        key: 'visual', label: 'Visual', position: 0,
        components: [
          { key: 'art_a', label: 'Arte A', type: 'visual_composition', composition_key: 'art_a', required: false, position: 0, width: 'full', show_on_card: false },
          { key: 'art_b', label: 'Arte B', type: 'visual_composition', composition_key: 'art_b', required: false, position: 1, width: 'full', show_on_card: false },
          { key: 'choice_a', label: 'Escolha A', type: 'single_select', presentation: 'canvas', composition_key: 'art_a', required: false, position: 2, width: 'full', show_on_card: false, options: [{ label: 'A', x: 5, y: 5, width: 30, height: 30, rotation: 0 }] },
        ],
        elements: [{ key: 'title', type: 'text', text: 'Título', x: 5, y: 5, width: 30, height: 15, rotation: 0 }],
      }],
    };
    const validElement = structuredClone(linked);
    validElement.steps[0]!.elements![0]!.composition_key = 'art_a';
    const invalidElement = structuredClone(linked);
    invalidElement.steps[0]!.elements![0]!.composition_key = 'missing';
    const missingChoiceAssociation = structuredClone(validElement);
    const choice = missingChoiceAssociation.steps[0]!.components[2]!;
    if (choice.type !== 'single_select') throw new Error('Expected canvas choice');
    delete choice.composition_key;

    expect(characterSheetDefinitionSchema.safeParse(linked).success).toBe(true);
    expect(characterSheetDefinitionWriteSchema.safeParse(linked).success).toBe(false);
    expect(characterSheetDefinitionWriteSchema.safeParse(validElement).success).toBe(true);
    expect(characterSheetDefinitionWriteSchema.safeParse(invalidElement).success).toBe(false);
    expect(characterSheetDefinitionSchema.safeParse(missingChoiceAssociation).success).toBe(true);
    expect(characterSheetDefinitionWriteSchema.safeParse(missingChoiceAssociation).success).toBe(false);
  });

  it('allows the unambiguous single-composition fallback in new definitions', () => {
    const single: CharacterSheetDefinition = {
      version: 1,
      steps: [{
        key: 'visual', label: 'Visual', position: 0,
        components: [
          { key: 'art', label: 'Arte', type: 'visual_composition', composition_key: 'art', required: false, position: 0, width: 'full', show_on_card: false },
          { key: 'choice', label: 'Escolha', type: 'single_select', presentation: 'canvas', required: false, position: 1, width: 'full', show_on_card: false, options: [{ label: 'A', x: 5, y: 5, width: 30, height: 30, rotation: 0 }] },
        ],
        elements: [{ key: 'title', type: 'text', text: 'Título', x: 5, y: 5, width: 30, height: 15, rotation: 0 }],
      }],
    };
    expect(characterSheetDefinitionWriteSchema.safeParse(single).success).toBe(true);
  });

  it('does not require or arbitrarily hide a legacy canvas choice with ambiguous composition ownership', () => {
    const legacy: CharacterSheetDefinition = {
      version: 1,
      steps: [{
        key: 'visual', label: 'Visual', position: 0,
        components: [
          { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: false, position: 0, width: 'full', show_on_card: false, options: [{ label: 'Cidade', value: 'city' }, { label: 'Campo', value: 'field' }] },
          { key: 'art_a', label: 'Arte A', type: 'visual_composition', composition_key: 'art_a', required: false, position: 1, width: 'full', show_on_card: false, condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
          { key: 'art_b', label: 'Arte B', type: 'visual_composition', composition_key: 'art_b', required: false, position: 2, width: 'full', show_on_card: false, condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'field' }] } },
          { key: 'choice', label: 'Escolha', type: 'single_select', presentation: 'canvas', required: true, position: 3, width: 'full', show_on_card: false, options: [{ label: 'Opção', value: 'option', x: 5, y: 5, width: 30, height: 30, rotation: 0 }] },
        ],
      }],
    };
    const schema = characterAttributesSchemaFor(legacy);

    expect(characterSheetDefinitionSchema.safeParse(legacy).success).toBe(true);
    expect(schema.safeParse({ origin: 'city' }).success).toBe(true);
    expect(schema.safeParse({ origin: 'field' }).success).toBe(true);
    expect(schema.safeParse({ origin: 'field', choice: 'option' }).success).toBe(true);
  });

  it('accepts option conditions and composition conditions linked to an earlier choice', () => {
    const linkedDefinition: CharacterSheetDefinition = {
      version: 1,
      steps: [
        { key: 'origin', label: 'Origem', position: 0, components: [
          { key: 'origin', label: 'Origem', type: 'single_select', required: true, position: 0, width: 'full', show_on_card: false, presentation: 'select', options: [{ label: 'Cidade', value: 'city' }, { label: 'Floresta', value: 'forest' }] },
        ] },
        { key: 'visual', label: 'Visual', position: 1, components: [
          { key: 'map', label: 'Mapa', type: 'visual_composition', composition_key: 'map', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] }, required: false, position: 0, width: 'full', show_on_card: false },
          { key: 'settlement', label: 'Assentamento', type: 'single_select', required: false, position: 1, width: 'full', show_on_card: false, presentation: 'canvas', composition_key: 'map', options: [
            { label: 'Vila', value: 'village', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] }, x: 5, y: 5, width: 30, height: 30, rotation: 0 },
            { label: 'Acampamento', value: 'camp', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'forest' }] }, x: 40, y: 5, width: 30, height: 30, rotation: 0 },
          ] },
        ] },
      ],
    };

    expect(characterSheetDefinitionSchema.safeParse(linkedDefinition).success).toBe(true);
  });

  it('does not require or accept canvas choices while their linked composition is hidden', () => {
    const conditionalComposition: CharacterSheetDefinition = {
      version: 1,
      steps: [{ key: 'visual', label: 'Visual', position: 0, components: [
        { key: 'origin', label: 'Origem', type: 'single_select', required: true, position: 0, width: 'full', show_on_card: false, presentation: 'select', options: [{ label: 'Cidade', value: 'city' }, { label: 'Campo', value: 'country' }] },
        { key: 'map', label: 'Mapa', type: 'visual_composition', composition_key: 'map', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] }, required: false, position: 1, width: 'full', show_on_card: false },
        { key: 'settlement', label: 'Assentamento', type: 'single_select', required: true, position: 2, width: 'full', show_on_card: false, presentation: 'canvas', composition_key: 'map', options: [{ label: 'Vila', value: 'village', x: 5, y: 5, width: 30, height: 30, rotation: 0 }] },
      ] }],
    };
    const attributesSchema = characterAttributesSchemaFor(conditionalComposition);

    expect(attributesSchema.safeParse({ origin: 'country' }).success).toBe(true);
    expect(attributesSchema.safeParse({ origin: 'country', settlement: 'village' }).success).toBe(false);
    expect(attributesSchema.safeParse({ origin: 'city' }).success).toBe(false);
    expect(attributesSchema.safeParse({ origin: 'city', settlement: 'village' }).success).toBe(true);
  });
});

describe('system and character input schemas', () => {
  it('trims and bounds system and character names while accepting an optional description', () => {
    const presentation = { play_mode: ['text'], tags: [] };
    expect(createSystemInputSchema.safeParse({ name: '  Meu Sistema  ', definition, ...presentation }).success).toBe(true);
    expect(createSystemInputSchema.safeParse({ name: '  Meu Sistema  ', definition, tags: [] }).success).toBe(true);
    expect(createSystemInputSchema.safeParse({ name: '  ', definition, ...presentation }).success).toBe(false);
    expect(createSystemInputSchema.safeParse({ name: 'A'.repeat(81), definition, ...presentation }).success).toBe(false);
    expect(createCharacterInputSchema.safeParse({ character_name: '  Liora  ', attributes: {} }).success).toBe(true);
    expect(createCharacterInputSchema.safeParse({ character_name: '  ', attributes: {} }).success).toBe(false);
  });
});

describe('character attributes against a system sheet', () => {
  it('normalizes submitted values and omits blank optional fields across steps', () => {
    const result = characterAttributesSchemaFor(definition).safeParse({
      origin: '  Floresta  ', history: '  ', power: 12, class: 'Mago', village: 'Folha',
    });
    expect(result).toEqual({
      success: true,
      data: { origin: 'Floresta', power: 12, class: 'Mago', village: 'Folha' },
    });
  });

  it('rejects missing required values, wrong types, invalid options, and undeclared keys', () => {
    const schema = characterAttributesSchemaFor(definition);
    expect(schema.safeParse({ power: 12, class: 'Mago', village: 'Folha' }).success).toBe(false);
    expect(schema.safeParse({ origin: 'Cidade', power: '12', class: 'Mago', village: 'Folha' }).success).toBe(false);
    expect(schema.safeParse({ origin: 'Cidade', power: 12, class: 'Ladino', village: 'Folha' }).success).toBe(false);
    expect(schema.safeParse({ origin: 'Cidade', power: 12, class: 'Mago', village: 'Nevoa' }).success).toBe(false);
    expect(schema.safeParse({ origin: 'Cidade', power: 12, class: 'Mago', village: 'Folha', extra: true }).success).toBe(false);
  });

});
