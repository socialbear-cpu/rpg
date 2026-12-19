import type { LocalityCampaignContent, LocalityMapPage, LocalityMoveResult, LocalityNavigationInput, LocalityNavigationSaved } from '@rpg/contracts/http/locality-navigation';
import { authenticatedRequest, jsonRequest } from './client';

const owner = (system: string) => '/api/v1/owner/game-systems/' + encodeURIComponent(system) + '/locality-navigation';
const player = (system: string, character: string) => '/api/v1/game-systems/' + encodeURIComponent(system)
  + '/characters/' + encodeURIComponent(character) + '/locality-navigation';

export function readManagedLocalityMap(system: string) {
  return authenticatedRequest<LocalityMapPage>(owner(system));
}

export function readLocalityMap(system: string, character: string) {
  return authenticatedRequest<LocalityMapPage>(player(system, character));
}

export function readLocalityCampaign(system: string, character: string, room: string, session: string) {
  const query = session ? '?session=' + encodeURIComponent(session) : '';
  return authenticatedRequest<LocalityCampaignContent>(player(system, character) + '/rooms/' + encodeURIComponent(room) + '/content' + query);
}

export function saveLocalityNavigation(system: string, room: string, input: LocalityNavigationInput) {
  return jsonRequest<LocalityNavigationSaved>(owner(system) + '/' + encodeURIComponent(room), 'PUT', input);
}

export function moveCharacterToLocality(system: string, character: string, room: string) {
  return jsonRequest<LocalityMoveResult>(player(system, character) + '/moves', 'POST', { room_id: room });
}
