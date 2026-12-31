import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
const permissions = vi.hoisted(() => ({ chat: false }));
vi.mock('../src/features/system-lobby/use-system-lobby', () => ({ useSystemLobby: () => ({ data: { can_manage: permissions.chat, rooms: [], messages: [] }, loading: false, error: null, busy: false, voiceData: { can_manage: true, tables: [] }, clearMutationError: vi.fn() }) }));
import { UnifiedSystemHome, LobbyChatFrame } from '../src/features/system-lobby/unified-system-home';

const props = {
  system: { id: 'system', slug: 'mundo', name: 'Mundo real', description: 'Descrição cadastrada.' },
  character: { id: 'character', game_system_id: 'system', character_name: 'Ayla', status: 'active' as const, attributes: {} },
  sheetDefinition: null, inventory: null, recordLoading: false, sheetError: null, inventoryError: null,
  onRefreshRecord: vi.fn(), onSwitch: vi.fn(), onOpenVoiceTable: vi.fn(),
};

describe('unified system home', () => {
  it('keeps locality management in system settings and table creation in the lobby', () => {
    const html = renderToStaticMarkup(createElement(UnifiedSystemHome, { ...props, isCreator: true, canConfigureRooms: true, canCreateRooms: true }));
    expect(html).not.toContain('Criar chat');
    expect(html).toContain('/dashboard/systems/system/manage#localities');
    expect(html).toContain('Criar mesa');
  });
  it('uses the real system header and character shortcuts without demo content or duplicate global chrome', () => {
    const html = renderToStaticMarkup(createElement(UnifiedSystemHome, props));
    for (const text of ['Mundo real', 'Descrição cadastrada.', 'Ayla', 'Abrir ficha', 'Abrir inventário', 'Abrir loja', 'Missões', 'Mundo', 'Meu perfil']) expect(html).toContain(text);
    expect(html).not.toContain('Em preparação');
    for (const label of ['ficha', 'inventário', 'loja']) {
      expect(html.split('aria-label="Abrir ' + label + '"')).toHaveLength(2);
    }
    expect(html).not.toContain('Universo Shinobi');
    expect(html).toContain('--system-description-lines:4');
    expect(html).not.toContain('Saguão de voz');
    expect(html).not.toContain('Saguão de texto');
    expect(html).not.toMatch(/RPG de (texto|voz)/);
    expect(html).not.toContain('app-footer');
    expect(html).not.toContain('messages-launcher');
  });
  it('omits disabled tools and creator settings for players', () => {
    const system = { ...props.system, modules: { npcs: false, economy: false, trading: false, experience: false, daily_rewards: false, missions: false, inventory: false, store: false, events: false, community: false } };
    const html = renderToStaticMarkup(createElement(UnifiedSystemHome, { ...props, system }));
    expect(html).not.toMatch(/Abrir inventário|Abrir loja|Missões|Comunidade da campanha|Perfis e guildas|>Mundo<|Agenda|Gerenciar Chat/);
  });
  it('exposes chat management separately from voice table creation', () => {
    permissions.chat = true;
    try {
      const player = renderToStaticMarkup(createElement(UnifiedSystemHome, props));
      expect(player).not.toMatch(/Gerenciar Chat|Criar mesa|Ajustes do sistema/);
      const mod = renderToStaticMarkup(createElement(UnifiedSystemHome, { ...props, canConfigureRooms: true }));
      expect(mod).toContain('Gerenciar Chat');
      expect(mod).not.toMatch(/Criar mesa|Ajustes do sistema/);
    } finally {
      permissions.chat = false;
    }
  });
  it('keeps the store available in both lobby and expanded chat controls', () => {
    const html = renderToStaticMarkup(createElement(UnifiedSystemHome, props));
    expect(html).toContain('Abrir loja');
    expect(html).toContain('Abrir inventário');
  });
  it('offers full-width chat with accessible tools and an explicit way back', () => {
    const html = renderToStaticMarkup(createElement(LobbyChatFrame, { title: 'Hospital', subtitle: 'Chat', expanded: true, onToggle: vi.fn(), onTool: vi.fn(), children: createElement('textarea', { defaultValue: 'Rascunho' }) }));
    for (const text of ['Hospital', 'Voltar ao saguão', 'Abrir ficha', 'Abrir inventário', 'Abrir loja', 'Rascunho']) expect(html).toContain(text);
    expect(html).toContain('aria-expanded="true"');
  });
});
