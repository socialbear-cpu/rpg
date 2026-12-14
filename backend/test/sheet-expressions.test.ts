import {sheetSaveSchema} from '@rpg/contracts/sheet-publishing';
import {describe,it,expect} from 'vitest';
import {parseSheetExpression,evaluateSheetFields,formatSheetExpression} from '@rpg/contracts/sheet-expressions';
describe('restricted sheet expressions',()=>{
 it('evaluates numeric references, arithmetic and whitelisted functions',()=>{const formula=parseSheetExpression('max(1, floor(strength / 2)) + 3');expect(evaluateSheetFields([{key:'strength',type:'number',default_value:7},{key:'bonus',type:'number',formula}],{})).toEqual({strength:7,bonus:6});});
 it('keeps provided answers and calculates dependent formulas',()=>{expect(evaluateSheetFields([{key:'a',type:'number',default_value:2},{key:'b',type:'number',formula:parseSheetExpression('a*3')}],{a:4,b:999})).toEqual({a:4,b:12});});
 it.each(['globalThis.process.exit()','a.constructor','Math.random()','1;alert(1)','1+'.repeat(600)+'1'])('rejects code and costly expressions: %s',source=>expect(()=>parseSheetExpression(source)).toThrow());
 it('rejects cycles, missing refs, division by zero and overflow',()=>{for(const fields of [[{key:'a',type:'number',formula:parseSheetExpression('a+1')}],[{key:'a',type:'number',formula:parseSheetExpression('unknown+1')}],[{key:'a',type:'number',formula:parseSheetExpression('1/0')}],[{key:'a',type:'number',formula:{kind:'number',value:Infinity}}]])expect(()=>evaluateSheetFields(fields as any,{})).toThrow();});
});
it('rejects deeply nested AST before recursive schema parsing',()=>{let formula:any={kind:'number',value:1};for(let i=0;i<1700;i++)formula={kind:'call',name:'floor',args:[formula]};const input={expected_revision:1,definition:{version:1,steps:[{key:'main',label:'Main',position:0,components:[{key:'number',label:'Number',type:'number',position:0,width:'full',required:false,show_on_card:false,formula}]}]}};expect(()=>sheetSaveSchema.safeParse(input)).not.toThrow();expect(sheetSaveSchema.safeParse(input).success).toBe(false);});

describe('publishing formulas with player input', () => {
  function draft(source: string) {
    const field = { type: 'number', width: 'full', required: false, show_on_card: false };
    return { expected_revision: 1, definition: { version: 1, steps: [{
      key: 'main', label: 'Main', position: 0, components: [
        { ...field, key: 'input', label: 'Input', position: 0 },
        { ...field, key: 'total', label: 'Total', position: 1, formula: parseSheetExpression(source) },
      ],
    }] } };
  }

  it('accepts a formula whose denominator depends on an actual player answer', () => {
    const input = draft('10 / (input - 1)');
    expect(sheetSaveSchema.safeParse(input).success).toBe(true);
    const fields = input.definition.steps[0]!.components;
    expect(evaluateSheetFields(fields, { input: 3, total: 900 })).toEqual({ input: 3, total: 5 });
    expect(() => evaluateSheetFields(fields, { input: 1 })).toThrow('Divisão por zero');
  });

  it.each(['unknown + 1', 'total + input', '1 / 0'])('rejects invalid published formula %s', (source) => {
    expect(sheetSaveSchema.safeParse(draft(source)).success).toBe(false);
  });

  it.each([
    ['if(input >= 2 && input != 5, max(1, input - 1), 0)', 3, 2],
    ['if(input == 0 || 10 / input > 1, 7, 2)', 0, 7],
    ['if(!(input <= 4), 10, 2)', 6, 10],
    ['if(input < 1, 0, 20 / input)', 0, 0],
  ] as const)('publishes and evaluates %s', (source, value, total) => {
    const input = draft(source);
    expect(sheetSaveSchema.safeParse(input).success).toBe(true);
    const fields = input.definition.steps[0]!.components;
    const formula = parseSheetExpression(source);
    expect(parseSheetExpression(formatSheetExpression(formula))).toEqual(formula);
    expect(evaluateSheetFields(fields, { input: value })).toEqual({ input: value, total });
  });

  it.each(['if(1, 2)', 'not(0, 1)', 'if(1, 2, 3, 4)', '1 === 2'])('rejects malformed conditions %s', (source) => {
    expect(() => parseSheetExpression(source)).toThrow();
  });

  it('validates references in both branches even when one branch is skipped at runtime', () => {
    expect(sheetSaveSchema.safeParse(draft('if(1, 3, unknown)')).success).toBe(false);
  });
});
