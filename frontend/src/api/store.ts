import type { StoreOffer, OwnerStore, StoreCurrencyFieldUpdate, StoreOfferFieldUpdate, StoreItem, CharacterStore, StoreSettingsInput, CreateStoreItemInput, StorePurchaseResult } from '@rpg/contracts/http/store';
export type { StoreOffer, OwnerStore, StoreCurrencyFieldUpdate, StoreOfferFieldUpdate, StoreItem, CharacterStore, StoreSettingsInput, CreateStoreItemInput, StorePurchaseResult };
import { authenticatedRequest, jsonRequest } from './client';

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

export function purchaseStoreOffer(systemId: string, characterId: string, offerId: string, options?:{idempotency_key?:string;expected_unit_price?:number}) {
  return jsonRequest<StorePurchaseResult>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/store/purchases`, 'POST', { character_id: characterId, store_product_id: offerId, quantity: 1,...options });
}
