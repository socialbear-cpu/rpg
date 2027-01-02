import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { type CharacterSheetDefinition, type CharacterSheetField, type GameSystem, type SystemCharacter } from '../src/api.js';
import { CharacterGallery } from '../src/features/characters/character-gallery.js';
import { CharacterEntry } from '../src/features/characters/character-entry.js';
import { CharacterHomePage } from '../src/features/characters/character-home-page.js';
import { CharacterForm } from '../src/features/characters/character-form.js';
import { CharacterCreationPage } from '../src/features/characters/character-creation-page.js';
import { CharacterHome } from '../src/features/characters/character-home.js';
import { CharacterRecord } from '../src/features/characters/character-record.js';
import { CharacterSheetStepRenderer } from '../src/features/character-sheet/character-sheet-step-renderer.js';
import { CharacterSheetBuilder } from '../src/features/system-creation/character-sheet-builder.js';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }) }));

const fields: CharacterSheetField[] = [
  { key: 'class', label: 'Classe', type: 'single_select', required: true, position: 0, show_on_card: true, options: ['Guerreiro', 'Mago'] },
  { key: 'notes', label: 'História', type: 'long_text', required: false, position: 1, show_on_card: false },
];
const definition: CharacterSheetDefinition = { version: 1, steps: [{ key: 'identity', label: 'Identidade', position: 0, components: [
  { key: 'class', label: 'Classe', type: 'single_select', presentation: 'cards', required: true, position: 0, width: 'full', show_on_card: true, options: [{ label: 'Guerreiro' }, { label: 'Mago' }] },
  { key: 'notes', label: 'História', type: 'long_text', required: false, position: 1, width: 'full', show_on_card: false },
] }] };
const character: SystemCharacter = {
  id: 'char-1', game_system_id: 'sys-1', character_name: 'Ayla', attributes: { class: 'Mago', notes: 'Uma história longa' }, status: 'active',
};
const system: GameSystem = {
  id: 'sys-1', slug: 'cronicas', name: 'Crônicas', description: 'Uma aventura sombria.',
  cover_image_path: '37000000-0000-4000-8000-000000000001/47000000-0000-4000-8000-000000000001.webp',
  cover_focus_x: 25, cover_focus_y: 65,
};

describe('character entry', () => {
  it('presents the Bifrost creation page with the actual system and configured fields', () => {
    const html = renderToStaticMarkup(createElement(CharacterCreationPage, {
      systemName: 'Viagem às Estrelas',
      children: createElement(CharacterForm, { definition, initialName: 'Ayla', initialAttributes: { class: 'Mago' }, onSubmit: vi.fn(), onCancel: vi.fn() }),
    }));
    expect(html).not.toContain('character-creation-brand-header');
    expect(html).toContain('<header class="app-header">');
    expect(html).toContain('aria-label="Navegação principal"');
    expect(html).not.toContain('RPG de mesa, do seu jeito.');
    expect(html).toContain('character-creation-bridge');
    expect(html).not.toContain('character-creation-tabletop');
    expect(html).toContain('Viagem às Estrelas');
    expect(html).toContain('Crie seu personagem');
    expect(html).not.toContain('Voltar aos personagens');
    expect(html).toContain('value="Ayla"');
    expect(html).toContain('aria-checked="true" aria-label="Mago"');
    expect(html).toContain('História');
    expect(html).not.toContain('CRÔNICAS DE MIDGARD');
    expect(html).not.toContain('Qual é o seu caminho?');
  });

  it('keeps character creation available for an empty sheet, including save and error states', () => {
    const html = renderToStaticMarkup(createElement(CharacterForm, {
      definition: { version: 1, steps: [] }, saving: true, error: 'Falha ao criar personagem.', onSubmit: vi.fn(), onCancel: vi.fn(),
    }));
    expect(html).toContain('Nome do personagem');
    expect(html).toContain('required="" aria-required="true"');
    expect(html).toContain('Salvando...');
    expect(html).toContain('type="submit" class="character-primary-button" disabled=""');
    expect(html).toContain('role="alert"');
    expect(html).toContain('Falha ao criar personagem.');
    expect(html).toContain('Cancelar');
  });

  it('includes characters beyond the desktop page so mobile swiping can reach every character', () => {
    const characters = Array.from({ length: 7 }, (_, index) => ({ ...character, id: `character-${index}`, character_name: `Aventureiro ${index + 1}` }));
    const html = renderToStaticMarkup(createElement(CharacterGallery, {
      systemName: 'Crônicas', fields, characters, onCreate: vi.fn(), onEnter: vi.fn(),
    }));
    expect(html).toContain('Entrar com Aventureiro 7');
    expect(html).toContain('Deslize');
    expect(html).toContain('Mostrar próximos personagens');
  });

  it('keeps system navigation and invitations in the page instead of extending the global header', () => {
    const html = renderToStaticMarkup(createElement(CharacterGallery, {
      systemName: 'Crônicas', fields, characters: [character], onCreate: vi.fn(), onEnter: vi.fn(),
      headerAction: createElement('button', { type: 'button' }, 'Convidar amigo'),
    }));
    const globalHeader = html.match(/<header class="app-header"[\s\S]*?<\/header>/)?.[0] ?? '';
    expect(globalHeader).not.toBe('');
    expect(globalHeader).not.toContain('aria-label="Meus sistemas"');
    expect(globalHeader).not.toContain('Convidar amigo');
    expect(html).toContain('aria-label="Meus sistemas"');
    expect(html).toContain('ui-icons.svg#back');
    expect(html).toContain('Convidar amigo');
    expect(html).not.toContain('app-header-context');
  });
  it('uses the Bifrost only when opening the selected character, not the system gallery', () => {
    const gallery = renderToStaticMarkup(createElement(CharacterEntry, { systemId: system.id, push: vi.fn() }));
    const selected = renderToStaticMarkup(createElement(CharacterHomePage, { systemId: system.id, characterId: character.id, push: vi.fn() }));
    expect(gallery).toContain('Carregando sistema...');
    expect(gallery).not.toContain('<canvas');
    expect(selected).toContain('Carregando personagem...');
    expect(selected).toContain('bifrost-loading--screen');
    expect(selected).toContain('<canvas');
  });
  it('shows the system gallery, card fields, and character actions', () => {
    const html = renderToStaticMarkup(createElement(CharacterGallery, {
      systemName: 'Crônicas',
      fields, characters: [character], selectedCharacterId: character.id, experienceByCharacterId: { [character.id]: 7 }, onCreate: vi.fn(), onEnter: vi.fn(),
    }));
    expect(html).toContain('Crônicas');
    expect(html).toContain('Escolha seu aventureiro');
    expect(html).not.toContain('O destino chama');
    expect(html).toContain('Ayla');
    expect(html).toContain('Mago');
    expect(html).toContain('Nível 7');
    expect(html).toContain('character-card-rune');
    expect(html).toContain('Entrar com Ayla');
    expect(html).toContain('Criar novo personagem');
    expect(html).not.toContain('Cada jornada começa com uma escolha');
    expect(html).not.toContain('RPG por voz');
    expect(html).not.toContain('Uma aventura sombria.');
    expect(html).not.toContain('Terror');
  });

  it('does not offer lobby customization even for an owner', () => {
    const props = {
      systemName: 'Crônicas',
      fields,
      characters: [character],
      onCreate: vi.fn(),
      onEnter: vi.fn(),
    };
    const ownerHtml = renderToStaticMarkup(createElement(CharacterGallery, { ...props, onConfigureLobby: vi.fn() } as never));
    const playerHtml = renderToStaticMarkup(createElement(CharacterGallery, props));

    expect(ownerHtml).not.toContain('Personalizar saguão');
    expect(playerHtml).not.toContain('Personalizar saguão');
  });

  it('shows the name and all configured fields on one page', () => {
    const html = renderToStaticMarkup(createElement(CharacterForm, { definition, onSubmit: vi.fn(), onCancel: vi.fn() }));
    expect(html).toContain('Como seu personagem se chama?');
    expect(html).toContain('aria-required="true"');
    expect(html).toContain('Quem é você?');
    expect(html).toContain('id="character-step-identity"');
    expect(html).toContain('Identidade</h2>');
    expect(html).not.toContain('<progress');
    expect(html).toContain('Classe');
    expect(html).toContain('História');
    expect(html).not.toContain('Página 1 de 4');
  });

  it('supports rendering all fields together in a single-page layout', () => {
    const html = renderToStaticMarkup(createElement(CharacterForm, {
      definition: { ...definition, layout_mode: 'single_page' },
      onSubmit: vi.fn(),
      onCancel: vi.fn(),
    }));
    expect(html).toContain('Quem é você?');
    expect(html).toContain('Identidade</h2>');
    expect(html).toContain('Classe');
    expect(html).toContain('História');
    expect(html).not.toContain('Página 1 de 4');
  });

  it('renders image descriptions as hover text in the sheet step renderer', () => {
    const twoStepDefinition: CharacterSheetDefinition = {
      ...definition,
      steps: [
        { ...definition.steps[0]!, elements: [{ key: 'portrait', type: 'image', image_url: 'https://cdn.example/ayla.jpg', description: 'Retrato de Ayla', x: 60, y: 5, width: 30, height: 40, rotation: 0 }] },
        { key: 'details', label: 'Detalhes', position: 1, components: [] },
      ],
    };
    const html = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, {
      step: twoStepDefinition.steps[0]!,
      values: {},
      onValueChange: vi.fn(),
      mode: 'preview',
    }));
    expect(html).toContain('title="Retrato de Ayla"');
  });

  it('places visual compositions among fields and filters dependent list options', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'identity', label: 'Identidade', position: 0,
      components: [
        { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: true, position: 0, width: 'full', show_on_card: false, options: [{ label: 'Cidade', value: 'city' }] },
        { key: 'portrait', label: 'Retrato', type: 'visual_composition', composition_key: 'portrait_art', required: false, position: 1, width: 'full', show_on_card: false },
        { key: 'role', label: 'Função', type: 'single_select', presentation: 'select', required: true, position: 2, width: 'full', show_on_card: false, options: [
          { label: 'Guarda', value: 'guard', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
          { label: 'Fazendeira', value: 'farmer', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'country' }] } },
        ] },
      ],
      elements: [{ key: 'portrait_name', composition_key: 'portrait_art', type: 'text', text: 'Retrato do personagem', x: 5, y: 5, width: 40, height: 15, rotation: 0 }],
    };
    const html = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values: { origin: 'city' }, onValueChange: vi.fn(), mode: 'entry' }));
    expect(html.indexOf('<legend>Origem *</legend>')).toBeLessThan(html.indexOf('Retrato do personagem'));
    expect(html.indexOf('Retrato do personagem')).toBeLessThan(html.indexOf('<legend>Função *</legend>'));
    expect(html).toContain('<option value="guard">Guarda</option>');
    expect(html).not.toContain('Fazendeira');
  });

  it('renders canvas choices only in their explicitly linked composition when multiple exist', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'identity', label: 'Identidade', position: 0,
      components: [
        { key: 'art_a', label: 'Arte A', type: 'visual_composition', composition_key: 'art_a', required: false, position: 0, width: 'full', show_on_card: false },
        { key: 'choice_a', label: 'Escolha A', type: 'single_select', presentation: 'canvas', composition_key: 'art_a', required: false, position: 1, width: 'full', show_on_card: false, options: [{ label: 'Opção A', x: 5, y: 5, width: 28, height: 35, rotation: 0 }] },
        { key: 'art_b', label: 'Arte B', type: 'visual_composition', composition_key: 'art_b', required: false, position: 2, width: 'full', show_on_card: false },
        { key: 'choice_b', label: 'Escolha B', type: 'single_select', presentation: 'canvas', composition_key: 'art_b', required: false, position: 3, width: 'full', show_on_card: false, options: [{ label: 'Opção B', x: 5, y: 5, width: 28, height: 35, rotation: 0 }] },
        { key: 'legacy_choice', label: 'Escolha antiga', type: 'single_select', presentation: 'canvas', required: false, position: 4, width: 'full', show_on_card: false, options: [{ label: 'Opção antiga', x: 36, y: 5, width: 28, height: 35, rotation: 0 }] },
      ],
      elements: [
        { key: 'element_a', composition_key: 'art_a', type: 'text', text: 'Elemento A', x: 5, y: 45, width: 30, height: 15, rotation: 0 },
        { key: 'element_b', composition_key: 'art_b', type: 'text', text: 'Elemento B', x: 5, y: 45, width: 30, height: 15, rotation: 0 },
      ],
    };
    const html = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values: {}, onValueChange: vi.fn(), mode: 'preview' }));
    const firstComposition = html.slice(html.indexOf('aria-label="Arte A"'), html.indexOf('aria-label="Arte B"'));
    const secondComposition = html.slice(html.indexOf('aria-label="Arte B"'));

    expect(firstComposition).toContain('Escolha A');
    expect(firstComposition).not.toContain('Escolha antiga');
    expect(firstComposition).not.toContain('Escolha B');
    expect(secondComposition).toContain('Escolha B');
    expect(secondComposition).not.toContain('Escolha A');
    expect(secondComposition).not.toContain('Escolha antiga');
    expect(html.match(/aria-label="Composição visual da ficha"/g)).toHaveLength(2);
  });

  it('does not render orphaned elements or choices as an extra composition', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'identity', label: 'Identidade', position: 0,
      components: [
        { key: 'art_a', label: 'Arte A', type: 'visual_composition', composition_key: 'art_a', required: false, position: 0, width: 'full', show_on_card: false },
        { key: 'choice_a', label: 'Escolha A', type: 'single_select', presentation: 'canvas', composition_key: 'art_a', required: false, position: 1, width: 'full', show_on_card: false, options: [{ label: 'Válida', x: 5, y: 5, width: 28, height: 35, rotation: 0 }] },
        { key: 'art_b', label: 'Arte B', type: 'visual_composition', composition_key: 'art_b', required: false, position: 2, width: 'full', show_on_card: false },
        { key: 'orphan_choice', label: 'Escolha órfã', type: 'single_select', presentation: 'canvas', required: false, position: 3, width: 'full', show_on_card: false, options: [{ label: 'Não renderizar', x: 5, y: 5, width: 28, height: 35, rotation: 0 }] },
        { key: 'invalid_choice', label: 'Escolha inválida', type: 'single_select', presentation: 'canvas', composition_key: 'missing', required: false, position: 4, width: 'full', show_on_card: false, options: [{ label: 'Também não renderizar', x: 5, y: 5, width: 28, height: 35, rotation: 0 }] },
      ],
      elements: [
        { key: 'orphan_element', type: 'text', text: 'Elemento órfão', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
        { key: 'invalid_element', composition_key: 'missing', type: 'image', image_url: 'https://cdn.example/orphan.png', x: 5, y: 25, width: 30, height: 20, rotation: 0 },
      ],
    };
    const html = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values: {}, onValueChange: vi.fn(), mode: 'entry' }));

    expect(html).toContain('aria-label="Arte A"');
    expect(html).toContain('aria-label="Arte B"');
    expect(html).toContain('Escolha A');
    expect(html).not.toContain('Escolha órfã');
    expect(html).not.toContain('Escolha inválida');
    expect(html).not.toContain('Elemento órfão');
    expect(html).not.toContain('orphan.png');
    expect(html).not.toContain('character-sheet-visual-experience is-expanded');
    expect(html).not.toContain('aria-label="Área visual da ficha"');
  });

  it('keeps orphaned elements and canvas choices editable for manual reassignment', () => {
    const definition: CharacterSheetDefinition = {
      version: 1,
      steps: [{
        key: 'identity', label: 'Identidade', position: 0,
        components: [
          { key: 'art_a', label: 'Arte A', type: 'visual_composition', composition_key: 'art_a', required: false, position: 0, width: 'full', show_on_card: false },
          { key: 'art_b', label: 'Arte B', type: 'visual_composition', composition_key: 'art_b', required: false, position: 1, width: 'full', show_on_card: false },
          { key: 'choice', label: 'Escolha órfã', type: 'single_select', presentation: 'canvas', required: false, position: 2, width: 'full', show_on_card: false, options: [{ label: 'Opção', x: 5, y: 5, width: 28, height: 35, rotation: 0 }] },
        ],
        elements: [{ key: 'title', type: 'text', text: 'Título órfão', x: 5, y: 5, width: 30, height: 15, rotation: 0 }],
      }],
    };
    const html = renderToStaticMarkup(createElement(CharacterSheetBuilder, { definition, onChange: vi.fn() }));

    expect(html).toContain('Elementos sem composição');
    expect(html).toContain('Título órfão');
    expect(html).toContain('Escolhas sem composição');
    expect(html).toContain('Escolha órfã');
    expect(html).toContain('value="art_a"');
    expect(html).toContain('value="art_b"');
  });

  it('renders multiple dependent compositions and all of their content when their shared condition is true', () => {
    const condition = { logic: 'all' as const, rules: [{ component_key: 'origin', operator: 'equals' as const, value: 'city' }] };
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'identity', label: 'Identidade', position: 0,
      components: [
        { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: false, position: 0, width: 'full', show_on_card: false, options: [{ label: 'Cidade', value: 'city' }, { label: 'Campo', value: 'field' }] },
        { key: 'city_art', label: 'Arte urbana', type: 'visual_composition', composition_key: 'city_art', condition, required: false, position: 1, width: 'full', show_on_card: false },
        { key: 'city_choice', label: 'Escolha urbana', type: 'single_select', presentation: 'canvas', composition_key: 'city_art', required: false, position: 2, width: 'full', show_on_card: false, options: [{ label: 'Torre', x: 5, y: 5, width: 28, height: 35, rotation: 0 }] },
        { key: 'city_detail', label: 'Detalhe urbano', type: 'visual_composition', composition_key: 'city_detail', condition, required: false, position: 3, width: 'full', show_on_card: false },
        { key: 'detail_choice', label: 'Escolha de detalhe', type: 'single_select', presentation: 'canvas', composition_key: 'city_detail', required: false, position: 4, width: 'full', show_on_card: false, options: [{ label: 'Janela', x: 35, y: 5, width: 28, height: 35, rotation: 0 }] },
      ],
      elements: [
        { key: 'city_title', composition_key: 'city_art', type: 'text', text: 'Título da cidade', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
        { key: 'city_image', composition_key: 'city_art', type: 'image', image_url: 'https://cdn.example/city.png', x: 40, y: 5, width: 30, height: 20, rotation: 0 },
        { key: 'detail_title', composition_key: 'city_detail', type: 'text', text: 'Detalhe da cidade', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
      ],
    };
    const render = (origin: string) => renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values: { origin }, onValueChange: vi.fn(), mode: 'entry' }));
    const visible = render('city');
    const hidden = render('field');

    expect(visible).toContain('Título da cidade');
    expect(visible).toContain('src="https://cdn.example/city.png"');
    expect(visible).toContain('Detalhe da cidade');
    expect(visible).toContain('Escolha urbana');
    expect(visible).toContain('Escolha de detalhe');
    expect(hidden).not.toContain('Título da cidade');
    expect(hidden).not.toContain('city.png');
    expect(hidden).not.toContain('Detalhe da cidade');
    expect(hidden).not.toContain('Escolha urbana');
    expect(hidden).not.toContain('Escolha de detalhe');
  });

  it('renders compositions with independent conditions from different choices', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'identity', label: 'Identidade', position: 0,
      components: [
        { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: false, position: 0, width: 'full', show_on_card: false, options: [{ label: 'Cidade', value: 'city' }] },
        { key: 'moon', label: 'Lua', type: 'single_select', presentation: 'select', required: false, position: 1, width: 'full', show_on_card: false, options: [{ label: 'Cheia', value: 'full' }] },
        { key: 'city_art', label: 'Arte da cidade', type: 'visual_composition', composition_key: 'city_art', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] }, required: false, position: 2, width: 'full', show_on_card: false },
        { key: 'moon_art', label: 'Arte da lua', type: 'visual_composition', composition_key: 'moon_art', condition: { logic: 'all', rules: [{ component_key: 'moon', operator: 'equals', value: 'full' }] }, required: false, position: 3, width: 'full', show_on_card: false },
      ],
      elements: [
        { key: 'city_title', composition_key: 'city_art', type: 'text', text: 'Cidade visível', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
        { key: 'moon_title', composition_key: 'moon_art', type: 'text', text: 'Lua visível', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
      ],
    };
    const render = (values: Record<string, string>) => renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values, onValueChange: vi.fn(), mode: 'entry' }));
    const both = render({ origin: 'city', moon: 'full' });
    const onlyCity = render({ origin: 'city', moon: '' });

    expect(both).toContain('Cidade visível');
    expect(both).toContain('Lua visível');
    expect(onlyCity).toContain('Cidade visível');
    expect(onlyCity).not.toContain('Lua visível');
  });

  it('uses the single visual composition as an unambiguous legacy fallback', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'identity', label: 'Identidade', position: 0,
      components: [
        { key: 'art', label: 'Arte', type: 'visual_composition', composition_key: 'art', required: false, position: 0, width: 'full', show_on_card: false },
        { key: 'choice', label: 'Escolha', type: 'single_select', presentation: 'canvas', required: false, position: 1, width: 'full', show_on_card: false, options: [{ label: 'Marca', x: 5, y: 5, width: 28, height: 35, rotation: 0 }] },
      ],
      elements: [{ key: 'title', type: 'text', text: 'Conteúdo legado', x: 5, y: 5, width: 30, height: 15, rotation: 0 }],
    };
    const html = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values: {}, onValueChange: vi.fn(), mode: 'entry' }));

    expect(html).toContain('Conteúdo legado');
    expect(html).toContain('aria-label="Escolha: Marca"');
    expect(html).not.toContain('aria-label="Área visual da ficha"');
  });

  it('keeps configured canvas positions when a conditional option is hidden', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'identity', label: 'Identidade', position: 0,
      components: [{
        key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: false, position: 0, width: 'full', show_on_card: false,
        options: [{ label: 'Cidade', value: 'city' }],
      }, {
        key: 'portrait', label: 'Retrato', type: 'single_select', presentation: 'canvas', required: false, position: 1, width: 'full', show_on_card: false,
        options: [
          { label: 'Campo', value: 'field', condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'field' }] }, x: 5, y: 5, width: 28, height: 35, rotation: 0 },
          { label: 'Cidade', value: 'city', x: 36, y: 5, width: 28, height: 35, rotation: 0 },
        ],
      }],
    };
    const html = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values: { origin: 'city' }, onValueChange: vi.fn(), mode: 'entry' }));

    expect(html).not.toContain('Campo</strong>');
    expect(html).toContain('aria-label="Retrato: Cidade" style="left:36%;top:5%;width:28%;height:35%;transform:rotate(0deg)"');
  });

  it('shows the visual composition linked to the selected previous option', () => {
    const step: CharacterSheetDefinition['steps'][number] = {
      key: 'identity', label: 'Identidade', position: 0,
      components: [
        { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: true, position: 0, width: 'full', show_on_card: false, options: [{ label: 'Cidade', value: 'city' }, { label: 'Campo', value: 'field' }] },
        { key: 'city_art', label: 'Arte urbana', type: 'visual_composition', composition_key: 'city_art', required: false, position: 1, width: 'full', show_on_card: false, condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'city' }] } },
        { key: 'field_art', label: 'Arte rural', type: 'visual_composition', composition_key: 'field_art', required: false, position: 2, width: 'full', show_on_card: false, condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'field' }] } },
      ],
      elements: [
        { key: 'city_title', composition_key: 'city_art', type: 'text', text: 'Visual da cidade', x: 5, y: 5, width: 40, height: 15, rotation: 0 },
        { key: 'field_title', composition_key: 'field_art', type: 'text', text: 'Visual do campo', x: 5, y: 5, width: 40, height: 15, rotation: 0 },
      ],
    };
    const city = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values: { origin: 'city' }, onValueChange: vi.fn(), mode: 'entry' }));
    const field = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, { step, values: { origin: 'field' }, onValueChange: vi.fn(), mode: 'entry' }));
    expect(city).toContain('Visual da cidade');
    expect(city).not.toContain('Visual do campo');
    expect(field).toContain('Visual do campo');
    expect(field).not.toContain('Visual da cidade');
  });

  it('uses the configured composition names in the visual editor tabs', () => {
    const namedDefinition: CharacterSheetDefinition = {
      version: 1,
      steps: [{
        key: 'identity', label: 'Identidade', position: 0,
        components: [
          { key: 'front', label: 'Retrato principal', type: 'visual_composition', composition_key: 'front_art', required: false, position: 0, width: 'full', show_on_card: false },
          { key: 'back', label: 'Detalhes do verso', type: 'visual_composition', composition_key: 'back_art', required: false, position: 1, width: 'full', show_on_card: false },
        ],
        elements: [
          { key: 'front_text', composition_key: 'front_art', type: 'text', text: 'Frente', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
          { key: 'back_text', composition_key: 'back_art', type: 'text', text: 'Verso', x: 5, y: 5, width: 30, height: 15, rotation: 0 },
        ],
      }],
    };
    const html = renderToStaticMarkup(createElement(CharacterSheetBuilder, { definition: namedDefinition, onChange: vi.fn() }));

    expect(html).toContain('>Retrato principal</button>');
    expect(html).toContain('>Detalhes do verso</button>');
    expect(html).not.toContain('>Composição 1</button>');
  });

  it('renders fields from every legacy stage without stage controls', () => {
    const html = renderToStaticMarkup(createElement(CharacterSheetBuilder, { definition, onChange: vi.fn() }));
    expect(html).toContain('História');
    expect(html).toContain('Classe');
    expect(html).not.toContain('sheet-step-navigation');
    expect(html).not.toContain('Mostrar esta etapa quando');
    expect(html).not.toContain('Adicionar etapa');
  });

  it('keeps canvas positions and exposes an expand control during creation', () => {
    const canvasStep: CharacterSheetDefinition['steps'][number] = {
      key: 'choices', label: 'Escolhas', position: 0,
      components: [{
        key: 'origin', label: 'Origem', type: 'single_select', presentation: 'canvas',
        required: true, position: 0, width: 'full', show_on_card: false,
        options: [{ label: 'Floresta', x: 12, y: 18, width: 30, height: 40, rotation: -7 }],
      }],
      elements: [{ key: 'landscape', type: 'image', image_url: 'https://cdn.example/landscape.jpg', x: 5, y: 6, width: 45, height: 50, rotation: 9 }],
    };
    const html = renderToStaticMarkup(createElement(CharacterSheetStepRenderer, {
      step: canvasStep, values: {}, onValueChange: vi.fn(), mode: 'entry',
    }));
    expect(html).toContain('Ampliar composição');
    expect(html).toContain('left:12%;top:18%;width:30%;height:40%;transform:rotate(-7deg)');
    expect(html).toContain('left:5%;top:6%;width:45%;height:50%;transform:rotate(9deg)');
    expect(html).toContain('aria-checked="false"');
  });

  it('shows only the active character summary and a switch action', () => {
    const html = renderToStaticMarkup(createElement(CharacterHome, {
      system, character, fields, onSwitch: vi.fn(), sheetDefinition: definition,
      inventory: null, recordLoading: false, sheetError: null, inventoryError: null, onRefreshRecord: vi.fn(),
    }));
    expect(html).toContain('Crônicas');
    expect(html).toContain('Ayla');
    expect(html).toContain('Mago');
    expect(html).not.toContain('Uma história longa');
    expect(html).toContain('Salas e conversas');
    expect(html).toContain('>Ficha</button>');
    expect(html).toContain('>Inventário</button>');
    expect(html).toContain('aria-label="Recompensa diária"');
    expect(html).not.toContain('>Recompensa diária</button>');
    expect(html).toContain('<dialog');
  });

  it('preserves configured presentation and unavailable matchmaking in the default lobby', () => {
    const html = renderToStaticMarkup(createElement(CharacterHome, {
      system, character, fields, onSwitch: vi.fn(), sheetDefinition: definition,
      inventory: null, recordLoading: false, sheetError: null, inventoryError: null, onRefreshRecord: vi.fn(),
    }));
    expect(html).toContain('alt="Capa de Crônicas"');
    expect(html).toContain('object-position:25% 65%');
    expect(html).toContain('Uma aventura sombria.');
    expect(html).toContain('O matchmaking estará disponível em breve');
  });

  it('personalizes the system lobby with its configured cover and description', () => {
    const html = renderToStaticMarkup(createElement(CharacterHome, {
      system, character, fields, onSwitch: vi.fn(), sheetDefinition: definition,
      inventory: null, recordLoading: false, sheetError: null, inventoryError: null, onRefreshRecord: vi.fn(),
    }));

    expect(html).toContain('aria-label="Apresentação de Crônicas"');
    expect(html).toContain('alt="Capa de Crônicas"');
    expect(html).toContain('Uma aventura sombria.');
  });

  it('provides accessible fallbacks when system cover or description is missing', () => {
    const html = renderToStaticMarkup(createElement(CharacterHome, {
      system: { ...system, description: null, cover_image_path: null },
      character, fields, onSwitch: vi.fn(), sheetDefinition: definition,
      inventory: null, recordLoading: false, sheetError: null, inventoryError: null, onRefreshRecord: vi.fn(),
    }));

    expect(html).toContain('aria-label="Capa padrão de Crônicas"');
    expect(html).toContain('Este sistema ainda não tem uma descrição.');
  });

  it('renders a safe unavailable state when the selected character is missing', () => {
    const html = renderToStaticMarkup(createElement(CharacterHome, {
      system, character: null, fields, onSwitch: vi.fn(), sheetDefinition: definition,
      inventory: null, recordLoading: false, sheetError: null, inventoryError: null, onRefreshRecord: vi.fn(),
    }));
    expect(html).toContain('Personagem indisponível');
    expect(html).not.toContain('Ayla');
    expect(html).not.toContain('<dialog');
  });

  it('renders configured character fields and persisted inventory item details', () => {
    const inventory = {
      character: { id: character.id, game_system_id: character.game_system_id, character_name: character.character_name },
      stacks: [{
        stack_id: 'stack-1', item_id: 'item-1', item_name: 'Poção lunar',
        description: 'Recupera energia.', item_type: 'consumable',
        rules_data: { image_url: 'https://cdn.example/potion.png', rarity: 'rara' },
        quantity: 3, metadata: { condition: 'lacrada' },
      }],
    };
    const html = renderToStaticMarkup(createElement(CharacterRecord, {
      character, definition, experience: null, inventory, activeTab: 'sheet', onTabChange: vi.fn(),
      loading: false, sheetError: null, inventoryError: null, onRefresh: vi.fn(), onClose: vi.fn(),
    }));
    expect(html).toContain('Ayla');
    expect(html).toContain('Classe');
    expect(html).toContain('Mago');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('id="character-record-tab-sheet" type="button" role="tab" aria-selected="true" aria-controls="character-record-panel" tabindex="0"');
    expect(html).toContain('id="character-record-tab-inventory" type="button" role="tab" aria-selected="false" aria-controls="character-record-panel" tabindex="-1"');
    expect(html).toContain('id="character-record-panel" role="tabpanel" aria-labelledby="character-record-tab-sheet" class="character-record-panel" tabindex="0"');
    expect(html).toContain('class="bifrost-tab"');

    const inventoryHtml = renderToStaticMarkup(createElement(CharacterRecord, {
      character, definition, experience: null, inventory, activeTab: 'inventory', onTabChange: vi.fn(),
      loading: false, sheetError: null, inventoryError: null, onRefresh: vi.fn(), onClose: vi.fn(),
    }));
    expect(inventoryHtml).toContain('id="character-record-tab-sheet" type="button" role="tab" aria-selected="false" aria-controls="character-record-panel" tabindex="-1"');
    expect(inventoryHtml).toContain('id="character-record-tab-inventory" type="button" role="tab" aria-selected="true" aria-controls="character-record-panel" tabindex="0"');
    expect(inventoryHtml).toMatch(/id="character-record-panel"[^>]*class="character-record-panel"[^>]*>/);
    expect(inventoryHtml.match(/<div id="character-record-panel"[^>]*>/)?.[0]).not.toContain('tabindex="0"');
    expect(inventoryHtml).toContain('Poção lunar');
    expect(inventoryHtml).toContain('Quantidade: 3');
    expect(inventoryHtml).toContain('Consumíveis');
  });
});
