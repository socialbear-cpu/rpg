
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

export type{TradeSystemsResponse}from'../trading.js';
