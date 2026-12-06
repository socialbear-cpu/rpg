import { currentAccessToken } from './supabase-auth';
import { config } from './config';

export interface Profile {
  user_id: string;
  username: string | null;
  username_change_used: boolean;
  display_name: string;
  avatar_url: string | null;
  banner_url: string | null;
  bio: string | null;
  status: string | null;
  interests: string[];
  phone: string | null;
}

export interface SocialProfile extends Omit<Profile, 'username'> { username: string; }
export interface FriendRequestItem extends SocialProfile { id: string; created_at: string; }
export interface FriendItem extends SocialProfile { since: string; }
export interface FriendshipList { friends: FriendItem[]; incoming_requests: FriendRequestItem[]; outgoing_requests: FriendRequestItem[]; }
export interface SocialInvitationItem {
  id: string; game_system_id: string; chat_id: string | null; system_name: string; chat_name: string | null;
  username: string; display_name: string; created_at: string; status: string; inviter_user_id?: string; invitee_user_id?: string;
}
export interface SocialInvitationList { owner_approvals: SocialInvitationItem[]; recipient_invitations: SocialInvitationItem[]; }
export interface PublicPlayerProfile extends Omit<Profile, 'phone' | 'username' | 'username_change_used'> { username: string; }
export interface PublicPlayerSystem { id: string; name: string; description: string | null; }
export interface ProfileComment { id: string; content: string; created_at: string; author_user_id: string; author_username: string; author_display_name: string; author_avatar_url: string | null; }
export interface DirectMessage { id: string; sender_user_id: string; recipient_user_id: string; content: string; created_at: string; }
export interface DirectConversation { id: string; user_id: string; display_name: string | null; username: string | null; content: string; created_at: string; }
export interface SocialGroup { id: string; name: string; owner_user_id: string; created_at: string; }
export interface SocialGroupMember { user_id: string; display_name: string; username: string | null; }
export interface SocialGroupMessage { id: string; group_id: string; sender_user_id: string; content: string; created_at: string; }
export function getDirectConversations() { return authenticatedRequest<{ conversations: DirectConversation[] }>('/api/v1/direct-messages'); }
export function getSocialGroups() { return authenticatedRequest<{ groups: SocialGroup[] }>('/api/v1/social-groups'); }
export function createSocialGroup(name: string, user_ids: string[]) { return jsonRequest<{ group: SocialGroup }>('/api/v1/social-groups', 'POST', { name, user_ids }); }
export function getSocialGroup(id: string) { return authenticatedRequest<{ group: SocialGroup; members: SocialGroupMember[]; messages: SocialGroupMessage[] }>(`/api/v1/social-groups/${encodeURIComponent(id)}`); }
export function renameSocialGroup(id: string, name: string) { return jsonRequest<{ status: string }>(`/api/v1/social-groups/${encodeURIComponent(id)}`, 'PATCH', { name }); }
export function sendSocialGroupMessage(id: string, content: string) { return jsonRequest<{ message: SocialGroupMessage }>(`/api/v1/social-groups/${encodeURIComponent(id)}/messages`, 'POST', { content }); }
export function changeSocialGroupMember(id: string, userId: string, add: boolean) { return authenticatedRequest<{ status: string }>(`/api/v1/social-groups/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`, { method: add ? 'PUT' : 'DELETE' }); }
export function transferSocialGroup(id: string, user_id: string) { return jsonRequest<{ status: string }>(`/api/v1/social-groups/${encodeURIComponent(id)}/owner`, 'POST', { user_id }); }
export function leaveSocialGroup(id: string) { return jsonRequest<{ status: string }>(`/api/v1/social-groups/${encodeURIComponent(id)}/leave`, 'POST', {}); }
export function getPublicPlayerProfile(username: string) { return authenticatedRequest<{ profile: PublicPlayerProfile; systems: PublicPlayerSystem[] }>(`/api/v1/social/profiles/${encodeURIComponent(username)}`); }
export function getProfileComments(username: string) { return authenticatedRequest<{ comments: ProfileComment[] }>(`/api/v1/social/profiles/${encodeURIComponent(username)}/comments`); }
export function postProfileComment(username: string, content: string) { return jsonRequest<{ status: string; id: string }>(`/api/v1/social/profiles/${encodeURIComponent(username)}/comments`, 'POST', { content }); }
export function deleteProfileComment(id: string) { return authenticatedRequest<{ status: string }>(`/api/v1/social/comments/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
export function getDirectMessages(userId: string) { return authenticatedRequest<{ messages: DirectMessage[] }>(`/api/v1/direct-messages/${encodeURIComponent(userId)}`); }
export function sendDirectMessage(userId: string, content: string) { return jsonRequest<{ status: string; id: string }>(`/api/v1/direct-messages/${encodeURIComponent(userId)}`, 'POST', { content }); }
export function searchSocialProfiles(query: string) { return authenticatedRequest<{ results: SocialProfile[] }>(`/api/v1/social/search?q=${encodeURIComponent(query)}`); }
export function getMyFriends() { return authenticatedRequest<FriendshipList>('/api/v1/me/friends'); }
export function getSocialInvitations() { return authenticatedRequest<SocialInvitationList>('/api/v1/me/social-invitations'); }
export function sendFriendRequest(userId: string) { return jsonRequest<{ status: string }>('/api/v1/friend-requests', 'POST', { recipient_user_id: userId }); }
export function respondToFriendRequest(id: string, decision: 'accept' | 'decline' | 'cancel') { return jsonRequest<{ status: string }>(`/api/v1/friend-requests/${encodeURIComponent(id)}/respond`, 'POST', { decision }); }
export function removeMyFriend(userId: string) { return authenticatedRequest<{ status: string }>(`/api/v1/me/friends/${encodeURIComponent(userId)}`, { method: 'DELETE' }); }
export function createSystemFriendInvitation(systemId: string, friendUserId: string) { return jsonRequest<{ status: string }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/invitations`, 'POST', { friend_user_id: friendUserId }); }
export function createChatFriendInvitation(chatId: string, friendUserId: string) { return jsonRequest<{ status: string }>(`/api/v1/chats/${encodeURIComponent(chatId)}/invitations`, 'POST', { friend_user_id: friendUserId }); }
export function respondToSocialInvitation(id: string, decision: 'approve' | 'decline' | 'accept' | 'cancel', characterId?: string) { return jsonRequest<{ status: string }>(`/api/v1/social-invitations/${encodeURIComponent(id)}/respond`, 'POST', { decision, ...(characterId ? { character_id: characterId } : {}) }); }

export interface ProfilePatch {
  username?: string;
  display_name?: string;
  avatar_url?: string | null;
  banner_url?: string | null;
  bio?: string | null;
  status?: string | null;
  interests?: string[];
  phone?: string | null;
}

export interface MyAccountSettings {
  user_id: string;
  email: string | null;
  is_active: boolean;
  profile: Pick<Profile, 'username' | 'display_name' | 'phone'>;
  owned_systems: {
    id: string;
    name: string;
    pending_transfer_id: string | null;
    pending_target_user_id: string | null;
    pending_target_display_name: string | null;
    candidates: { user_id: string; display_name: string }[];
  }[];
  incoming_transfers: {
    id: string;
    system_id: string;
    system_name: string;
    from_display_name: string;
  }[];
}

export function getMyAccountSettings() {
  return authenticatedRequest<MyAccountSettings>('/api/v1/me/account');
}

export function deactivateMyAccount() {
  return authenticatedRequest<{ status: 'deactivated' }>('/api/v1/me/account/deactivate', { method: 'POST' });
}

export function reactivateMyAccount() {
  return authenticatedRequest<{ status: 'activated' }>('/api/v1/me/account/reactivate', { method: 'POST' });
}

export function deleteMyAccount() {
  return authenticatedRequest<{ status: 'deleted' }>('/api/v1/me/account', { method: 'DELETE' });
}

export function requestSystemOwnerTransfer(systemId: string, targetUserId: string) {
  return jsonRequest<{ status: 'created'; transfer_id: string }>('/api/v1/me/account/owner-transfers', 'POST', { system_id: systemId, target_user_id: targetUserId });
}

export function acceptSystemOwnerTransfer(transferId: string) {
  return authenticatedRequest<{ status: 'accepted' }>(`/api/v1/me/account/owner-transfers/${encodeURIComponent(transferId)}/accept`, { method: 'POST' });
}

export function cancelSystemOwnerTransfer(transferId: string) {
  return authenticatedRequest<{ status: 'cancelled' }>(`/api/v1/me/account/owner-transfers/${encodeURIComponent(transferId)}/cancel`, { method: 'POST' });
}

export type CharacterSheetFieldType = 'short_text' | 'long_text' | 'number' | 'single_select';

export interface CharacterSheetField {
  key: string;
  label: string;
  type: CharacterSheetFieldType;
  required: boolean;
  position: number;
  show_on_card: boolean;
  options?: string[];
  option_labels?: Record<string, string>;
}

export interface CharacterSheetOption {
  label: string;
  value?: string;
  condition?: CharacterSheetCondition;
  image_url?: string;
  description?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
}

export interface CharacterSheetCondition {
  logic: 'all' | 'any';
  rules: Array<{ component_key: string; operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'is_filled' | 'is_empty'; value?: string }>;
}

export interface CharacterSheetVisualElementBase {
  key: string;
  composition_key?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

export type CharacterSheetVisualElement =
  | (CharacterSheetVisualElementBase & { type: 'text'; text: string })
  | (CharacterSheetVisualElementBase & { type: 'image'; image_url: string; description?: string });

export interface CharacterSheetComponentBase {
  key: string;
  label: string;
  required: boolean;
  position: number;
  width: 'full' | 'half' | 'third';
  show_on_card: boolean;
}

export type CharacterSheetComponent =
  | (CharacterSheetComponentBase & { type: 'short_text' })
  | (CharacterSheetComponentBase & { type: 'long_text' })
  | (CharacterSheetComponentBase & { type: 'number' })
  | (CharacterSheetComponentBase & { type: 'single_select'; presentation: 'select' | 'cards' | 'canvas'; selection_mode?: 'single' | 'multiple'; composition_key?: string; options: CharacterSheetOption[] })
  | (CharacterSheetComponentBase & { type: 'visual_composition'; composition_key: string; condition?: CharacterSheetCondition });

export interface CharacterSheetStep {
  key: string;
  label: string;
  position: number;
  components: CharacterSheetComponent[];
  elements?: CharacterSheetVisualElement[];
}

export type CharacterSheetLayoutMode = 'single_page' | 'step_by_step';

export interface CharacterSheetDefinition {
  version: 1;
  layout_mode?: CharacterSheetLayoutMode;
  steps: CharacterSheetStep[];
}

export interface GameSystem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  is_active?: boolean;
  is_public?: boolean;
  cover_image_path?: string | null;
  cover_focus_x?: number;
  cover_focus_y?: number;
  tags?: SystemTagOption[];
  play_mode?: GameSystemPlayMode;
}

export interface SystemEvent {
  id: string;
  game_system_id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
  started_at: string | null;
  created_at: string;
  updated_at: string;
}

export type SystemEventInput = Pick<SystemEvent, 'title' | 'description' | 'starts_at' | 'ends_at'>;

export const lobbySectionIds = ['system-presentation', 'matchmaking', 'store', 'chat', 'events', 'character-sheet'] as const;
export type LobbySectionId = typeof lobbySectionIds[number];

export interface SystemLobbySettings {
  section_order: LobbySectionId[];
  hidden_sections: LobbySectionId[];
  welcome_title: string;
  welcome_message: string;
  accent_color: string;
}

export const defaultSystemLobbySettings: SystemLobbySettings = {
  section_order: [...lobbySectionIds],
  hidden_sections: [],
  welcome_title: 'Bem-vinda à campanha',
  welcome_message: 'Veja as salas, conversas e próximos encontros do sistema.',
  accent_color: '#8B5CF6',
};

export function getSystemLobbySettings(systemId: string) {
  return authenticatedRequest<{ settings: SystemLobbySettings }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/lobby-settings`);
}

export function updateSystemLobbySettings(systemId: string, settings: SystemLobbySettings) {
  return jsonRequest<{ settings: SystemLobbySettings }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/lobby-settings`, 'PUT', settings);
}

export function startSystemEvent(systemId: string, eventId: string) {
  return authenticatedRequest<{ event: SystemEvent }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/events/${encodeURIComponent(eventId)}/start`, { method: 'POST' });
}

export function getSystemEvents(systemId: string) {
  return authenticatedRequest<{ events: SystemEvent[] }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/events`);
}

export function heartbeatSystemLobbyPresence(systemId: string) {
  return authenticatedRequest<{ online_count: number }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/lobby-presence/heartbeat`, { method: 'POST' });
}

export function createSystemEvent(systemId: string, event: SystemEventInput) {
  return jsonRequest<{ event: SystemEvent }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/events`, 'POST', event);
}

export function updateSystemEvent(systemId: string, eventId: string, event: SystemEventInput) {
  return jsonRequest<{ event: SystemEvent }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/events/${encodeURIComponent(eventId)}`, 'PUT', event);
}

export function deleteSystemEvent(systemId: string, eventId: string) {
  return authenticatedRequest<void>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' });
}

export interface SystemTagOption {
  slug: string;
  label: string;
}

export type GameSystemPlayMode = Array<'text' | 'voice'>;

export type UpdateGameSystemInput = Pick<GameSystem, 'name' | 'description' | 'is_public'> & {
  password?: string;
  play_mode: GameSystemPlayMode;
  tags: string[];
  cover_image_path: string | null;
  cover_focus_x: number;
  cover_focus_y: number;
};

export interface SystemCharacter {
  id: string;
  game_system_id: string;
  character_name: string;
  attributes: Record<string, unknown>;
  status: 'active';
}

export interface Chat {
  id: string;
  game_system_id: string;
  name: string;
  description: string | null;
  status: string;
  created_at: string;
  max_players: number | null;
  player_count: number;
  permissions: { view: boolean; enter: boolean; write: boolean };
  is_member: boolean;
  has_player_seat: boolean;
  can_manage: boolean;
}

export function createSystemChat(systemId: string, input: { name: string; description?: string | null }) {
  return jsonRequest<{ chat: Chat }>(
    `/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/chats`,
    'POST', input,
  );
}

export interface RoomRoleRule { role: 'owner' | 'mod' | 'user'; view: boolean; enter: boolean; write: boolean; }
export interface RoomUserRule { user_id: string; view: boolean | null; enter: boolean | null; write: boolean | null; }
export interface RoomSettingsInput { max_players: number | null; roles: RoomRoleRule[]; users: RoomUserRule[]; }
export interface RoomSettings extends Omit<RoomSettingsInput, 'max_players'> { chat: Chat; members: { user_id: string; display_name: string; role: string }[]; }
export function getSystemChats(systemId: string) { return authenticatedRequest<{ chats: Chat[] }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/chats`); }
export function getRoomSettings(chatId: string) { return authenticatedRequest<RoomSettings>(`/api/v1/chats/${encodeURIComponent(chatId)}/settings`); }
export function saveRoomSettings(chatId: string, input: RoomSettingsInput) { return jsonRequest<RoomSettings>(`/api/v1/chats/${encodeURIComponent(chatId)}/settings`, 'PUT', input); }
export function joinCharacterChat(characterId: string, chatId: string) { return jsonRequest<{ chat: Chat }>(`/api/v1/me/characters/${encodeURIComponent(characterId)}/chats/${encodeURIComponent(chatId)}/membership`, 'POST', {}); }
export function leaveCharacterChat(characterId: string, chatId: string) { return authenticatedRequest<{ status: string }>(`/api/v1/me/characters/${encodeURIComponent(characterId)}/chats/${encodeURIComponent(chatId)}/membership`, { method: 'DELETE' }); }

export interface ChatMessage {
  id: string;
  chat_id: string;
  character_id: string;
  content: string;
  created_at: string;
}

export interface VoiceParticipant { character_id: string; character_name: string; x: number; y: number; }
export interface VoiceTable {
  chat: Chat; host_name: string; phase: 'waiting' | 'playing' | 'closed';
  scene: 'ruins' | 'forest'; scene_image_url: string | null; participants: VoiceParticipant[];
}
export interface SystemLobbyMessage { id: string; character_id: string; character_name: string; content: string; created_at: string; }
export interface VoiceLobbyData { can_manage: boolean; tables: VoiceTable[]; messages: SystemLobbyMessage[]; }
export type LobbyRoomKind = 'locality' | 'arena' | 'table';
export interface LobbyRoom { chat: Chat; kind: LobbyRoomKind; featured: boolean; host_name: string; }
export interface SystemLobbyData { can_manage: boolean; rooms: LobbyRoom[]; messages: SystemLobbyMessage[]; }
export interface LobbyRoomInput { name: string; description: string; kind: LobbyRoomKind; featured: boolean; max_players: number | null; open_to_members: boolean; }
function systemLobbyPath(systemId: string, characterId: string) { return `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/lobby`; }
export function getSystemLobby(systemId: string, characterId: string) { return authenticatedRequest<SystemLobbyData>(systemLobbyPath(systemId, characterId)); }
export function sendLobbyMessage(systemId: string, characterId: string, content: string) { return jsonRequest<{ message: SystemLobbyMessage }>(systemLobbyPath(systemId, characterId) + '/messages', 'POST', { content }); }
export function createLobbyRoom(systemId: string, characterId: string, input: LobbyRoomInput) { return jsonRequest<{ room: LobbyRoom }>(systemLobbyPath(systemId, characterId) + '/rooms', 'POST', input); }
export function configureLobbyRoom(systemId: string, characterId: string, roomId: string, input: { kind: LobbyRoomKind; featured: boolean }) { return jsonRequest<{ room: LobbyRoom }>(systemLobbyPath(systemId, characterId) + `/rooms/${encodeURIComponent(roomId)}`, 'PUT', input); }
export interface VoiceTableUpdate { phase?: VoiceTable['phase']; scene?: VoiceTable['scene']; scene_image_url?: string | null; tokens?: { character_id: string; x: number; y: number }[]; }
function voiceLobbyPath(systemId: string, characterId: string) { return `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/voice-lobby`; }
export function getVoiceLobby(systemId: string, characterId: string) { return authenticatedRequest<VoiceLobbyData>(voiceLobbyPath(systemId, characterId)); }
export function createVoiceTable(systemId: string, characterId: string, input: { name: string; description: string; max_players: number }) { return jsonRequest<{ table: VoiceTable }>(voiceLobbyPath(systemId, characterId) + '/tables', 'POST', input); }
export function sendSystemLobbyMessage(systemId: string, characterId: string, content: string) { return jsonRequest<{ message: SystemLobbyMessage }>(voiceLobbyPath(systemId, characterId) + '/messages', 'POST', { content }); }
export function getVoiceTable(systemId: string, characterId: string, tableId: string) { return authenticatedRequest<{ table: VoiceTable }>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}`); }
export function joinVoiceTable(systemId: string, characterId: string, tableId: string) { return jsonRequest<{ table: VoiceTable }>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}/membership`, 'POST', {}); }
export function leaveVoiceTable(systemId: string, characterId: string, tableId: string) { return authenticatedRequest<{ status: string }>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}/membership`, { method: 'DELETE' }); }
export function updateVoiceTable(systemId: string, characterId: string, tableId: string, input: VoiceTableUpdate) { return jsonRequest<{ table: VoiceTable }>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}`, 'PATCH', input); }
export function rollVoiceTableDice(systemId: string, characterId: string, tableId: string, input: { faces: number; quantity: number; modifier: number }) { return jsonRequest<{ rolls: number[]; total: number }>(voiceLobbyPath(systemId, characterId) + `/tables/${encodeURIComponent(tableId)}/rolls`, 'POST', input); }

export function getCharacterChats(characterId: string) {
  return authenticatedRequest<{ chats: Chat[] }>(
    `/api/v1/me/characters/${encodeURIComponent(characterId)}/chats`,
  );
}

export function getCharacterChatMessages(characterId: string, chatId: string) {
  return authenticatedRequest<{ messages: ChatMessage[] }>(
    `/api/v1/me/characters/${encodeURIComponent(characterId)}/chats/${encodeURIComponent(chatId)}/messages`,
  );
}

export function sendCharacterChatMessage(characterId: string, chatId: string, content: string) {
  return jsonRequest<{ message: ChatMessage }>(
    `/api/v1/me/characters/${encodeURIComponent(characterId)}/chats/${encodeURIComponent(chatId)}/messages`,
    'POST', { content },
  );
}

export interface CreateGameSystemInput {
  name: string;
  description?: string | null;
  definition: CharacterSheetDefinition;
  play_mode: GameSystemPlayMode;
  tags: string[];
}

export interface CreateCharacterInput {
  character_name: string;
  attributes: Record<string, unknown>;
  system_password?: string;
}

export interface DailyLoginSystem {
  id: string;
  name: string;
  description?: string | null;
  currency_name?: string;
  is_active: boolean;
  daily_login_timezone: string;
  daily_login_rewards_enabled: boolean;
}

export interface DailyLoginCharacter {
  id: string;
  character_name: string;
  game_system_id: string;
}

export interface TradeCharacter {
  id: string;
  character_name: string;
  owner_display_name: string;
  is_mine: boolean;
}

export interface TradeInventoryStack {
  stack_id: string;
  item_id: string;
  item_name: string;
  quantity: number;
  metadata: Record<string, unknown>;
}

export interface TradeInventoryCharacter {
  id: string;
  character_name: string;
  owner_display_name: string;
  is_mine: boolean;
}

export interface CharacterInventoryStack {
  stack_id: string;
  item_id: string;
  item_name: string;
  description: string | null;
  item_type: string;
  rules_data: Record<string, unknown>;
  quantity: number;
  metadata: Record<string, unknown>;
}

export interface CharacterInventory {
  character: Pick<SystemCharacter, 'id' | 'game_system_id' | 'character_name'>;
  stacks: CharacterInventoryStack[];
}

export interface TradeOfferCharacter {
  id: string;
  character_name: string;
  owner_display_name: string;
}

export interface TradeOfferLine extends TradeInventoryStack {}

export type TradeOfferStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'countered' | 'expired' | 'invalidated';
export type TradeOfferBox = 'incoming' | 'sent' | 'history';

export interface TradeOffer {
  id: string;
  game_system_id: string;
  status: TradeOfferStatus;
  created_at: string;
  expires_at: string;
  responded_at: string | null;
  countered_from_offer_id: string | null;
  sender_character: TradeOfferCharacter;
  recipient_character: TradeOfferCharacter;
  sender_lines: TradeOfferLine[];
  recipient_lines: TradeOfferLine[];
}

export interface TradeOfferLineInput {
  stack_id: string;
  quantity: number;
}

export interface TradeOfferInput {
  sender_character_id: string;
  recipient_character_id: string;
  sender_lines: TradeOfferLineInput[];
  recipient_lines: TradeOfferLineInput[];
}

export interface TradeCounterOfferInput {
  sender_lines: TradeOfferLineInput[];
  recipient_lines: TradeOfferLineInput[];
}

export interface TradeOffersResponse {
  offers: TradeOffer[];
  limit: number;
  offset: number;
}

export interface TradeMutationResult {
  status: 'created' | 'accepted' | 'declined' | 'cancelled';
  offer_id?: string;
  countered_offer_id?: string;
}

export interface DailyLoginReward {
  currency_amount?: number;
  weekday: number;
  item_id: string;
  item_name: string;
  quantity: number;
}

export interface DailyLoginClaim {
  id: string;
  character_id: string;
  item_id: string;
  item_name_snapshot: string;
  quantity: number;
  weekday: number;
  local_claim_date: string;
  claimed_at: string;
}

export interface DailyLoginTodayState {
  claimed_character_ids?: string[];
  status: 'available' | 'already_claimed' | 'calendar_unavailable' | 'system_unavailable' | 'unauthorized';
  weekday?: number;
  local_date?: string;
  timezone?: string;
  reward?: DailyLoginReward | null;
  claim?: DailyLoginClaim | null;
}

export interface DailyLoginSystemView {
  system: DailyLoginSystem;
  is_owner: boolean;
  can_manage: boolean;
  characters: DailyLoginCharacter[];
  today: DailyLoginTodayState | null;
}

export function takeDailyLoginPopup(systemId: string) {
  return authenticatedRequest<{ show: boolean; systems: DailyLoginSystemView[] }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/daily-login/popup`, { method: 'POST' },
  );
}

export interface DailyLoginOwnerCalendar {
  system: DailyLoginSystem;
  is_active: boolean;
  items: { id: string; name: string }[];
  rewards: DailyLoginReward[];
}

export interface DailyLoginScheduleInput {
  rewards: { weekday: number; item_id: string; quantity: number; currency_amount?: number }[];
  is_active: boolean;
}

export interface DailyLoginClaimResult {
  status: 'claimed' | 'already_claimed' | 'invalid_character' | 'calendar_unavailable' | 'system_unavailable' | 'unauthorized';
  claim_id?: string;
  game_system_id?: string;
  character_id?: string;
  item_id?: string;
  item_name?: string;
  quantity?: number;
  weekday?: number;
  local_claim_date?: string;
  timezone?: string;
  xp_awarded: number;
  currency_awarded?: number;
  currency_name?: string;
}

export type ExperienceSourceType = 'daily_login' | 'mission' | 'fight' | 'custom';

export interface ExperienceSource {
  id: string;
  name: string;
  source_type: ExperienceSourceType;
  award_amount: number;
  is_enabled: boolean;
}

export interface ExperienceSourceInput {
  id?: string;
  name: string;
  source_type: ExperienceSourceType;
  award_amount: number;
  is_enabled: boolean;
}

export interface ExperienceSettings {
  game_system_id: string;
  xp_per_level: number;
  sources: ExperienceSource[];
}

export interface ExperienceSettingsInput {
  xp_per_level: number;
  sources: ExperienceSourceInput[];
}

export interface CharacterExperienceHistoryItem {
  id: string;
  source_type: ExperienceSourceType;
  source_name: string;
  amount: number;
  created_at: string;
}

export interface CharacterExperienceSummary {
  character_id: string;
  game_system_id: string;
  total_xp: number;
  level: number;
  xp_in_level: number;
  xp_to_next_level: number;
  history: CharacterExperienceHistoryItem[];
}

export type SystemRole = 'owner' | 'mod' | 'user';

export interface SystemMembership {
  game_system_id: string;
  game_system_name: string;
  role: SystemRole;
}

export interface SystemMemberships {
  is_platform_admin: boolean;
  memberships: SystemMembership[];
}

export interface SystemMemberCharacterSearchResult {
  user_id: string;
  character_name: string;
  display_name: string;
}

export type NotificationType = 'system_role_changed' | 'system_announcement' | (string & {});

export interface NotificationItem {
  id: string;
  game_system_id: string | null;
  type: NotificationType;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export interface MyNotificationsResponse {
  notifications: NotificationItem[];
  unread_count: number;
  limit: number;
  offset: number;
}

export interface SystemAnnouncementInput {
  title: string;
  body: string;
}

export async function getMySystemMemberships() {
  return authenticatedRequest<SystemMemberships>('/api/v1/me/system-memberships');
}

export function searchSystemMembersByCharacterName(gameSystemId: string, query: string) {
  const params = new URLSearchParams({ query });
  return authenticatedRequest<{ status: 'ok'; results: SystemMemberCharacterSearchResult[] }>(
    `/api/v1/owner/game-systems/${encodeURIComponent(gameSystemId)}/members/search?${params.toString()}`,
  );
}

export async function setSystemModerator(gameSystemId: string, userId: string, isModerator: boolean) {
  return jsonRequest<{ status: 'updated' }>(
    `/api/v1/owner/game-systems/${encodeURIComponent(gameSystemId)}/members/${encodeURIComponent(userId)}/moderator`,
    'PUT', { is_moderator: isModerator },
  );
}

export function getMyNotifications(limit = 20, offset = 0) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return authenticatedRequest<MyNotificationsResponse>(`/api/v1/me/notifications?${params.toString()}`);
}

export function markNotificationRead(notificationId: string) {
  return authenticatedRequest<{ status: 'updated' }>(
    `/api/v1/me/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: 'PATCH' },
  );
}

export function publishSystemAnnouncement(systemId: string, input: SystemAnnouncementInput) {
  return jsonRequest<{ status: 'created' }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/announcements`,
    'POST', input,
  );
}

export async function checkHealth(): Promise<{ status: string }> {
  const response = await fetch('/healthz', { cache: 'no-store' });
  if (!response.ok) throw new Error(`API respondeu ${response.status}`);
  return response.json() as Promise<{ status: string }>;
}

export function getMyProfile() {
  return authenticatedRequest<Profile>('/api/v1/me/profile');
}

export function getGameSystems(options: { includeArchived?: boolean } = {}) {
  const query = options.includeArchived ? '?include_archived=true' : '';
  return authenticatedRequest<{ systems: GameSystem[] }>(`/api/v1/game-systems${query}`);
}

export function createGameSystem(input: CreateGameSystemInput) {
  return jsonRequest<{ system: GameSystem; definition: CharacterSheetDefinition }>('/api/v1/game-systems', 'POST', input);
}

export function getGameSystemTagOptions() {
  return authenticatedRequest<{ tags: SystemTagOption[] }>('/api/v1/game-system-tags');
}

export function updateGameSystem(systemId: string, input: UpdateGameSystemInput) {
  return jsonRequest<{ system: GameSystem }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}`, 'PUT', input);
}

export function updateGameSystemLifecycle(systemId: string, action: 'archive' | 'activate') {
  return jsonRequest<{ status: 'archived' | 'activated'; is_active: boolean }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/lifecycle`,
    'PATCH', { action },
  );
}

export function deleteGameSystem(systemId: string) {
  return authenticatedRequest<{ status: 'deleted' }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}`, {
    method: 'DELETE',
  });
}

export function getGameSystemCoverUrl(path: string | null | undefined) {
  if (!path) return null;
  const encodedPath = path.split('/').map((segment) => encodeURIComponent(segment)).join('/');
  return `${config.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/game-system-covers/${encodedPath}`;
}

export async function uploadGameSystemCover(systemId: string, file: File) {
  const token = currentAccessToken();
  if (!token) throw new Error('Entre na sua conta antes de continuar.');
  const extensions: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
  };
  const extension = extensions[file.type];
  if (!extension) throw new Error('Use uma imagem JPEG, PNG, WebP ou AVIF.');
  if (file.size === 0 || file.size > 5 * 1024 * 1024) throw new Error('A imagem deve ter no máximo 5 MB.');
  const path = `${systemId}/${globalThis.crypto.randomUUID()}.${extension}`;
  const response = await fetch(`${config.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/game-system-covers/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers: {
      apikey: config.supabasePublishableKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': file.type,
      'x-upsert': 'false',
    },
    body: file,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { message?: string; error?: string };
    throw new Error(data.message || data.error || `Não foi possível enviar a imagem (HTTP ${response.status}).`);
  }
  return path;
}

export async function deleteGameSystemCover(path: string) {
  const token = currentAccessToken();
  if (!token) throw new Error('Entre na sua conta antes de continuar.');
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|avif)$/i.test(path)) throw new Error('Caminho de imagem inválido.');
  const response = await fetch(`${config.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/game-system-covers`, {
    method: 'DELETE',
    headers: {
      apikey: config.supabasePublishableKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prefixes: [path] }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { message?: string; error?: string };
    throw new Error(data.message || data.error || `Não foi possível remover a imagem (HTTP ${response.status}).`);
  }
}

export function getCharacterSheet(systemId: string) {
  return authenticatedRequest<{ game_system_id: string; definition: CharacterSheetDefinition }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/character-sheet`,
  );
}

export function updateGameSystemCharacterSheet(systemId: string, definition: CharacterSheetDefinition) {
  return jsonRequest<{ definition: CharacterSheetDefinition }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/character-sheet`,
    'PUT', { definition },
  );
}

export function getSystemCharacters(systemId: string) {
  return authenticatedRequest<{ characters: SystemCharacter[] }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters`,
  );
}

export function requestSystemAccess(systemId: string, password: string) {
  return jsonRequest<{ status: 'authorized' }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/access`,
    'POST', { system_password: password },
  );
}

export function createSystemCharacter(systemId: string, input: CreateCharacterInput) {
  return jsonRequest<{ character: SystemCharacter }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters`,
    'POST', input,
  );
}

export function updateMyProfile(patch: ProfilePatch) {
  return jsonRequest<Profile>('/api/v1/me/profile', 'PATCH', patch);
}

export function getMyDailyLoginSystems() {
  return authenticatedRequest<DailyLoginSystemView[]>('/api/v1/me/daily-login/systems');
}

export function getTradeCharacters(systemId: string) {
  return authenticatedRequest<{ characters: TradeCharacter[] }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/trading/characters`,
  );
}

export function getTradeCharacterInventory(systemId: string, characterId: string) {
  return authenticatedRequest<{ character: TradeInventoryCharacter; stacks: TradeInventoryStack[] }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/trading/characters/${encodeURIComponent(characterId)}/inventory`,
  );
}

export function getMyCharacterInventory(characterId: string) {
  return authenticatedRequest<CharacterInventory>(
    `/api/v1/me/characters/${encodeURIComponent(characterId)}/inventory`,
  );
}

export function getTradeOffers(box: TradeOfferBox, limit = 50, offset = 0) {
  const params = new URLSearchParams({ box, limit: String(limit), offset: String(offset) });
  return authenticatedRequest<TradeOffersResponse>(`/api/v1/me/trade-offers?${params.toString()}`);
}

export function createTradeOffer(input: TradeOfferInput) {
  return jsonRequest<TradeMutationResult>('/api/v1/me/trade-offers', 'POST', input);
}

export function respondToTradeOffer(offerId: string, action: 'accept' | 'decline') {
  return jsonRequest<TradeMutationResult>(`/api/v1/me/trade-offers/${encodeURIComponent(offerId)}/respond`, 'POST', { action });
}

export function counterTradeOffer(offerId: string, input: TradeCounterOfferInput) {
  return jsonRequest<TradeMutationResult>(`/api/v1/me/trade-offers/${encodeURIComponent(offerId)}/counter`, 'POST', input);
}

export function cancelTradeOffer(offerId: string) {
  return jsonRequest<TradeMutationResult>(`/api/v1/me/trade-offers/${encodeURIComponent(offerId)}/cancel`, 'POST', {});
}

export function getDailyLoginSystem(systemId: string) {
  return authenticatedRequest<DailyLoginSystemView>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/daily-login/rewards`,
  );
}

export function claimDailyLoginReward(systemId: string, characterId: string) {
  return jsonRequest<DailyLoginClaimResult>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/daily-login/claims`,
    'POST', { character_id: characterId },
  );
}

export function getOwnerDailyLoginCalendar(systemId: string) {
  return authenticatedRequest<DailyLoginOwnerCalendar>(
    `/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/daily-login/rewards`,
  );
}

export function saveOwnerDailyLoginCalendar(systemId: string, schedule: DailyLoginScheduleInput) {
  return jsonRequest<{ status: string }>(
    `/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/daily-login/rewards`,
    'PUT', schedule,
  );
}

export function getOwnerExperienceSettings(systemId: string) {
  return authenticatedRequest<ExperienceSettings>(
    `/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/xp`,
  );
}

export function saveOwnerExperienceSettings(systemId: string, settings: ExperienceSettingsInput) {
  return jsonRequest<{ status: 'updated' }>(
    `/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/xp`,
    'PUT', settings,
  );
}

export function getCharacterExperience(characterId: string) {
  return authenticatedRequest<CharacterExperienceSummary>(
    `/api/v1/me/characters/${encodeURIComponent(characterId)}/xp`,
  );
}

const jsonHeaders = { 'Content-Type': 'application/json' };

function jsonRequest<T>(path: string, method: 'POST' | 'PUT' | 'PATCH', body: unknown): Promise<T> {
  return authenticatedRequest<T>(path, { method, headers: jsonHeaders, body: JSON.stringify(body) });
}

async function authenticatedRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = currentAccessToken();
  if (!token) throw new Error('Entre na sua conta antes de continuar.');
  const response = await fetch(path, {
    ...init,
    cache: 'no-store',
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  });
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = data as { error?: string };
    throw new ApiError(response.status, error.error || `API respondeu ${response.status}`);
  }
  return data as T;
}

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); this.name = 'ApiError'; }
}

export interface StoreOffer {
  store_product_id?: string;
  item_id: string;
  item_name: string;
  item_description?: string | null;
  item_type?: 'consumable' | 'equipment' | 'misc' | string;
  price: number;
  is_available: boolean;
}
export interface OwnerStore {
  currency_name: string;
  currency_image_url?: string | null;
  items: StoreItem[];
  offers: StoreOffer[];
}
export type StoreCurrencyFieldUpdate = { currency_name: string } | { currency_image_url: string | null };
export type StoreOfferFieldUpdate = { price: number } | { is_available: boolean };
export interface StoreItem {
  id: string;
  name: string;
  description?: string | null;
  image_url?: string | null;
  item_type?: 'consumable' | 'equipment' | 'misc' | string;
}
export interface CharacterStore {
  currency_name: string;
  character_id: string;
  balance: number;
  offers: StoreOffer[];
}
export interface StoreSettingsInput {
  currency_name: string;
  offers: { store_product_id?: string; item_id: string; price: number; is_available: boolean }[];
}
export interface CreateStoreItemInput {
  name: string;
  description?: string | null;
  item_type: 'consumable' | 'equipment' | 'misc';
  image_url?: string | null;
}
export interface StorePurchaseResult {
  status: 'purchased'; balance: number; purchase_id: string; item_id: string;
  item_name: string; quantity: number; amount_charged: number; currency_name: string;
}
export function getOwnerStore(systemId: string) {
  return authenticatedRequest<OwnerStore>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/store`);
}
export function createOwnerStoreItem(systemId: string, input: CreateStoreItemInput) {
  return jsonRequest<{ item: StoreItem }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/items`, 'POST', input);
}
export function saveOwnerStore(systemId: string, input: StoreSettingsInput) {
  return jsonRequest<OwnerStore>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/store`, 'PUT', input);
}
export function updateOwnerStoreCurrencyField(systemId: string, input: StoreCurrencyFieldUpdate) {
  return jsonRequest<{ currency_name: string; currency_image_url: string | null }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/store/currency`, 'PATCH', input);
}
export function updateOwnerStoreOfferField(systemId: string, itemId: string, input: StoreOfferFieldUpdate) {
  return jsonRequest<{ offer: StoreOffer }>(`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/store/items/${encodeURIComponent(itemId)}/offer`, 'PATCH', input);
}
export function getCharacterStore(systemId: string, characterId: string) {
  return authenticatedRequest<CharacterStore>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/store?character_id=${encodeURIComponent(characterId)}`);
}
export function purchaseStoreOffer(systemId: string, characterId: string, offerId: string) {
  return jsonRequest<StorePurchaseResult>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/store/purchases`, 'POST', { character_id: characterId, store_product_id: offerId, quantity: 1 });
}
