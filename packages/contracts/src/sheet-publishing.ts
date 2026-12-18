import {z} from 'zod';
import {characterSheetDefinitionSchema,characterSheetDefinitionWriteSchema} from './game-systems.js';
export const sheetDraftSchema=z.strictObject({definition:characterSheetDefinitionSchema,revision:z.number().int().positive(),published_id:z.uuid()});
export const sheetRevisionSchema=z.strictObject({expected_revision:z.number().int().positive().max(Number.MAX_SAFE_INTEGER)});
export const sheetSaveSchema=sheetRevisionSchema.extend({definition:characterSheetDefinitionWriteSchema});
export const sheetImpactInputSchema=z.strictObject({definition:characterSheetDefinitionWriteSchema});
export const sheetImpactSchema=z.strictObject({compatible:z.boolean(),existing_characters:z.number().int().nonnegative(),issues:z.array(z.strictObject({key:z.string(),reason:z.enum(['used_field_removed','used_type_changed','used_option_removed','used_control_changed','required_without_default']),character_id:z.uuid()}))});
export const sheetVersionsSchema=z.strictObject({versions:z.array(z.strictObject({id:z.uuid(),revision:z.number().int().positive(),created_at:z.iso.datetime({offset:true}),active:z.boolean()}))});
