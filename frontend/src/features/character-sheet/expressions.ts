import {pruneCharacterSheetValues} from './conditions';
import {evaluateSheetFields} from '@rpg/contracts/sheet-expressions';
import type {CharacterSheetDefinition} from '../../api';
export function resolveSheetPreview(definition:CharacterSheetDefinition,answers:Record<string,unknown>){const fields=definition.steps.flatMap(step=>step.components),numeric={...answers};for(const f of fields)if(f.type==='number'&&typeof numeric[f.key]==='string'&&numeric[f.key]!=='')numeric[f.key]=Number(numeric[f.key]);const errors:Record<string,string>={};const values=evaluateSheetFields(fields,numeric,(key,error)=>{errors[key]=error instanceof Error?error.message:'Não foi possível calcular a ficha.';});return {values:pruneCharacterSheetValues(definition,values),errors,error:Object.values(errors)[0]??''};}
