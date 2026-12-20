import type { ProgressionRule } from '../progression-model.js';
import type { SystemModuleFlags } from '../system-modules.js';
import type { ItemEquipmentConfiguration } from './equipment.js';
import type { ItemRules } from './item-rules.js';
import type { CharacterSheetDefinition } from './sheets.js';

export type SystemTemplateVisibility = 'private' | 'public';

export interface SystemTemplateBundle {
  schema_version: 1;
  metadata: { title: string; description: string };
  sheet: CharacterSheetDefinition;
  progression: ProgressionRule;
  catalog: {
    taxonomy: Array<{ ref: string; kind: 'category' | 'rarity'; name: string; is_active: boolean }>;
    abilities: Array<{ key: string; name: string; description: string | null; ability_type: string }>;
    items: Array<{
      ref: string;
      name: string;
      description: string | null;
      item_type: string;
      item_rules: ItemRules | null;
      category_ref: string | null;
      rarity_ref: string | null;
      grants_ability: string | null;
      equipment: ItemEquipmentConfiguration | null;
    }>;
  };
  settings: {
    play_mode: ('text' | 'voice')[];
    tags: string[];
    modules: SystemModuleFlags;
    currency_name: string;
  };
  dependencies: { catalog_references: 'package'; external: string[] };
}

export interface SystemTemplateSummary {
  id: string;
  title: string;
  description: string;
  visibility: SystemTemplateVisibility;
  version: number;
  revision: number;
  published_at: string;
}

export interface ManagedSystemTemplate {
  status: 'ok';
  template: SystemTemplateSummary | null;
  bundle: SystemTemplateBundle | null;
}

export type SaveSystemTemplateInput =
  | { action: 'publish'; expected_revision: number; visibility: SystemTemplateVisibility; title: string; description: string }
  | { action: 'visibility'; expected_revision: number; visibility: SystemTemplateVisibility };

export interface SavedSystemTemplate {
  status: 'ok';
  template: SystemTemplateSummary;
}

export interface SystemTemplatePage {
  status: 'ok';
  templates: SystemTemplateSummary[];
  has_more: boolean;
}

export interface SystemTemplateVersion {
  status: 'ok';
  bundle: SystemTemplateBundle;
}

export interface SystemTemplateCloneInput {
  request_id: string;
  name: string;
}

export interface SystemTemplateClone {
  status: 'ok';
  system_id: string;
}

export interface SystemTemplateImportInput extends SystemTemplateCloneInput {
  bundle: Record<string, unknown>;
}

export interface SystemTemplateImportPreview {
  status: 'ok';
  preview: { title: string; schema_version: 1; items: number; steps: number; play_mode: ('text' | 'voice')[] };
}

export type TemplateChangedSection = 'metadata' | 'sheet' | 'progression' | 'catalog' | 'settings' | 'dependencies';

export interface SystemTemplateComparison {
  from_version: number;
  to_version: number;
  changes: TemplateChangedSection[];
}

export interface SystemTemplateComparisonResponse {
  status: 'ok';
  comparison: SystemTemplateComparison;
}

export interface SystemTemplateOrigin {
  title: string;
  current_version: number;
  latest_version: number;
}

export interface SystemTemplateOriginResponse {
  status: 'ok';
  origin: SystemTemplateOrigin | null;
}

export type TemplateUpdateBlocker = 'package_changed' | 'schema_changed' | 'local_sheet_changed' | 'missing_local_references'
  | 'local_catalog_incompatible' | 'incompatible_characters' | 'local_progression_changed';

export interface SystemTemplateUpdateImpact extends SystemTemplateComparison {
  reasons: TemplateUpdateBlocker[];
  existing_characters: number;
  compatible: boolean;
}

export interface SystemTemplateUpdateInput {
  action: 'preview' | 'apply';
  expected_version: number;
  version: number;
}

export interface SystemTemplateUpdateResponse {
  status: 'ok';
  impact: SystemTemplateUpdateImpact;
}
