// In-memory API boundary for browser tests; no authentication or network requests.
import type { DailyLoginSystemView, TradeCharacter, TradeInventoryStack, TradeOffer } from '../../src/api';

export const systems: DailyLoginSystemView[] = [1, 2].map(n => ({
  system: { id: `system-${n}`, name: `Sistema ${n}`, is_active: true, daily_login_timezone: 'UTC', daily_login_rewards_enabled: false },
  is_owner: false, can_manage: false, characters: [{ id: `own-${n}-1`, character_name: `Heroína ${n}.1`, game_system_id: `system-${n}` }], today: null,
}));
const characters = (systemId: string): TradeCharacter[] => {
  const n = systemId.slice(-1);
  return [1, 2].flatMap(i => [
    { id: `own-${n}-${i}`, character_name: `Heroína ${n}.${i}`, owner_display_name: 'Jogadora A', is_mine: true },
    { id: `partner-${n}-${i}`, character_name: `Guardião ${n}.${i}`, owner_display_name: 'Jogador B', is_mine: false },
  ]);
};
const stacks = (characterId: string): TradeInventoryStack[] => [{ stack_id: `stack-${characterId}`, item_id: 'potion', item_name: `Poção de ${characterId}`, quantity: 3, metadata: {} }];
let offers: TradeOffer[] = [1, 2].map(n => ({
  id: `offer-${n}`, game_system_id: `system-${n}`, status: 'pending', created_at: '2026-12-04T10:00:00Z', expires_at: '2099-12-25T10:00:00Z', responded_at: null, countered_from_offer_id: null,
  sender_character: { id: `partner-${n}-${n}`, character_name: `Guardião ${n}.${n}`, owner_display_name: 'Jogador B' },
  recipient_character: { id: `own-${n}-${n}`, character_name: `Heroína ${n}.${n}`, owner_display_name: 'Jogadora A' },
  sender_lines: [{ stack_id: `stack-partner-${n}-${n}`, item_id: 'potion', item_name: 'Poção', quantity: 1, metadata: {} }], recipient_lines: [],
}));
export const calls: { name: string; body: unknown }[] = [];
export let acceptanceConflict = false;
export function setAcceptanceConflict(value: boolean) { acceptanceConflict = value; }
const wait = (ms = 180) => new Promise(resolve => setTimeout(resolve, ms));
function record(name: string, body: unknown) { calls.push({ name, body }); window.dispatchEvent(new Event('fixture:calls')); }
export async function getTradeCharacters(systemId: string) { await wait(800); return { characters: characters(systemId) }; }
export async function getTradeCharacterInventory(_systemId: string, characterId: string) { await wait(); return { stacks: stacks(characterId) }; }
export async function getTradeOffers(box: string) { await wait(); return { offers: box === 'incoming' ? offers.filter(offer => offer.status === 'pending') : box === 'history' ? offers.filter(offer => offer.status !== 'pending') : [] }; }
export async function createTradeOffer(body: unknown) { record('create', body); await wait(800); return { status: 'created' }; }
export async function counterTradeOffer(id: string, body: unknown) { record('counter', { id, body }); await wait(800); return { status: 'created' }; }
export async function respondToTradeOffer(id: string, action: string) {
  record('respond', { id, action }); await wait(500);
  offers = offers.map(offer => offer.id === id ? { ...offer, status: acceptanceConflict && action === 'accept' ? 'invalidated' : action === 'accept' ? 'accepted' : 'declined' } : offer);
  if (acceptanceConflict && action === 'accept') throw new Error('Um item ou personagem mudou desde o envio; a oferta foi encerrada.');
  return { status: action === 'accept' ? 'accepted' : 'declined' };
}
export async function cancelTradeOffer(id: string) { record('cancel', { id }); await wait(); return { status: 'cancelled' }; }
