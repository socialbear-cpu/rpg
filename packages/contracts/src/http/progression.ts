export type {ProgressionRule,ProgressionValues} from '../progression-model.js';
import type {ProgressionRule,ProgressionValues} from '../progression-model.js';
export interface ProgressionVersion {id:string;revision:number;rule:ProgressionRule;created_at:string}
export interface ProgressionSettings {active_version:ProgressionVersion;existing_characters:number}
export interface ProgressionPreview {values:ProgressionValues;levels:Array<{level:number;total_xp:number}>;preserved_characters:number}
export interface ProgressionPublishInput {rule:ProgressionRule;expected_revision:number;application:'new_characters'}

export interface MilestoneChoice {
  key: string;
  label: string;
  attributes?: Record<string, number> | undefined;
  resources?: Record<string, number> | undefined;
  ability_keys?: string[] | undefined;
}

export interface SheetMilestone {
  key: string;
  label: string;
  level?: number | undefined;
  requires_approval?: boolean | undefined;
  after?: { milestone_key: string; choice_key: string } | undefined;
  choices: MilestoneChoice[];
}

export interface CharacterMilestones {
  entries: Array<{ key: string; status: 'locked' | 'available' | 'pending' | 'granted' | 'rejected'; choice_key?: string | undefined }>;
}

export interface MilestoneReviewQueue {
  entries: Array<{ character_id: string; character_name: string; milestone_key: string; milestone_label: string; choice_label: string }>;
}

export interface MilestoneDecisionResult {
  status: 'pending' | 'granted' | 'rejected';
}

export interface ProgressionCredit {
  character_id: string;
  source_id: string;
  request_id: string;
}
