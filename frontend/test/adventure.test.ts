// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { readAdventure, resolveAdventure, saveAdventure } from '../src/features/dashboard/adventure';
import { readDraft, writeDraft } from '../src/features/chats/session-draft';

const api = vi.hoisted(() => ({
  getSystemCharacters: vi.fn(), getSystemLobby: vi.fn(), getVoiceLobby: vi.fn(), sessionUserId: vi.fn(),
}));
vi.mock('../src/api', () => api);
vi.mock('../src/supabase-auth', () => api);
const saved = { characterId: 'hero', mode: 'chat', roomId: 'room' } as const;
const chat = { id: 'room', is_member: true, permissions: { view: true } };
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  api.sessionUserId.mockReturnValue('a');
  api.getSystemCharacters.mockResolvedValue({ characters: [{ id: 'hero', game_system_id: 'world', status: 'active' }] });
});

it('scopes saved adventures and rejects tampered identifiers', () => {
  saveAdventure('a', 'world', saved);
  expect(readAdventure('a', 'world')).toEqual(saved);
  expect(readAdventure('b', 'world')).toBeNull();
  expect(readAdventure('a', 'other')).toBeNull();
  saveAdventure('a', 'world', { ...saved, characterId: '../other' });
  expect(readAdventure('a', 'world')).toBeNull();
});
it('returns to selection before querying rooms for a removed character', async () => {
  api.getSystemCharacters.mockResolvedValue({ characters: [] });
  expect(await resolveAdventure('world', saved)).toBe('/systems/world/characters');
  expect(api.getSystemLobby).not.toHaveBeenCalled();
});
it('restores only a visible room', async () => {
  api.getSystemLobby.mockResolvedValue({ rooms: [{ chat }] });
  expect(await resolveAdventure('world', saved)).toBe('/systems/world/home/hero?chatId=room');
  api.getSystemLobby.mockResolvedValue({ rooms: [{ chat: { ...chat, permissions: { view: false } } }] });
  expect(await resolveAdventure('world', saved)).toBe('/systems/world/home/hero');
});
it.each([['playing', true, true], ['closed', true, false], ['waiting', false, false]] as const)(
  'checks phase %s and membership %s before resuming voice', async (phase, member, open) => {
    api.getVoiceLobby.mockResolvedValue({ tables: [{ phase, chat: { ...chat, is_member: member } }] });
    expect(await resolveAdventure('world', { ...saved, mode: 'voice' })).toBe('/systems/world/home/hero?mode=voice' + (open ? '&tableId=room' : '&resume=unavailable'));
  });
it('isolates drafts per account, character and room and removes sent text', () => {
  writeDraft('hero:room', 'anotação');
  expect(readDraft('hero:room')).toBe('anotação');
  expect(readDraft('hero:elsewhere')).toBe('');
  expect(readDraft('other:room')).toBe('');
  api.sessionUserId.mockReturnValue('b');
  expect(readDraft('hero:room')).toBe('');
  api.sessionUserId.mockReturnValue('a');
  writeDraft('hero:room', '');
  expect(sessionStorage.length).toBe(0);
});
