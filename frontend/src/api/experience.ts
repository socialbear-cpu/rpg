import type { CharacterExperienceHistoryItem } from '@rpg/contracts/http/experience';
export type { CharacterExperienceHistoryItem };
import type { ExperienceSourceType, ExperienceSource, ExperienceSourceInput, ExperienceSettings, ExperienceSettingsInput, CharacterExperienceSummary } from "@rpg/contracts/experience";
export type { ExperienceSourceType, ExperienceSource, ExperienceSourceInput, ExperienceSettings, ExperienceSettingsInput, CharacterExperienceSummary };
import { authenticatedRequest, jsonRequest } from './client';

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
