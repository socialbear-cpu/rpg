export type {ProgressionRule,ProgressionValues} from '../progression-model.js';
import type {ProgressionRule,ProgressionValues} from '../progression-model.js';
export interface ProgressionVersion {id:string;revision:number;rule:ProgressionRule;created_at:string}
export interface ProgressionSettings {active_version:ProgressionVersion;existing_characters:number}
export interface ProgressionPreview {values:ProgressionValues;levels:Array<{level:number;total_xp:number}>;preserved_characters:number}
export interface ProgressionPublishInput {rule:ProgressionRule;expected_revision:number;application:'new_characters'}
