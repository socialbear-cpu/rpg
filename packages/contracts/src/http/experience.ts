import type { ExperienceSourceType, ExperienceSource, ExperienceSourceInput, ExperienceSettings, ExperienceSettingsInput, CharacterExperienceSummary } from "../experience.js";
export interface CharacterExperienceHistoryItem {
  id: string;
  source_type: ExperienceSourceType;
  source_name: string;
  amount: number;
  created_at: string;
}
export type { ExperienceSourceType, ExperienceSource, ExperienceSourceInput, ExperienceSettings, ExperienceSettingsInput, CharacterExperienceSummary } from '../experience.js';
