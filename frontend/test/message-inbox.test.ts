import { beforeEach, describe, expect, it, vi } from 'vitest';
import { filterMessageInbox, loadMessageInbox, unreadMessageEntries, updateInboxAfterSend, type MessageInboxEntry } from '../src/features/messages/message-inbox';
import * as api from '../src/api';

vi.mock('../src/api', () => ({
  getMessageSummaries: vi.fn(), getMyProfile: vi.fn(), getDirectConversations: vi.fn(), getDirectMessages: vi.fn(), getSocialGroups: vi.fn(), getSocialGroup: vi.fn(),
  getMySystemMemberships: vi.fn(), getSystemChats: vi.fn(), getSystemCharacters: vi.fn(), getCharacterChatMessages: vi.fn(),
}));

const direct: MessageInboxEntry = { type: 'direct', id: 'ana', name: 'Ana Costa', source: 'Mensagem direta', preview: 'Olá', updatedAt: '2026-12-02T14:00:00Z', incomingAt: '2026-12-02T14:00:00Z' };
const room: MessageInboxEntry = { type: 'system', id: 'room', systemId: 'aether', systemName: 'Aether', name: 'Taverna', source: 'Sistema · Aether', preview: '', updatedAt: '2026-12-02T13:00:00Z', incomingAt: '' };

describe('unified message inbox', () => {
  it('bounds upstream concurrency for a large direct inbox without dropping conversations', async () => {
    vi.mocked(api.getSocialGroups).mockResolvedValue({groups:[]});
    vi.mocked(api.getMySystemMemberships).mockResolvedValue({is_platform_admin:false,memberships:[]});
    vi.mocked(api.getDirectConversations).mockResolvedValue({conversations:Array.from({length:20},(_,i)=>({id:`m${i}`,user_id:`u${i}`,display_name:`Player ${i}`,username:null,content:'Hello',created_at:direct.updatedAt}))});
    let active=0,peak=0;
    vi.mocked(api.getDirectMessages).mockImplementation(async id=>{active++;peak=Math.max(peak,active);await new Promise(resolve=>setTimeout(resolve,2));active--;return{messages:[{id,sender_user_id:id,recipient_user_id:'me',content:'Hello',created_at:direct.updatedAt}]}});
    const result=await loadMessageInbox();
    console.log(JSON.stringify({inboxConversations:result.entries.length,historyRequests:vi.mocked(api.getDirectMessages).mock.calls.length,peakConcurrency:peak}));
    expect(result.entries).toHaveLength(20);expect(api.getDirectMessages).toHaveBeenCalledTimes(20);expect(peak).toBe(4);
  });
  it('searches names and origins together and keeps the source filter optional', () => {
    expect(filterMessageInbox([direct, room], 'aether', 'all')).toEqual([room]);
    expect(filterMessageInbox([direct, room], 'ANA', 'all')).toEqual([direct]);
    expect(filterMessageInbox([direct, room], '', 'group')).toEqual([]);
  });
  it('counts only incoming activity newer than the local reading marker', () => {
    expect(unreadMessageEntries([direct, room], {})).toEqual([direct]);
    expect(unreadMessageEntries([direct, room], { 'direct:ana': direct.incomingAt })).toEqual([]);
  });
  it('moves a sent room message to the top and updates its preview without changing other conversations', () => {
    const entries = [direct, room];
    const updated = updateInboxAfterSend(entries, 'system:room', 'Cheguei à ponte', '2026-12-02T18:00:00Z');
    expect(updated[0]).toMatchObject({ id: 'room', source: 'Sistema · Aether', preview: 'Cheguei à ponte', updatedAt: '2026-12-02T18:00:00Z', incomingAt: '' });
    expect(updated[1]).toBe(direct);
    expect(entries[0]).toBe(direct);
    expect(room.preview).toBe('');
  });
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.getMessageSummaries).mockRejectedValue({ status: 404 });
    vi.mocked(api.getMyProfile).mockResolvedValue({ user_id: 'me', display_name: 'Jogador' } as api.Profile);
    vi.mocked(api.getDirectConversations).mockResolvedValue({ conversations: [{ user_id: 'ana', display_name: 'Ana Costa', username: 'ana', content: 'Olá', created_at: direct.updatedAt } as api.DirectConversation] });
    vi.mocked(api.getDirectMessages).mockResolvedValue({ messages: [{ id: 'dm', sender_user_id: 'ana', recipient_user_id: 'me', content: 'Olá', created_at: direct.updatedAt }] });
    vi.mocked(api.getSocialGroups).mockResolvedValue({ groups: [{ id: 'group', name: 'Guardiões', owner_user_id: 'me', created_at: '2026-11-01T12:00:00Z' }] });
    vi.mocked(api.getSocialGroup).mockResolvedValue({ group: {} as api.SocialGroup, members: [], messages: [{ id: 'gm', group_id: 'group', sender_user_id: 'me', content: 'Até amanhã', created_at: '2026-12-02T15:00:00Z' }] });
    vi.mocked(api.getMySystemMemberships).mockResolvedValue({ is_platform_admin: false, memberships: [{ game_system_id: 'aether', game_system_name: 'Aether', role: 'user' }] });
    vi.mocked(api.getSystemCharacters).mockResolvedValue({ characters: [{ id: 'lyra', game_system_id: 'aether', character_name: 'Lyra', status: 'active', attributes: {} }] });
    vi.mocked(api.getSystemChats).mockResolvedValue({ chats: [
      { id: 'room', game_system_id: 'aether', name: 'Taverna', permissions: { view: true }, created_at: room.updatedAt } as api.Chat,
      { id: 'private', game_system_id: 'aether', name: 'Segredo', permissions: { view: false } } as api.Chat,
    ] });
    vi.mocked(api.getCharacterChatMessages).mockResolvedValue({ messages: [{ id: 'cm', chat_id: 'room', character_id: 'other', content: 'Na ponte', created_at: '2026-12-02T16:00:00Z' }] });
  });
  it('loads mixed conversations in activity order without leaking rooms without view permission', async () => {
    const result = await loadMessageInbox();
    expect(result.entries.map(entry => entry.type)).toEqual(['system', 'group', 'direct']);
    expect(result.entries[0]).toMatchObject({ name: 'Taverna', source: 'Sistema · Aether', preview: 'Na ponte' });
    expect(result.entries[1].incomingAt).toBe('');
    expect(api.getCharacterChatMessages).toHaveBeenCalledTimes(1);
    expect(result.entries.some(entry => entry.id === 'private')).toBe(false);
  });
  it('measures the legacy path for 100 groups and 200 rooms across ten systems', async () => {
    vi.mocked(api.getDirectConversations).mockResolvedValue({ conversations: [] });
    vi.mocked(api.getSocialGroups).mockResolvedValue({ groups: Array.from({ length: 100 }, (_, i) => ({
      id: 'g' + i, name: 'Grupo ' + i, created_at: direct.updatedAt, owner_user_id: 'me',
    })) });
    vi.mocked(api.getMySystemMemberships).mockResolvedValue({ is_platform_admin: false, memberships: Array.from({ length: 10 }, (_, i) => ({
      game_system_id: 's' + i, game_system_name: 'Sistema ' + i, role: 'user' as const,
    })) });
    vi.mocked(api.getSystemCharacters).mockImplementation(async id => ({ characters: [
      { id: 'mine', game_system_id: id, character_name: 'Lyra', status: 'active' as const, attributes: {} },
    ] }));
    vi.mocked(api.getSystemChats).mockImplementation(async id => ({ chats: Array.from({ length: 20 }, (_, i) => ({
      id: id + '-' + i, game_system_id: id, name: 'Sala ' + i, created_at: direct.updatedAt, permissions: { view: true },
    } as api.Chat)) }));
    const result = await loadMessageInbox();
    const calls = [api.getMyProfile, api.getDirectConversations, api.getSocialGroups, api.getMySystemMemberships,
      api.getSocialGroup, api.getSystemChats, api.getSystemCharacters, api.getCharacterChatMessages]
      .reduce((count, read) => count + vi.mocked(read).mock.calls.length, 0);
    console.log({ entries: result.entries.length, legacyReads: calls });
    expect([result.entries.length, calls]).toEqual([300, 324]);
  });
  it('loads the same 300 entries in four reads without histories', async () => {
    vi.mocked(api.getDirectConversations).mockResolvedValue({ conversations: [] });
    vi.mocked(api.getMessageSummaries).mockImplementation(async origin => ({
      entries: Array.from({ length: origin === 'group' ? 100 : 200 }, (_, i) => ({
        id: origin + i, name: 'Canal ' + i, preview: 'Olá', updatedAt: direct.updatedAt,
        incomingAt: i === 0 ? direct.updatedAt : null, systemId: 's' + (i % 10), systemName: 'Sistema ' + (i % 10),
      })),
    }));
    const { entries, warning } = await loadMessageInbox();
    expect(warning).toBe('');
    expect(entries).toHaveLength(300);
    expect(unreadMessageEntries(entries, {})).toHaveLength(2);
    expect(api.getMyProfile).toHaveBeenCalledTimes(1);
    expect(api.getDirectConversations).toHaveBeenCalledTimes(1);
    expect(api.getMessageSummaries).toHaveBeenCalledTimes(2);
    for (const request of [api.getSocialGroups, api.getSocialGroup, api.getMySystemMemberships, api.getSystemChats,
      api.getSystemCharacters, api.getCharacterChatMessages, api.getDirectMessages]) expect(request).not.toHaveBeenCalled();
  });
  it.each([403, 503])('does not fan out when room summaries fail with %s', async status => {
    vi.mocked(api.getMessageSummaries).mockResolvedValueOnce({ entries: [
      { id: 'g', name: 'Grupo', preview: '', incomingAt: null, updatedAt: direct.updatedAt },
    ] }).mockRejectedValueOnce({ status });
    const result = await loadMessageInbox();
    expect(result.entries.map(entry => entry.type)).toEqual(['direct', 'group']);
    expect(result.warning).not.toBe('');
    expect(api.getMySystemMemberships).not.toHaveBeenCalled();
  });
  it('uses the direct summary without fetching each history', async () => {
    vi.mocked(api.getDirectConversations).mockResolvedValueOnce({ conversations: ['ana', 'bia'].map(user_id => ({
      id: user_id, user_id, username: user_id, display_name: user_id, content: 'Oi', created_at: direct.updatedAt,
      sender_user_id: user_id === 'ana' ? user_id : 'me',
    })) });
    const result = await loadMessageInbox();
    expect(api.getDirectMessages).not.toHaveBeenCalled();
    expect(result.entries.find(item => item.id === 'ana')?.incomingAt).toBe(direct.updatedAt);
    expect(result.entries.find(item => item.id === 'bia')?.incomingAt).toBe('');
  });
  it('keeps the remaining conversations and reports a partial failure', async () => {
    vi.mocked(api.getSystemChats).mockRejectedValueOnce(new Error('Falha nas salas'));
    const result = await loadMessageInbox();
    expect(result.entries.map(entry => entry.type)).toEqual(['group', 'direct']);
    expect(result.warning).not.toBe('');
  });
  it('keeps directs and rooms available if the group listing fails', async () => {
    vi.mocked(api.getSocialGroups).mockRejectedValueOnce(new Error('Falha nos grupos'));
    const result = await loadMessageInbox();
    expect(result.entries.map(entry => entry.type)).toEqual(['system', 'direct']);
    expect(result.warning).not.toBe('');
  });
  it('never reads a room with a character from a different system', async () => {
    vi.mocked(api.getSystemCharacters).mockResolvedValueOnce({ characters: [{ id: 'foreign', game_system_id: 'other', character_name: 'Outro', attributes: {}, status: 'active' }] });
    const result = await loadMessageInbox();
    expect(api.getCharacterChatMessages).not.toHaveBeenCalled();
    expect(result.entries.find(entry => entry.type === 'system')).toMatchObject({ preview: '', incomingAt: '' });
  });
});
