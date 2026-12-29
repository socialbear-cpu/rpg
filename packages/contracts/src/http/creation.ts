import type { SheetActionRoll, SheetPrerequisite } from './sheets.js';

export interface CreationRoll extends Pick<SheetActionRoll, 'faces' | 'quantity' | 'modifier' | 'keep'> {
  field_key: string;
  dice_by_choice?: {
    field_key: string;
    level_up?: boolean | undefined;
    adjustment?: { kind: 'ability' | 'value' | 'modifier'; key: string } | undefined;
    options: { option: string; faces: SheetActionRoll['faces'] }[];
  } | undefined;
  result_key?: string | undefined;
  bonuses?: { field_key: string; option: string; amount: number }[] | undefined;
  attempts: number;
  minimum?: number | undefined;
  maximum?: number | undefined;
}

export interface CreationRollResult {
  choice?: string | undefined;
  attempt: number;
  rolls: number[];
  kept: number[];
  total: number;
}

export interface CreationRollDraft {
  draft_id: string;
  revision: number;
  results: Record<string, CreationRollResult>;
}

export interface CreationRollSubmission {
  draft_id: string;
  revision: number;
  request_id: string;
}

export interface CreationGrant {
  items?: Array<{ item_id: string; quantity: number }> | undefined;
  ability_keys?: string[] | undefined;
  effect_keys?: string[] | undefined;
}

export interface CreationBudget {
  key: string;
  label: string;
  points: number;
  fields: Array<{ field_key: string; minimum: number; maximum: number; costs?: number[] | undefined }>;
}

export interface CreationChoiceGroup {
  field_key: string;
  minimum: number;
  maximum: number;
  options?: Array<{ value: string; prerequisites?: Exclude<SheetPrerequisite, { kind: 'level' }>[] | undefined; grants?: CreationGrant | undefined }> | undefined;
}

export interface CreationTemplate {
  key: string;
  label: string;
  values: Record<string, string | number | string[]>;
  grants?: CreationGrant | undefined;
}

export interface SheetCreation {
  rolls?: CreationRoll[] | undefined;
  budgets?: CreationBudget[] | undefined;
  groups?: CreationChoiceGroup[] | undefined;
  templates?: CreationTemplate[] | undefined;
  requires_approval?: boolean | undefined;
}

export interface CreationRequest {
  id: string;
  character_name: string;
  attributes: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected';
}

export interface CreationRequests {
  can_review: boolean;
  requests: CreationRequest[];
}
