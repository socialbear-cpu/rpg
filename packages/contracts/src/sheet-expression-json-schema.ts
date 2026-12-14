import { sheetBinaryOperators, sheetFunctions, sheetModifierReferences, sheetProgressionReferences, sheetResourceReferences } from './sheet-expressions.js';

const reference={$ref:'SheetExpression#'};
export const sheetExpressionJsonSchema={$id:'SheetExpression',oneOf:[
 {type:'object',required:['kind','value'],additionalProperties:false,properties:{kind:{const:'number'},value:{type:'number',minimum:-9007199254740991,maximum:9007199254740991}}},
 {type:'object',required:['kind','key'],additionalProperties:false,properties:{kind:{const:'field'},key:{type:'string',pattern:'^[a-z][a-z0-9_]{0,39}$'}}},
 {type:'object',required:['kind','key','option'],additionalProperties:false,properties:{kind:{const:'selection'},key:{type:'string',pattern:'^[a-z][a-z0-9_]{0,39}$'},option:{type:'string',minLength:1,maxLength:80}}},
 {type:'object',required:['kind','key'],additionalProperties:false,properties:{kind:{const:'condition'},key:{type:'string',pattern:'^[a-z][a-z0-9_]{0,39}$'}}},
 {type:'object',required:['kind','key','reference'],additionalProperties:false,properties:{kind:{const:'resource'},key:{type:'string',pattern:'^[a-z][a-z0-9_]{0,39}$'},reference:{enum:sheetResourceReferences}}},
 {type:'object',required:['kind','reference'],additionalProperties:false,properties:{kind:{const:'progression'},reference:{enum:sheetProgressionReferences}}},
 {type:'object',required:['kind','key','reference'],additionalProperties:false,properties:{kind:{const:'modifier'},key:{type:'string',pattern:'^[a-z][a-z0-9_]{0,39}$'},reference:{enum:sheetModifierReferences}}},
 {type:'object',required:['kind','operator','left','right'],additionalProperties:false,properties:{kind:{const:'binary'},operator:{enum:sheetBinaryOperators},left:reference,right:reference}},
 {type:'object',required:['kind','name','args'],additionalProperties:false,properties:{kind:{const:'call'},name:{enum:sheetFunctions},args:{type:'array',minItems:1,maxItems:20,items:reference}}}
]} as const;
