import type { CharacterSheetFieldType, CharacterSheetField, CharacterSheetOption, CharacterSheetCondition, CharacterSheetVisualElementBase, CharacterSheetVisualElement, CharacterSheetComponentBase, CharacterSheetComponent, CharacterSheetStep, CharacterSheetLayoutMode, CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
export type { CharacterSheetFieldType, CharacterSheetField, CharacterSheetOption, CharacterSheetCondition, CharacterSheetVisualElementBase, CharacterSheetVisualElement, CharacterSheetComponentBase, CharacterSheetComponent, CharacterSheetStep, CharacterSheetLayoutMode, CharacterSheetDefinition };
import { authenticatedRequest, jsonRequest } from './client';
import type { CharacterSheetRecord } from '@rpg/contracts/http/characters';
import type { CharacterSheetFieldUpdate } from '@rpg/contracts/http/sheets';
import type { CharacterAbilities, CharacterAbilityUpdate } from '@rpg/contracts/http/sheets';
import type { CharacterActionHistory, CharacterActionRequest, CharacterActionResult, CharacterActionUses } from '@rpg/contracts/http/sheets';
import type { CharacterBaseAttributeResult, CharacterBaseAttributeUpdate, CharacterEffects, CharacterEffectUpdate, CharacterResources, CharacterResourceUpdate, CharacterRestRequest, CharacterRestResult, CharacterRuleEventRequest, CharacterRuleEventResult } from '@rpg/contracts/http/sheets';

const characterActionsPath = (systemId: string, characterId: string) =>
  `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/actions`;

export function executeCharacterAction(systemId: string, characterId: string, key: string, input: CharacterActionRequest) {
  return jsonRequest<CharacterActionResult>(`${characterActionsPath(systemId, characterId)}/${encodeURIComponent(key)}`, 'POST', input);
}

export function getCharacterActionHistory(systemId: string, characterId: string, before: string | null, signal: AbortSignal) {
  const query = before ? `?before=${encodeURIComponent(before)}` : '';
  return authenticatedRequest<CharacterActionHistory>(characterActionsPath(systemId, characterId) + query, { signal });
}

export function getCharacterActionUses(systemId: string, characterId: string, signal: AbortSignal) {
  return authenticatedRequest<CharacterActionUses>(characterActionsPath(systemId, characterId) + '/uses', { signal });
}

const characterAbilitiesPath = (systemId: string, characterId: string) =>
  `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/abilities`;

export function getCharacterAbilities(systemId: string, characterId: string, signal: AbortSignal) {
  return authenticatedRequest<CharacterAbilities>(characterAbilitiesPath(systemId, characterId), { signal });
}

export function setCharacterAbility(systemId: string, characterId: string, key: string, input: CharacterAbilityUpdate) {
  return jsonRequest<CharacterAbilities>(`${characterAbilitiesPath(systemId, characterId)}/${encodeURIComponent(key)}`, 'PATCH', input);
}

export function restCharacter(systemId: string, characterId: string, input: CharacterRestRequest) {
  const path = `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/rest`;
  return jsonRequest<CharacterRestResult>(path, 'POST', input);
}

export function emitCharacterRuleEvent(systemId: string, characterId: string, input: CharacterRuleEventRequest) {
  const path = `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/rule-events`;
  return jsonRequest<CharacterRuleEventResult>(path, 'POST', input);
}

export function setCharacterBaseAttribute(systemId: string, characterId: string, key: string, input: CharacterBaseAttributeUpdate) {
  const path = `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/attributes/${encodeURIComponent(key)}`;
  return jsonRequest<CharacterBaseAttributeResult>(path, 'PATCH', input);
}

export function getCharacterSheetRecord(systemId: string, characterId: string, signal?: AbortSignal) {
  const path = `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/sheet`;
  return authenticatedRequest<CharacterSheetRecord>(path, { signal });
}

export function setCharacterSheetField(systemId: string, characterId: string, key: string, input: CharacterSheetFieldUpdate) {
  const path = `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/fields/${encodeURIComponent(key)}`;
  return jsonRequest<CharacterBaseAttributeResult>(path, 'PATCH', input);
}

const characterResourcesPath = (systemId: string, characterId: string) =>
  `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/resources`;

export function getCharacterResources(systemId: string, characterId: string) {
  return authenticatedRequest<CharacterResources>(characterResourcesPath(systemId, characterId));
}

export function setCharacterResource(systemId: string, characterId: string, key: string, input: CharacterResourceUpdate) {
  return jsonRequest<CharacterResources>(`${characterResourcesPath(systemId, characterId)}/${encodeURIComponent(key)}`, 'PATCH', input);
}

const characterEffectsPath = (systemId: string, characterId: string) =>
  `/api/v1/game-systems/${encodeURIComponent(systemId)}/characters/${encodeURIComponent(characterId)}/effects`;

export function getCharacterEffects(systemId: string, characterId: string) {
  return authenticatedRequest<CharacterEffects>(characterEffectsPath(systemId, characterId));
}

export function setCharacterEffect(systemId: string, characterId: string, key: string, input: CharacterEffectUpdate) {
  return jsonRequest<CharacterEffects>(`${characterEffectsPath(systemId, characterId)}/${encodeURIComponent(key)}`, 'PATCH', input);
}

export function getCharacterSheet(systemId: string, characterId?:string) {
  return authenticatedRequest<{ game_system_id: string; definition: CharacterSheetDefinition; publication_id?: string }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/character-sheet${characterId?`?character_id=${encodeURIComponent(characterId)}`:''}`,
  );
}

export function updateGameSystemCharacterSheet(systemId: string, definition: CharacterSheetDefinition) {
  return jsonRequest<{ definition: CharacterSheetDefinition }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/character-sheet`,
    'PUT', { definition },
  );
}

export interface SheetDraft {definition:CharacterSheetDefinition;revision:number;published_id:string}
export interface SheetImpact {compatible:boolean;existing_characters:number;issues:Array<{key:string;reason:string;character_id:string}>}
export interface SheetVersions {versions:Array<{id:string;revision:number;created_at:string;active:boolean}>}
const sheetPath=(id:string)=>'/api/v1/owner/game-systems/'+encodeURIComponent(id)+'/character-sheet';
export const getSheetDraft=(id:string)=>authenticatedRequest<SheetDraft>(sheetPath(id)+'/draft');
export const saveSheetDraft=(id:string,definition:CharacterSheetDefinition,expected_revision:number)=>jsonRequest<SheetDraft>(sheetPath(id)+'/draft','PUT',{definition,expected_revision});
export const getSheetImpact=(id:string,definition:CharacterSheetDefinition)=>jsonRequest<SheetImpact>(sheetPath(id)+'/impact','POST',{definition});
export const publishSheetDraft=(id:string,expected_revision:number)=>jsonRequest<SheetDraft>(sheetPath(id)+'/publish','POST',{expected_revision});
export const getSheetVersions=(id:string)=>authenticatedRequest<SheetVersions>(sheetPath(id)+'/versions');
export const restoreSheetVersion=(id:string,version:string,expected_revision:number)=>jsonRequest<SheetDraft>(sheetPath(id)+'/versions/'+encodeURIComponent(version)+'/restore','POST',{expected_revision});

export const getSheetRestoreImpact=(id:string,version:string)=>jsonRequest<SheetImpact>(sheetPath(id)+'/versions/'+encodeURIComponent(version)+'/impact','POST',{});
