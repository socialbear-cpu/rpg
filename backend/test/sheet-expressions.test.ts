import {sheetSaveSchema} from '@rpg/contracts/sheet-publishing';
import {describe,it,expect} from 'vitest';
import {parseSheetExpression,evaluateSheetFields} from '@rpg/contracts/sheet-expressions';
describe('restricted sheet expressions',()=>{
 it('evaluates numeric references, arithmetic and whitelisted functions',()=>{const formula=parseSheetExpression('max(1, floor(strength / 2)) + 3');expect(evaluateSheetFields([{key:'strength',type:'number',default_value:7},{key:'bonus',type:'number',formula}],{})).toEqual({strength:7,bonus:6});});
 it('keeps provided answers and calculates dependent formulas',()=>{expect(evaluateSheetFields([{key:'a',type:'number',default_value:2},{key:'b',type:'number',formula:parseSheetExpression('a*3')}],{a:4,b:999})).toEqual({a:4,b:12});});
 it.each(['globalThis.process.exit()','a.constructor','Math.random()','1;alert(1)','1+'.repeat(600)+'1'])('rejects code and costly expressions: %s',source=>expect(()=>parseSheetExpression(source)).toThrow());
 it('rejects cycles, missing refs, division by zero and overflow',()=>{for(const fields of [[{key:'a',type:'number',formula:parseSheetExpression('a+1')}],[{key:'a',type:'number',formula:parseSheetExpression('unknown+1')}],[{key:'a',type:'number',formula:parseSheetExpression('1/0')}],[{key:'a',type:'number',formula:{kind:'number',value:Infinity}}]])expect(()=>evaluateSheetFields(fields as any,{})).toThrow();});
});
it('rejects deeply nested AST before recursive schema parsing',()=>{let formula:any={kind:'number',value:1};for(let i=0;i<1700;i++)formula={kind:'call',name:'floor',args:[formula]};const input={expected_revision:1,definition:{version:1,steps:[{key:'main',label:'Main',position:0,components:[{key:'number',label:'Number',type:'number',position:0,width:'full',required:false,show_on_card:false,formula}]}]}};expect(()=>sheetSaveSchema.safeParse(input)).not.toThrow();expect(sheetSaveSchema.safeParse(input).success).toBe(false);});
