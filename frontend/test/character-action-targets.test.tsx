// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import type { VoiceTable } from '@rpg/contracts/http/voice';
import { CharacterSheetActions } from '../src/features/characters/character-sheet-actions';

const execute = vi.hoisted(() => vi.fn());
vi.mock('../src/api/sheets', () => ({ executeCharacterAction: execute }));

it('keeps the selected target on retry even when the participant leaves the roster', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const actor = { character_id: 'actor', character_name: 'Executante', x: 50, y: 50 };
  const target = { character_id: 'target', character_name: 'Aliada', x: 50, y: 50 };
  const table: VoiceTable = {
    chat: {
      id: 'table', game_system_id: 'system', name: 'Mesa', status: 'active', description: null,
      created_at: '2026-12-15T00:00:00Z', max_players: 4, player_count: 2,
      permissions: { view: true, enter: true, write: true }, is_member: true, has_player_seat: true, can_manage: false,
    },
    host_name: 'Mestre', phase: 'playing', scene: 'forest', scene_image_url: null, participants: [actor, target],
  };
  const render = (targetTable: VoiceTable | null) => act(async () => root.render(createElement(CharacterSheetActions, {
    systemId: 'system', characterId: actor.character_id, refreshing: false, onRefresh: vi.fn(),
    actions: [{ key: 'aim', label: 'Mirar', requires_target: true }, { key: 'wait', label: 'Aguardar' }],
    resources: [], fields: [], effects: [], shareTableId: null, targetTable,
  })));
  const button = (label: string) => [...host.querySelectorAll('button')].find((item) => item.textContent === label)!;
  const click = (label: string) => act(async () => button(label).click());

  try {
    execute.mockResolvedValueOnce({ action_key: 'wait', cost: 0 });
    await render(null);
    expect(button('Executar Mirar').disabled).toBe(true);
    expect(host.textContent).toContain('Nenhum outro personagem disponível na mesa.');
    await click('Executar Aguardar');
    expect(execute).toHaveBeenNthCalledWith(1, 'system', actor.character_id, 'wait', {
      request_id: expect.any(String), target: undefined,
    });

    await render(table);
    const select = host.querySelector('select')!;
    expect([...select.options].map(({ value }) => value)).toEqual(['', target.character_id]);
    await act(async () => {
      select.value = target.character_id;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    execute.mockRejectedValueOnce(new Error('Resposta perdida'));
    await click('Executar Mirar');
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    const request = execute.mock.calls[1]?.[3];
    expect(request).toEqual({
      request_id: expect.any(String), target: { table_id: table.chat.id, character_id: target.character_id },
    });

    await render({ ...table, participants: [actor] });
    execute.mockResolvedValueOnce({
      action_key: 'aim', cost: 0, target: { character_id: target.character_id, character_name: target.character_name },
    });
    await click('Executar Mirar');
    expect(execute).toHaveBeenNthCalledWith(3, 'system', actor.character_id, 'aim', request);
    expect(host.textContent).toContain('Alvo Aliada');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
