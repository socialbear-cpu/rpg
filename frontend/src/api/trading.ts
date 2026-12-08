import type{TradeSystemsResponse}from'@rpg/contracts/http/trading';
import type { TradeCharacter, TradeInventoryStack, TradeInventoryCharacter, TradeOfferCharacter, TradeOfferLine, TradeOfferStatus, TradeOfferBox, TradeOffer, TradeOfferLineInput, TradeOfferInput, TradeCounterOfferInput, TradeOffersResponse, TradeMutationResult } from '@rpg/contracts/http/trading';
export type { TradeCharacter, TradeInventoryStack, TradeInventoryCharacter, TradeOfferCharacter, TradeOfferLine, TradeOfferStatus, TradeOfferBox, TradeOffer, TradeOfferLineInput, TradeOfferInput, TradeCounterOfferInput, TradeOffersResponse, TradeMutationResult };
import { authenticatedRequest, jsonRequest } from './client';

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

export function getMyTradingSystems(){return authenticatedRequest<TradeSystemsResponse>('/api/v1/me/trading/systems');}
