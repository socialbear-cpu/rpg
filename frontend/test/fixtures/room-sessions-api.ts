import type { Chat, ChatMessage, VoiceTable } from '../../src/api';

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export const control = { failure: 0, manager: true, closed: false, authenticated: true };
export const calls: string[] = [];
const chat = (id = 'table'): Chat => ({ id, game_system_id: 'system', name: id === 'table' ? 'Mesa da floresta' : 'Sala das ruínas', description: '', status: 'active', created_at: '2026-12-04T12:00:00Z', max_players: 5, player_count: 1, permissions: { view: true, write: true, enter: true }, can_manage: control.manager, is_member: true, has_player_seat: true });
const table = (): VoiceTable => ({ chat: chat(), phase: control.closed ? 'closed' : 'playing', scene: 'forest', scene_image_url: null, host_name: 'Mestre sintético', participants: [{ character_id: 'character', character_name: 'Ayla', x: 30, y: 40 }] });
const messages = (id: string) => [{ id: `message-${id}`, chat_id: id, character_id: 'character', content: `Histórico de ${id}`, created_at: '2026-12-04T12:00:00Z' }] as ChatMessage[];
async function read(name: string) {
  calls.push(name); window.dispatchEvent(new Event('fixture:read'));
  await new Promise(resolve => setTimeout(resolve, 120));
  if (control.failure) throw new ApiError(control.failure, control.failure === 403 ? 'Acesso à sala revogado.' : 'Serviço temporariamente indisponível.');
}
function mutation(name: string) { calls.push(name); window.dispatchEvent(new Event('fixture:read')); }
export async function getVoiceTable() { await read('read:table'); return { table: table() }; }
export async function getVoiceLobby() { await read('read:lobby'); return { can_manage: control.manager, tables: [table()], messages: [] }; }
export async function getCharacterChatMessages(_characterId: string, chatId: string) { await read(`read:messages:${chatId}`); return { messages: messages(chatId) }; }
export async function getCharacterChats() { await read('read:chats'); return { chats: [chat(), chat('other')] }; }
export async function getSystemChats() { await read('read:rooms'); return { chats: [chat(), chat('other')] }; }
export async function getMySystemMemberships() { await read('read:membership'); return { memberships: [{ game_system_id: 'system', role: control.manager ? 'owner' : 'user' }] }; }
export async function getValidAccessToken() { await new Promise(resolve => setTimeout(resolve, 120)); return control.authenticated ? 'synthetic-token' : null; }
export async function createSystemChat(_systemId: string, input: { name: string }) { await read(`write:create-room:${input.name}`); return { chat: chat() }; }
export async function createVoiceTable() { mutation('write:create-table'); }
export async function joinVoiceTable() { mutation('write:join-table'); }
export async function leaveVoiceTable() { mutation('write:leave-table'); }
export async function updateVoiceTable(_system: string, _character: string, _table: string, input: { phase?: VoiceTable['phase'] }) { mutation('write:update-table'); if (input.phase) control.closed = input.phase === 'closed'; return { table: table() }; }
export async function rollVoiceTableDice() { mutation('write:roll'); return { rolls: [12], total: 12 }; }
export async function sendCharacterChatMessage() { mutation('write:message'); return { message: messages('table')[0] }; }
export async function sendSystemLobbyMessage() { mutation('write:lobby-message'); return { message: { id: 'new', character_id: 'character', character_name: 'Ayla', content: 'Mensagem' } }; }
export async function joinCharacterChat() { mutation('write:join-chat'); }
export async function leaveCharacterChat() { mutation('write:leave-chat'); }
