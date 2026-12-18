import type { SheetPrerequisite } from './sheets.js';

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
