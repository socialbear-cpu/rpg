import type { SheetPrerequisite } from './sheets.js';

export interface SheetEquipmentSlot {
  key: string;
  label: string;
  category_ids?: string[] | undefined;
}

export interface EquipmentBonuses {
  modifiers?: Array<{ target_key: string; amount: number }> | undefined;
  ability_keys?: string[] | undefined;
  effect_keys?: string[] | undefined;
}

export interface SheetEquipmentSet extends EquipmentBonuses {
  key: string;
  label: string;
  pieces: number;
}

export interface ItemEquipmentConfiguration extends EquipmentBonuses {
  slot_keys: string[];
  prerequisites?: SheetPrerequisite[] | undefined;
  set_key?: string | undefined;
  bound?: boolean | undefined;
}

export type EquipmentEligibility = 'eligible' | 'not_configured' | 'slot_unavailable' | 'slot_occupied' | 'category_mismatch' | 'prerequisite_unmet' | 'archived';

export interface CharacterEquipment {
  slots: SheetEquipmentSlot[];
  candidates: Array<{ stack_id: string; item_name: string; slot_keys: string[]; eligibility: EquipmentEligibility }>;
  equipped?: Array<{ stack_id: string; slot_keys: string[] }>;
  active_sets?: string[];
  modifiers?: Array<{ target_key: string; amount: number }>;
}

export interface EquipmentChange {
  request_id: string;
  stack_id: string;
  equipped: boolean;
}

export interface EquipmentChangeResult {
  equipped: boolean;
}
