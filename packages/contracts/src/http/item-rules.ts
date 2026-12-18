import type { SheetPrerequisite } from './sheets.js';

export interface ItemProperties {
  weight?: number | undefined;
  capacity?: number | undefined;
  durability?: number | undefined;
  uses?: number | undefined;
  custom?: Record<string, string | number | boolean> | undefined;
}

export interface ItemConsumable {
  prerequisites?: SheetPrerequisite[] | undefined;
  recover?: { resource_key: string; amount: number } | undefined;
  apply_conditions?: string[] | undefined;
  remove_conditions?: string[] | undefined;
  action_key?: string | undefined;
  grant_ability?: { key: string; duration_minutes: number } | undefined;
}

export interface ItemRules {
  properties?: ItemProperties | undefined;
  consumable?: ItemConsumable | undefined;
}

export interface ItemConsumption {
  stack_id: string;
  request_id: string;
}

export interface ItemConsumptionResult {
  quantity: number;
  recovered: number;
}
