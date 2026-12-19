import type {
  StorefrontInput, StorefrontMutation, StorefrontOfferInput, StorefrontPage, StorefrontPurchaseInput, StorefrontReceipt,
} from '@rpg/contracts/http/storefronts';
import { authenticatedRequest, jsonRequest } from './client';

const owner = (system: string) => '/api/v1/owner/game-systems/' + encodeURIComponent(system) + '/storefronts';
const player = (system: string, character: string) => '/api/v1/game-systems/' + encodeURIComponent(system)
  + '/characters/' + encodeURIComponent(character) + '/storefronts';

export function readManagedStorefronts(system: string, page: number) {
  return authenticatedRequest<StorefrontPage>(owner(system) + '?page=' + page);
}

export function readStorefronts(system: string, character: string, page: number) {
  return authenticatedRequest<StorefrontPage>(player(system, character) + '?page=' + page);
}

export function saveStorefront(system: string, input: StorefrontInput) {
  return jsonRequest<StorefrontMutation>(owner(system), 'PUT', input);
}

export function saveStorefrontOffer(system: string, input: StorefrontOfferInput) {
  return jsonRequest<StorefrontMutation>(owner(system) + '/offers', 'PUT', input);
}

export function buyStorefrontOffer(system: string, character: string, input: StorefrontPurchaseInput) {
  return jsonRequest<StorefrontReceipt>(player(system, character) + '/purchases', 'POST', input);
}
