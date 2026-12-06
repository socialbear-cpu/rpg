import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }) }));
import { CharacterHome } from '../src/features/characters/character-home.js';
import { LobbyCreatorTools } from '../src/features/characters/lobby-creator-tools.js';
import { SystemEventsCard, SystemEventsList } from '../src/features/system-events/system-events-card.js';

const system = { id: '31000000-0000-4000-8000-000000000001', slug: 'forest', name: 'Floresta', description: null };
const character = { id: '51000000-0000-4000-8000-000000000001', game_system_id: system.id, character_name: 'Liora', attributes: {}, status: 'active' as const };

function renderLobby() {
  const props = {
    system,
    character,
    sheetDefinition: null,
    inventory: null,
    recordLoading: false,
    sheetError: null,
    inventoryError: null,
    onRefreshRecord: () => undefined,
    onSwitch: () => undefined,
  };
  return renderToStaticMarkup(createElement(CharacterHome, {
    ...props,
  } as never));
}

const startsAt = '2026-12-12T18:00:00.000Z';
const endsAt = '2026-12-12T20:00:00.000Z';
const event = {
  id: '71000000-0000-4000-8000-000000000001',
  game_system_id: system.id,
  title: 'Sessão zero',
  description: null,
  starts_at: startsAt,
  ends_at: endsAt,
  started_at: null,
  created_at: startsAt,
  updated_at: startsAt,
};

describe('lobby creator tools', () => {
  it('uses the approved mockup copy when a system has no saved welcome settings', () => {
    const html = renderLobby();
    expect(html).toContain('Bem-vinda à campanha');
    expect(html).toContain('Veja as salas, conversas e próximos encontros do sistema.');
  });

  it('uses the approved matchmaking caption when that area is visible', () => {
    const html = renderLobby();
    expect(html).toContain('Encontre um grupo para a sua próxima aventura.');
  });

  it('shows the table sections after the character overview and campaign summary', () => {
    const html = renderLobby();
    expect(html.indexOf('Ficha</button>')).toBeLessThan(html.indexOf('Resumo da campanha'));
    expect(html.indexOf('Ficha</button>')).toBeLessThan(html.indexOf('SUA MESA'));
    expect(html.indexOf('SUA MESA')).toBeLessThan(html.indexOf('Continue a aventura'));
    expect(html.indexOf('Continue a aventura')).toBeLessThan(html.indexOf('Salas e conversas'));
    expect(html).toContain('Salas e conversas');
    expect(html).toContain('Conversas recentes');
    expect(html).toContain('Próximo encontro');
    expect(html).toContain('Mercado do sistema');
  });

  it('does not show chat creation or event management tools in the character view', () => {
    const html = renderLobby();
    expect(html).not.toContain('Ferramentas do criador');
    expect(html).not.toContain('Criar chat');
    expect(html).not.toContain('Novo evento');
    expect(html).toContain('Salas e conversas');
  });

  it('renders room creation without requiring a character', () => {
    const html = renderToStaticMarkup(createElement(LobbyCreatorTools, {
      system,
      characters: [character],
      characterLoadError: null,
    }));

    expect(html).toContain('Criar chat');
    expect(html).not.toContain('Personagem responsável pelo chat');
    expect(html).toContain('Gerenciar salas e permissões');
  });
});

describe('lobby event start action', () => {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  const onStart = vi.fn();
  it('offers the start action to the Owner for a scheduled event', () => {
    const html = renderToStaticMarkup(createElement(SystemEventsList, {
      events: [event], canManage: true, onEdit, onDelete, onStart,
    } as never));
    expect(html).toContain('Iniciar evento Sessão zero');
    expect(html).not.toContain('Evento iniciado');
  });

  it('shows event creation controls when rendered for the owner settings page', () => {
    const html = renderToStaticMarkup(createElement(SystemEventsCard, {
      systemId: system.id,
      canManage: true,
    }));
    expect(html).toContain('Novo evento');
    expect(html).toContain('Criar evento');
  });

  it('shows the started state and removes the action after an event was started', () => {
    const html = renderToStaticMarkup(createElement(SystemEventsList, {
      events: [{ ...event, started_at: startsAt }], canManage: true, onEdit, onDelete, onStart,
    } as never));
    expect(html).toContain('Evento iniciado');
    expect(html).not.toContain('Iniciar evento Sessão zero');
  });

  it('does not expose start controls to ordinary members', () => {
    const html = renderToStaticMarkup(createElement(SystemEventsList, {
      events: [event], canManage: false, onEdit, onDelete, onStart,
    } as never));
    expect(html).not.toContain('Iniciar evento Sessão zero');
  });
});
