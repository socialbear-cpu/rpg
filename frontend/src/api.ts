// Compatibility entry point: existing consumers can migrate by domain incrementally.
export { getAdministrativeLocalities, createAdministrativeLocality, configureAdministrativeLocality } from './api/system-lobby';
export { getSystemManagementContext } from './api/systems';
export type { SystemManagementContext } from './api/systems';
export { getMyProfile, updateMyProfile } from './api/profile';
export type { Profile, ProfilePatch } from './api/profile';
export {
  getMyAccountSettings,
  deactivateMyAccount,
  reactivateMyAccount,
  deleteMyAccount,
  requestSystemOwnerTransfer,
  acceptSystemOwnerTransfer,
  cancelSystemOwnerTransfer,
} from './api/account';
export type { MyAccountSettings } from './api/account';
export {
  getPublicPlayerProfile,
  getProfileComments,
  postProfileComment,
  deleteProfileComment,
  searchSocialProfiles,
  getMyFriends,
  getSocialInvitations,
  sendFriendRequest,
  respondToFriendRequest,
  removeMyFriend,
  createSystemFriendInvitation,
  createChatFriendInvitation,
  respondToSocialInvitation,
} from './api/social';
export type {
  SocialProfile,
  FriendRequestItem,
  FriendItem,
  FriendshipList,
  SocialInvitationItem,
  SocialInvitationList,
  PublicPlayerProfile,
  PublicPlayerSystem,
  ProfileComment,
} from './api/social';
export {
  getMessageSummaries,
  getDirectConversations,
  getSocialGroups,
  createSocialGroup,
  getSocialGroup,
  renameSocialGroup,
  sendSocialGroupMessage,
  changeSocialGroupMember,
  transferSocialGroup,
  leaveSocialGroup,
  getDirectMessages,
  sendDirectMessage,
} from './api/messages';
export type {
  DirectMessage,
  DirectConversation,
  SocialGroup,
  SocialGroupMember,
  SocialGroupMessage,
} from './api/messages';
export { getCharacterSheet, updateGameSystemCharacterSheet } from './api/sheets';
export type {
  CharacterSheetFieldType,
  CharacterSheetField,
  CharacterSheetOption,
  CharacterSheetCondition,
  CharacterSheetVisualElementBase,
  CharacterSheetVisualElement,
  CharacterSheetComponentBase,
  CharacterSheetComponent,
  CharacterSheetStep,
  CharacterSheetLayoutMode,
  CharacterSheetDefinition,
} from './api/sheets';
export {
  getMySystemMemberships,
  searchSystemMembersByCharacterName,
  setSystemModerator,
  getGameSystems,
  createGameSystem,
  getGameSystemTagOptions,
  updateGameSystem,
  updateGameSystemLifecycle,
  deleteGameSystem,
  getGameSystemCoverUrl,
  uploadGameSystemCover,
  deleteGameSystemCover,
  requestSystemAccess,
} from './api/systems';
export type {
  GameSystem,
  SystemTagOption,
  UpdateGameSystemInput,
  CreateGameSystemInput,
  SystemRole,
  SystemMembership,
  SystemMemberships,
  SystemMemberCharacterSearchResult,
} from './api/systems';
export {
  startSystemEvent,
  getSystemEvents,
  createSystemEvent,
  updateSystemEvent,
  deleteSystemEvent,
} from './api/events';
export type { SystemEvent, SystemEventInput } from './api/events';
export {
  heartbeatSystemLobbyPresence,
} from './api/lobby';
export { getSystemCharacters, createSystemCharacter } from './api/characters';
export type { SystemCharacter, CreateCharacterInput } from './api/characters';
export {
  createSystemChat,
  getSystemChats,
  getRoomSettings,
  saveRoomSettings,
  joinCharacterChat,
  leaveCharacterChat,
  getCharacterChats,
  getCharacterChatMessages,
  sendCharacterChatMessage,
} from './api/chats';
export type {
  Chat,
  RoomRoleRule,
  RoomUserRule,
  RoomSettingsInput,
  RoomSettings,
  ChatMessage,
} from './api/chats';
export {
  getVoiceLobby,
  createVoiceTable,
  sendSystemLobbyMessage,
  getVoiceTable,
  joinVoiceTable,
  leaveVoiceTable,
  updateVoiceTable,
  rollVoiceTableDice,
} from './api/voice';
export type {
  VoiceParticipant,
  VoiceTable,
  SystemLobbyMessage,
  VoiceLobbyData,
  VoiceTableUpdate,
} from './api/voice';
export { getMyCharacterInventory } from './api/inventory';
export type { CharacterInventoryStack, CharacterInventory } from './api/inventory';
export {
  getMyTradingSystems,
  getTradeCharacters,
  getTradeCharacterInventory,
  getTradeOffers,
  createTradeOffer,
  respondToTradeOffer,
  counterTradeOffer,
  cancelTradeOffer,
} from './api/trading';
export type {
  TradeCharacter,
  TradeInventoryStack,
  TradeInventoryCharacter,
  TradeOfferCharacter,
  TradeOfferLine,
  TradeOfferStatus,
  TradeOfferBox,
  TradeOffer,
  TradeOfferLineInput,
  TradeOfferInput,
  TradeCounterOfferInput,
  TradeOffersResponse,
  TradeMutationResult,
} from './api/trading';
export {
  takeDailyLoginPopup,
  getMyDailyLoginSystems,
  getDailyLoginSystem,
  claimDailyLoginReward,
  getOwnerDailyLoginCalendar,
  saveOwnerDailyLoginCalendar,
} from './api/daily-login';
export type {
  DailyLoginSystem,
  DailyLoginCharacter,
  DailyLoginReward,
  DailyLoginClaim,
  DailyLoginTodayState,
  DailyLoginSystemView,
  DailyLoginOwnerCalendar,
  DailyLoginScheduleInput,
  DailyLoginClaimResult,
} from './api/daily-login';
export {
  getOwnerExperienceSettings,
  saveOwnerExperienceSettings,
  getCharacterExperience,
} from './api/experience';
export type {
  ExperienceSourceType,
  ExperienceSource,
  ExperienceSourceInput,
  ExperienceSettings,
  ExperienceSettingsInput,
  CharacterExperienceHistoryItem,
  CharacterExperienceSummary,
} from './api/experience';
export {
  getMyNotifications,
  markNotificationRead,
  publishSystemAnnouncement,
} from './api/notifications';
export type {
  NotificationType,
  NotificationItem,
  MyNotificationsResponse,
  SystemAnnouncementInput,
} from './api/notifications';
export { checkHealth, ApiError } from './api/client';
export {
  getOwnerStore,
  createOwnerStoreItem,
  saveOwnerStore,
  updateOwnerStoreCurrencyField,
  updateOwnerStoreOfferField,
  getCharacterStore,
  purchaseStoreOffer,
} from './api/store';
export type {
  StoreOffer,
  OwnerStore,
  StoreCurrencyFieldUpdate,
  StoreOfferFieldUpdate,
  StoreItem,
  CharacterStore,
  StoreSettingsInput,
  CreateStoreItemInput,
  StorePurchaseResult,
} from './api/store';

export { getSystemLobby, sendLobbyMessage, createLobbyRoom, configureLobbyRoom } from './api/system-lobby';
export type { LobbyRoomKind, LobbyRoom, SystemLobbyData, LobbyRoomInput } from './api/system-lobby';
