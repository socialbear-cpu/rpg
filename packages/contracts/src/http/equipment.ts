import type { SheetPrerequisite } from './sheets.js';

export interface SheetEquipmentSlot {
  key: string;
  label: string;
  category_ids?: string[] | undefined;
}

export interface ItemEquipmentConfiguration {
  slot_keys: string[];
  prerequisites?: SheetPrerequisite[] | undefined;
}

export type EquipmentEligibility = 'eligible' | 'not_configured' | 'slot_unavailable' | 'category_mismatch' | 'prerequisite_unmet' | 'archived';

export interface CharacterEquipment {
  slots: SheetEquipmentSlot[];
  candidates: Array<{ stack_id: string; item_name: string; slot_keys: string[]; eligibility: EquipmentEligibility }>;
}
