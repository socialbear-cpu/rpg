import type { SheetActionCritical, SheetActionCriticalResult, SheetActionDefinition, SheetActionReroll, SheetActionRoll, SheetActionRollKeep, SheetEffectDefinition, SheetEquipmentTrigger, SheetModifierDefinition, SheetResourceDefinition, SheetRuleEventDefinition } from './http/sheets.js';

export const sheetBinaryOperators = ['+', '-', '*', '/', '<', '<=', '>', '>=', '==', '!=', '&&', '||'] as const;
export const sheetFunctions = ['min', 'max', 'floor', 'ceil', 'not', 'if'] as const;
export const sheetResourceReferences = ['resource_current', 'resource_max'] as const;
export const sheetProgressionReferences = ['progression_level', 'progression_xp'] as const;
export const sheetModifierReferences = ['modifier', 'effective'] as const;
type SheetResourceReference = typeof sheetResourceReferences[number];
type SheetProgressionReference = typeof sheetProgressionReferences[number];
type SheetBinaryOperator = typeof sheetBinaryOperators[number];
type SheetFunction = typeof sheetFunctions[number];

const operatorPrecedence: Record<SheetBinaryOperator, number> = {
 '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4,
 '+': 5, '-': 5, '*': 6, '/': 6,
};
const exactArity: Partial<Record<SheetFunction, number>> = { floor: 1, ceil: 1, not: 1, if: 3 };
const fieldKeyPattern = /^[a-z][a-z0-9_]{0,39}$/;
export const diceFaces = [4, 6, 8, 10, 12, 20, 100] as const;
export const maxActionRechargeMinutes = 10_080;

export function criticalThresholdsAreValid(faces: number, { success_at_or_above: success, failure_at_or_below: failure }: SheetActionCritical): boolean {
  return (success !== undefined || failure !== undefined)
    && [success, failure].every((value) => value === undefined || (Number.isInteger(value) && value >= 1 && value <= faces))
    && (success === undefined || failure === undefined || failure < success);
}

export function classifyDiceCritical(dice: readonly number[], { success_at_or_above: success, failure_at_or_below: failure }: SheetActionCritical): SheetActionCriticalResult {
  const hasSuccess = success !== undefined && dice.some((value) => value >= success);
  const hasFailure = failure !== undefined && dice.some((value) => value <= failure);
  if (hasSuccess && hasFailure) return 'both';
  if (hasSuccess) return 'success';
  return hasFailure ? 'failure' : 'none';
}

function actionRollIsValid({ faces, quantity, modifier, keep, reroll, critical, difficulty }: SheetActionRoll): boolean {
  return diceFaces.some((allowed) => allowed === faces)
    && Number.isInteger(quantity) && quantity >= 1 && quantity <= 20
    && Number.isInteger(modifier) && modifier >= -100 && modifier <= 100
    && (keep === undefined || ((keep.mode === 'highest' || keep.mode === 'lowest')
      && Number.isInteger(keep.count) && keep.count >= 1 && keep.count <= quantity))
    && (reroll === undefined || ((reroll.direction === 'at_or_below' || reroll.direction === 'at_or_above')
      && Number.isInteger(reroll.threshold) && reroll.threshold >= 1 && reroll.threshold <= faces))
    && (critical === undefined || criticalThresholdsAreValid(faces, critical))
    && (difficulty === undefined || Number.isSafeInteger(difficulty));
}

export function matchesDieReroll(value: number, { direction, threshold }: SheetActionReroll): boolean {
  return direction === 'at_or_below' ? value <= threshold : value >= threshold;
}

export function selectKeptDice(rolls: readonly number[], { mode, count }: SheetActionRollKeep): number[] {
  return [...rolls].sort((a, b) => mode === 'highest' ? b - a : a - b).slice(0, count);
}

export function sheetActionsAreValid(actions: readonly SheetActionDefinition[], resources: readonly SheetResourceDefinition[],
 fields: readonly { type: string; key: string }[], effects: readonly Pick<SheetEffectDefinition, 'key'>[]): boolean {
  const costKeys = new Set(resources.filter(({ edit_mode, spend_amount }) => edit_mode === 'player' && spend_amount !== undefined)
    .map(({ key }) => key));
  const numericKeys = new Set(fields.filter(({ type }) => type === 'number').map(({ key }) => key));
  const effectKeys = new Set(effects.map(({ key }) => key));
  function outcomeEffectsAreValid({ difficulty, outcome_effects }: SheetActionRoll): boolean {
    if (outcome_effects === undefined) return true;
    const { success, failure } = outcome_effects;
    return difficulty !== undefined && (success !== undefined || failure !== undefined)
      && [success, failure].every((key) => key === undefined || effectKeys.has(key));
  }
  return actions.length <= 20 && new Set(actions.map(({ key }) => key)).size === actions.length
    && actions.every(({ key, label, description, resource_key, roll, uses_per_rest, recharge_minutes }) => fieldKeyPattern.test(key)
      && label.trim().length > 0 && label.trim().length <= 80 && (description?.trim().length ?? 0) <= 500
      && (resource_key === undefined || costKeys.has(resource_key))
      && (uses_per_rest === undefined || (Number.isInteger(uses_per_rest) && uses_per_rest >= 1 && uses_per_rest <= 100))
      && (recharge_minutes === undefined || (uses_per_rest !== undefined && Number.isInteger(recharge_minutes)
        && recharge_minutes >= 1 && recharge_minutes <= maxActionRechargeMinutes))
      && (roll === undefined || (actionRollIsValid(roll)
        && (roll.attribute_key === undefined || numericKeys.has(roll.attribute_key))
        && outcomeEffectsAreValid(roll))));
}

export type SheetExpression =
 | { kind: 'number'; value: number }
 | { kind: 'field'; key: string }
 | { kind: 'selection'; key: string; option: string }
 | { kind: 'condition'; key: string }
 | { kind: 'resource'; key: string; reference: SheetResourceReference }
 | { kind: 'progression'; reference: SheetProgressionReference }
 | { kind: 'modifier'; key: string; reference: typeof sheetModifierReferences[number] }
 | { kind: 'binary'; operator: SheetBinaryOperator; left: SheetExpression; right: SheetExpression }
 | { kind: 'call'; name: SheetFunction; args: SheetExpression[] };

export function validateSheetExpression(value:unknown):asserts value is SheetExpression{
 let count=0;
 function visit(candidate:unknown,depth:number){
 if(++count>256||depth>16||!candidate||typeof candidate!=='object'||Array.isArray(candidate))throw Error('Expressão excede os limites.');
 const node = candidate as Record<string, unknown>;
 const keys=Object.keys(node).sort().join(',');
 if(node.kind==='number'&&keys==='kind,value'&&typeof node.value==='number'&&Number.isFinite(node.value)&&Math.abs(node.value)<=Number.MAX_SAFE_INTEGER)return;
 if((node.kind==='field'||node.kind==='condition')&&keys==='key,kind'&&typeof node.key==='string'&&fieldKeyPattern.test(node.key))return;
 if(node.kind==='resource'&&keys==='key,kind,reference'&&typeof node.key==='string'&&fieldKeyPattern.test(node.key)
  &&sheetResourceReferences.some(reference=>reference===node.reference))return;
 if(node.kind==='progression'&&keys==='kind,reference'
  &&sheetProgressionReferences.some(reference=>reference===node.reference))return;
 if(node.kind==='modifier'&&keys==='key,kind,reference'&&typeof node.key==='string'&&fieldKeyPattern.test(node.key)
  &&sheetModifierReferences.some(reference=>reference===node.reference))return;
 if(node.kind==='selection'&&keys==='key,kind,option'&&typeof node.key==='string'&&fieldKeyPattern.test(node.key)
  &&typeof node.option==='string'&&node.option.length>0&&[...node.option].length<=80
  &&!/[\u0000\uD800-\uDFFF]/u.test(node.option))return;
 if(node.kind==='binary'&&keys==='kind,left,operator,right'&&sheetBinaryOperators.some(operator=>operator===node.operator)){visit(node.left,depth+1);visit(node.right,depth+1);return;}
 if(node.kind==='call'&&keys==='args,kind,name'&&Array.isArray(node.args)&&node.args.length>0&&node.args.length<=20){
  const name=sheetFunctions.find(candidate=>candidate===node.name);
  if(name&&(exactArity[name]===undefined||node.args.length===exactArity[name])){
   for(const argument of node.args)visit(argument,depth+1);
   return;
  }
 }throw Error('Expressão inválida.');}
 visit(value,0);if(formatSheetExpression(value as SheetExpression).length>1000)throw Error('Expressão excede 1.000 caracteres.');if(JSON.stringify(value).length>16000)throw Error('Expressão excede os limites.');
}
export function parseSheetExpression(source:string):SheetExpression{
 if(source.length>1000||!source.trim())throw Error('Use uma expressão de até 1.000 caracteres.');
 const tokens=source.match(/"(?:[^"\\\u0000-\u001f]|\\["\\/bfnrt]|\\u[0-9a-fA-F]{4})*"|\d+(?:\.\d+)?|[a-z][a-z0-9_]*|<=|>=|==|!=|&&|\|\||\S/g)??[];let i=0,depth=0;
 function expression(min=0):SheetExpression{if(++depth>16)throw Error('Expressão profunda demais.');let node:SheetExpression;const token=tokens[i++];
 if(token==='-')node={kind:'binary',operator:'-',left:{kind:'number',value:0},right:expression(7)};
 else if(token==='!')node={kind:'call',name:'not',args:[expression(7)]};
 else if(token==='('){node=expression();if(tokens[i++]!==')')throw Error('Feche os parênteses.');}
 else if(token&&/^\d+(\.\d+)?$/.test(token))node={kind:'number',value:Number(token)};
 else if((token==='progression_level'||token==='progression_xp')&&tokens[i]==='('){
  i++;
  if(tokens[i++]!==')')throw Error('Use '+token+'() sem argumentos.');
  node={kind:'progression',reference:token};
 }
 else if((token==='resource_current'||token==='resource_max')&&tokens[i]==='('){
  i++;
  const key=tokens[i++];
  if(!key||!fieldKeyPattern.test(key)||tokens[i++]!==')')throw Error('Use '+token+'(chave).');
  node={kind:'resource',key,reference:token};
 }
 else if((token==='modifier'||token==='effective')&&tokens[i]==='('){
  i++;
  const key=tokens[i++];
  if(!key||!fieldKeyPattern.test(key)||tokens[i++]!==')')throw Error('Use '+token+'(chave).');
  node={kind:'modifier',key,reference:token};
 }
 else if(token==='condition_active'&&tokens[i]==='('){
  i++;
  const key=tokens[i++];
  if(!key||!fieldKeyPattern.test(key)||tokens[i++]!==')')throw Error('Use condition_active(chave).');
  node={kind:'condition',key};
 }
 else if(token==='selected'&&tokens[i]==='('){
  i++;
  const key=tokens[i++];
  const separator=tokens[i++];
  const option=tokens[i++];
  if(!key||!fieldKeyPattern.test(key)||separator!==','||!option?.startsWith('"')||tokens[i++]!==')'){
   throw Error('Use selected(chave, "opção").');
  }
  node={kind:'selection',key,option:JSON.parse(option)};
 }
 else if(token&&fieldKeyPattern.test(token)){if(tokens[i]==='('){const name=sheetFunctions.find(candidate=>candidate===token);if(!name)throw Error('Função não permitida.');i++;const args:SheetExpression[]=[];if(tokens[i]!==')'){do{args.push(expression());if(tokens[i]!==',')break;i++;}while(true);}if(tokens[i++]!==')')throw Error('Feche os parênteses.');node={kind:'call',name,args};}else node={kind:'field',key:token};}
 else throw Error('Termo inválido.');
 while(i<tokens.length){
  const operator=sheetBinaryOperators.find(candidate=>candidate===tokens[i]);
  if(!operator||operatorPrecedence[operator]<min)break;
  i++;node={kind:'binary',operator,left:node,right:expression(operatorPrecedence[operator]+1)};
 }depth--;return node;}
 const result=expression();if(i!==tokens.length)throw Error('Expressão inválida.');validateSheetExpression(result);return result;
}
export function formatSheetExpression(node:SheetExpression):string{
 if(node.kind==='selection')return 'selected('+node.key+', '+JSON.stringify(node.option)+')';
 if(node.kind==='condition')return 'condition_active('+node.key+')';
 if(node.kind==='resource'||node.kind==='modifier')return node.reference+'('+node.key+')';
 if(node.kind==='progression')return node.reference+'()';
 if(node.kind==='number')return String(node.value);if(node.kind==='field')return node.key;if(node.kind==='binary')return '('+formatSheetExpression(node.left)+' '+node.operator+' '+formatSheetExpression(node.right)+')';return node.name+'('+node.args.map(formatSheetExpression).join(', ')+')';
}
export interface SheetValueField {
 key:string;
 type:string;
 default_value?:unknown;
 formula?:SheetExpression|undefined;
 options?:readonly { label:string; value?:string|undefined }[] | undefined;
}

interface SheetValueResource {
 key: string;
 minimum: number;
 maximum: number;
 initial: number;
 maximum_formula?: SheetExpression | undefined;
}

interface SheetProgressionValues {
 level: number;
 total_xp: number;
}

interface SheetEffectState {
 definitions: readonly SheetEffectDefinition[];
 activeKeys?: ReadonlySet<string>;
}

const startingProgression: SheetProgressionValues = { level: 1, total_xp: 0 };

export function modifierInputs(formula: SheetExpression, fields: readonly SheetValueField[]) {
 validateSheetExpression(formula);
 const inputs = new Set<string>();
 function visit(node: SheetExpression): void {
  if (node.kind === 'number') return;
  if (node.kind === 'binary') { visit(node.left); visit(node.right); return; }
  if (node.kind === 'call') return node.args.forEach(visit);
  if (node.kind !== 'field' || !fields.some(f => f.key === node.key && f.type === 'number' && !f.formula)) {
   throw Error('Use apenas atributos numéricos de base no ajuste.');
  }
  inputs.add(node.key);
 }
 visit(formula);
 return [...inputs];
}

export function resolveSheetModifiers(modifiers: readonly SheetModifierDefinition[], fields: readonly SheetValueField[],
 values: Readonly<Record<string, unknown>>, onError?: (key: string, error: unknown) => void) {
 return modifiers.map(modifier => {
  if (!modifier.formula) return modifier;
  try {
   const amount = evaluateResolvedSheetExpression(modifier.formula, fields, values);
   if (Math.abs(amount) > 1_000_000) throw Error('Ajuste fora dos limites.');
   return { ...modifier, amount };
  } catch (error) {
   if (!onError) throw error;
   onError(modifier.target_key, error);
   return modifier;
  }
 });
}

export function sheetModifiersAreValid(fields: readonly SheetValueField[], modifiers: readonly SheetModifierDefinition[]): boolean {
 const targets = new Set(fields.filter(({ type }) => type === 'number').map(({ key }) => key));
 try {
  for (const modifier of modifiers) {
   if (!modifier.formula) continue;
   if (modifier.amount !== 0) return false;
   const inputs = modifierInputs(modifier.formula, fields);
   const defaults = Object.fromEntries(fields.map(f => [f.key, f.default_value]));
   if (inputs.every(key => typeof defaults[key] === 'number')) resolveSheetModifiers([modifier], fields, defaults);
  }
 } catch { return false; }
 return modifiers.length <= 20 && new Set(modifiers.map(({ key }) => key)).size === modifiers.length
  && modifiers.every(({ key, label, target_key, amount }) => fieldKeyPattern.test(key)
   && label.trim().length > 0 && label.trim().length <= 80 && targets.has(target_key)
   && Number.isInteger(amount) && Math.abs(amount) <= 1_000_000);
}

export function sheetRuleEventsAreValid(events: readonly SheetRuleEventDefinition[]): boolean {
 return events.length <= 20 && new Set(events.map(({ key }) => key)).size === events.length
  && events.every(({ key, label }) => fieldKeyPattern.test(key) && label.trim().length > 0 && label.trim().length <= 80);
}

export function sheetEquipmentTriggerMatches(activation: SheetEffectDefinition['activate_on'],
 operation: SheetEquipmentTrigger['operation'], changedSlots: readonly string[]): boolean {
 return typeof activation === 'object' && activation.event === 'equipment_changed'
  && activation.operation === operation && changedSlots.length > 0
  && (activation.slot_key === undefined || changedSlots.includes(activation.slot_key));
}

export function sheetEffectsAreValid(fields: readonly SheetValueField[], effects: readonly SheetEffectDefinition[],
 resources: readonly Pick<SheetValueResource, 'key' | 'minimum' | 'maximum'>[] = [],
 actions: readonly Pick<SheetActionDefinition, 'key'>[] = [], events: readonly SheetRuleEventDefinition[] = [],
 equipmentSlots: readonly { key: string }[] = []): boolean {
 const targets = new Set(fields.filter(({ type }) => type === 'number').map(({ key }) => key));
 const balances = new Map(resources.map((resource) => [resource.key, resource]));
 const baseTargets = new Set(fields.filter(({ type, formula }) => type === 'number' && !formula).map(({ key }) => key));
 const eventKeys = new Set(events.map(({ key }) => key));
 function activationIsValid(activation: SheetEffectDefinition['activate_on']): boolean {
  if (activation === undefined || activation === 'level_up' || activation === 'rest') return true;
  if (activation.event === 'action_used') return actions.some(({ key }) => key === activation.action_key);
  if (activation.event === 'custom_event') return eventKeys.has(activation.event_key);
  if (activation.event === 'equipment_changed') {
   return (activation.operation === 'equip' || activation.operation === 'unequip')
    && (activation.slot_key === undefined || equipmentSlots.some(({ key }) => key === activation.slot_key));
  }
  if (activation.event === 'attribute_threshold') {
   if (!baseTargets.has(activation.attribute_key) || !Number.isFinite(activation.threshold)) return false;
   return activation.direction === 'at_or_below'
    ? activation.threshold >= -Number.MAX_SAFE_INTEGER && activation.threshold < Number.MAX_SAFE_INTEGER
    : activation.direction === 'at_or_above' && activation.threshold > -Number.MAX_SAFE_INTEGER && activation.threshold <= Number.MAX_SAFE_INTEGER;
  }
  const resource = balances.get(activation.resource_key);
  if (!resource || activation.event !== 'resource_threshold' || !Number.isInteger(activation.threshold)) return false;
  return activation.direction === 'at_or_below'
   ? activation.threshold >= resource.minimum && activation.threshold < resource.maximum
   : activation.direction === 'at_or_above' && activation.threshold > resource.minimum && activation.threshold <= resource.maximum;
 }
 return effects.length <= 20 && new Set(effects.map(({ key }) => key)).size === effects.length
  && effects.every(({ key, label, description, modifier, duration_minutes, expires_on_event, combat_duration, activate_on }) => fieldKeyPattern.test(key)
   && label.trim().length > 0 && label.trim().length <= 80 && (description === undefined || description.trim().length <= 500)
   && (duration_minutes === undefined || (Number.isInteger(duration_minutes) && duration_minutes >= 1 && duration_minutes <= 1440))
   && (expires_on_event === undefined || (duration_minutes === undefined && eventKeys.has(expires_on_event)
    && !(typeof activate_on === 'object' && activate_on.event === 'custom_event' && activate_on.event_key === expires_on_event)))
   && (combat_duration === undefined || (combat_duration != null && duration_minutes === undefined && expires_on_event === undefined
    && (combat_duration.unit === 'turn' || combat_duration.unit === 'round') && Number.isInteger(combat_duration.count)
    && combat_duration.count >= 1 && combat_duration.count <= 100))
   && activationIsValid(activate_on)
   && (!modifier || (targets.has(modifier.target_key)
    && Number.isInteger(modifier.amount) && Math.abs(modifier.amount) <= 1_000_000)));
}

export function sheetModifierTotals(modifiers: readonly Pick<SheetModifierDefinition, 'target_key' | 'amount'>[] = []): Map<string, number> {
 const totals = new Map<string, number>();
 for (const { target_key, amount } of modifiers) totals.set(target_key, (totals.get(target_key) ?? 0) + amount);
 return totals;
}

function effectiveValue(value: number, amount: number): number {
 const effective = value + amount;
 if (!Number.isFinite(effective) || Math.abs(effective) > Number.MAX_SAFE_INTEGER) {
  throw Error('Valor efetivo fora dos limites.');
 }
 return effective;
}

function validateSelectionReference(field: SheetValueField | undefined, node: Extract<SheetExpression, {kind:'selection'}>) {
 if (field?.type !== 'single_select') throw Error('Campo de escolha desconhecido: '+node.key);
 if (!field.options?.some(({value,label})=>(value??label)===node.option)) {
  throw Error('Opção desconhecida para '+node.key+': '+node.option);
 }
}

export function validateSheetFieldFormulas(fields: readonly SheetValueField[], resources: readonly SheetValueResource[] = [],
 modifiers: readonly SheetModifierDefinition[] = [], effects: readonly SheetEffectDefinition[] = [],
 actions: readonly Pick<SheetActionDefinition, 'key'>[] = [], events: readonly SheetRuleEventDefinition[] = [],
 equipmentSlots: readonly { key: string }[] = []): void {
 if (!sheetModifiersAreValid(fields, modifiers)) throw Error('Modificador inválido ou atributo numérico indisponível.');
 if (!sheetEffectsAreValid(fields, effects, resources, actions, events, equipmentSlots)) throw Error('Efeito inválido ou referência indisponível.');
 const byKey = new Map(fields.map((field) => [field.key, field]));
 const resourcesByKey = new Map(resources.map((resource) => [resource.key, resource]));
 const modifierKeys = new Set(modifiers.map(({ key }) => key));
 const dynamic = modifiers.filter(m => m.formula && modifierInputs(m.formula, fields).some(key => byKey.get(key)?.default_value === undefined));
 const effectKeys = new Set(effects.map(({ key }) => key));
 const visiting = new Set<string>();
 const hasInitialValue = new Map<string, boolean>();

 function canEvaluate(node: SheetExpression): boolean {
  if (node.kind === 'number' || node.kind === 'progression') return true;
  if (node.kind === 'condition') {
   if (!effectKeys.has(node.key)) throw Error('Condição desconhecida: ' + node.key);
   return true;
  }
  if (node.kind === 'binary') {
   const left = canEvaluate(node.left);
   const right = canEvaluate(node.right);
   return left && right;
  }
  if (node.kind === 'call') return node.args.map(canEvaluate).every(Boolean);
  if (node.kind === 'modifier' && node.reference === 'modifier') {
   if (!modifierKeys.has(node.key)) throw Error('Modificador desconhecido: ' + node.key);
   return !dynamic.some(m => m.key === node.key);
  }
  if (node.kind === 'resource') {
   const resource = resourcesByKey.get(node.key);
   if (!resource) throw Error('Recurso desconhecido: ' + node.key);
   resolve('resource:' + resource.key, resource.maximum_formula, true);
   return false;
  }
  const field = byKey.get(node.key);
  if (node.kind === 'selection') {
   validateSelectionReference(field,node);
   // The effective selection depends on the character's answers and visibility rules.
   return false;
  }
  if (!field || field.type !== 'number') throw Error('Referência numérica desconhecida: ' + node.key);
  const available = resolve(field.key, field.formula, field.default_value !== undefined);
  return available && !(node.kind === 'modifier' && dynamic.some(m => m.target_key === node.key));
 }

 function resolve(key: string, formula: SheetExpression | undefined, hasDefault: boolean): boolean {
  const known = hasInitialValue.get(key);
  if (known !== undefined) return known;
  if (visiting.has(key)) throw Error('Referência circular: ' + key);
  visiting.add(key);
  if (formula) validateSheetExpression(formula);
  const initial = formula ? canEvaluate(formula) : hasDefault;
  visiting.delete(key);
  hasInitialValue.set(key, initial);
  return initial;
 }

 // Validate all references and cycles, then evaluate only constants and actual defaults.
 const defaults = fields.filter((field) => {
  if (field.formula && field.type !== 'number') throw Error('Fórmula exige campo numérico.');
  return resolve(field.key, field.formula, field.default_value !== undefined);
 });
 const staticResources = resources.filter((resource) => resolve('resource:' + resource.key, resource.maximum_formula, true));
 evaluateSheetFields(defaults, {}, undefined, undefined, staticResources, modifiers.filter(m => !dynamic.includes(m)), effects);
}

function createSheetExpressionEvaluator(byKey: ReadonlyMap<string, SheetValueField>, readValue: (key: string) => unknown,
 readResource: (key: string, reference: SheetResourceReference) => number, operationLimit = 12800,
 progression: SheetProgressionValues = startingProgression, modifiers: readonly SheetModifierDefinition[] = [],
 totals = sheetModifierTotals(modifiers), conditions: ReadonlyMap<string, boolean> = new Map()) {
 const amounts = new Map(modifiers.map(({ key, amount }) => [key, amount]));
 let operations = 0;
 function expression(node:SheetExpression):number{if(++operations>operationLimit)throw Error('Muitas operações.');let value:number;
 if(node.kind==='number')value=node.value;
 else if(node.kind==='condition'){
  const active=conditions.get(node.key);
  if(active===undefined)throw Error('Condição desconhecida: '+node.key);
  return Number(active);
 }
 else if(node.kind==='modifier'&&node.reference==='modifier'){
  const amount=amounts.get(node.key);
  if(amount===undefined)throw Error('Modificador desconhecido: '+node.key);
  value=amount;
 }
 else if(node.kind==='field'||node.kind==='modifier'){
  const field=byKey.get(node.key);
  if(!field||field.type!=='number')throw Error('Referência numérica desconhecida: '+node.key);
  const answer=readValue(field.key);
  if(typeof answer!=='number')throw Error('Preencha o número: '+node.key);
  value=node.kind==='modifier' ? effectiveValue(answer, totals.get(node.key) ?? 0) : answer;
 }
 else if(node.kind==='resource')value=readResource(node.key,node.reference);
 else if(node.kind==='progression')value=node.reference==='progression_level' ? progression.level : progression.total_xp;
 else if(node.kind==='selection'){
  validateSelectionReference(byKey.get(node.key),node);
  const answer=readValue(node.key);
  return Number(Array.isArray(answer)?answer.includes(node.option):answer===node.option);
 }
 else if(node.kind==='binary'){
  const left=expression(node.left);
  if(node.operator==='&&'&&left===0)return 0;
  if(node.operator==='||'&&left!==0)return 1;
  const right=expression(node.right);
  switch(node.operator){
   case '+':value=left+right;break;
   case '-':value=left-right;break;
   case '*':value=left*right;break;
   case '/':if(right===0)throw Error('Divisão por zero.');value=left/right;break;
   case '<':return Number(left<right);
   case '<=':return Number(left<=right);
   case '>':return Number(left>right);
   case '>=':return Number(left>=right);
   case '==':return Number(left===right);
   case '!=':return Number(left!==right);
   case '&&':
   case '||':return Number(right!==0);
  }
 } else {
  if(node.name==='if')return expression(node.args[expression(node.args[0]!)!==0?1:2]!);
  const args=node.args.map(expression);
  switch(node.name){
   case 'min':value=Math.min(...args);break;
   case 'max':value=Math.max(...args);break;
   case 'floor':value=Math.floor(args[0]!);break;
   case 'ceil':value=Math.ceil(args[0]!);break;
   case 'not':return Number(args[0]===0);
  }
 }
 if(!Number.isFinite(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER)throw Error('Resultado fora dos limites.');return value;}
 return expression;
}

export function evaluateResolvedSheetExpression(
 formula: SheetExpression, fields: readonly SheetValueField[], values: Readonly<Record<string, unknown>>,
): number {
 validateSheetExpression(formula);
 const expression = createSheetExpressionEvaluator(new Map(fields.map((field) => [field.key, field])),
  (key) => Object.hasOwn(values, key) ? values[key] : undefined,
  (key) => { throw Error('Recurso indisponível: ' + key); });
 return expression(formula);
}

export function evaluateSheetFields(fields:readonly SheetValueField[],answers:Record<string,unknown>,onError?:(key:string,error:unknown)=>void,
 prepareAnswers?:(values:Record<string,unknown>)=>Record<string,unknown>,
 resources: readonly SheetValueResource[] = [], modifiers: readonly SheetModifierDefinition[] = [],
 effects: readonly SheetEffectDefinition[] = []):Record<string,unknown>{
 return evaluateSheetState(fields, answers, onError, prepareAnswers, resources, undefined, modifiers, { definitions: effects }).values;
}

export function evaluateSheetState(fields:readonly SheetValueField[],answers:Record<string,unknown>,onError?:(key:string,error:unknown)=>void,
 prepareAnswers?:(values:Record<string,unknown>)=>Record<string,unknown>,
 resources: readonly SheetValueResource[] = [], progression: SheetProgressionValues = startingProgression,
 modifiers: readonly SheetModifierDefinition[] = [], effects: SheetEffectState = { definitions: [] }){
 const supplied={...answers};
 for(const field of fields){
  if(field.formula)delete supplied[field.key];
  else if(!Object.hasOwn(supplied,field.key)&&field.default_value!==undefined)supplied[field.key]=field.default_value;
 }
 const result=prepareAnswers?prepareAnswers(supplied):supplied;
 const byKey=new Map(fields.map(f=>[f.key,f])),visiting=new Set<string>(),done=new Set<string>();
 const resourcesByKey = new Map(resources.map((resource) => [resource.key, resource]));
 const capacities = new Map<string, number>();
 const conditions = new Map(effects.definitions.map(({ key }) => [key, effects.activeKeys?.has(key) ?? false]));
 const temporaryModifiers = effects.definitions.flatMap(({ key, modifier }) => conditions.get(key) && modifier ? [modifier] : []);
 const resolvedModifiers = resolveSheetModifiers(modifiers, fields, result, onError);
 const totals = sheetModifierTotals([...resolvedModifiers, ...temporaryModifiers]);
 const expression = createSheetExpressionEvaluator(byKey, (key) => resolve(byKey.get(key)!), (key, reference) => {
  const resource = resourcesByKey.get(key);
  if (!resource) throw Error('Recurso desconhecido: ' + key);
  const maximum = capacity(resource);
  return reference === 'resource_max' ? maximum : Math.min(resource.initial, maximum);
 }, 12800 + resources.length * 256, progression, resolvedModifiers, totals, conditions);
 function capacity(resource: SheetValueResource): number {
  const known = capacities.get(resource.key);
  if (known !== undefined) return known;
  const key = 'resource:' + resource.key;
  if (visiting.has(key)) throw Error('Referência circular: ' + key);
  visiting.add(key);
  let maximum = resource.maximum;
  if (resource.maximum_formula) {
   validateSheetExpression(resource.maximum_formula);
   maximum = Math.max(resource.minimum, Math.min(maximum, Math.floor(expression(resource.maximum_formula))));
  }
  visiting.delete(key);
  capacities.set(resource.key, maximum);
  return maximum;
 }
 function resolve(field:SheetValueField):unknown{if(done.has(field.key))return result[field.key];if(visiting.has(field.key))throw Error('Referência circular: '+field.key);visiting.add(field.key);
 if(field.formula){validateSheetExpression(field.formula);if(field.type!=='number')throw Error('Fórmula exige campo numérico.');result[field.key]=expression(field.formula);}
 visiting.delete(field.key);done.add(field.key);return result[field.key];}
 fields.forEach(field=>{try{resolve(field);}catch(error){if(!onError)throw error;visiting.clear();onError(field.key,error);}});
 for (const resource of resources) {
  try { capacity(resource); }
  catch (error) { if (!onError) throw error; visiting.clear(); onError('resource:' + resource.key, error); }
 }
 for (const [key, amount] of totals) {
  const value = Object.hasOwn(result, key) ? result[key] : undefined;
  if (typeof value !== 'number') continue;
  try { effectiveValue(value, amount); }
  catch (error) { if (!onError) throw error; onError(key, error); }
 }
 return { values: result, resources: new Map(resources.flatMap((resource) => {
  const maximum = capacities.get(resource.key);
  return maximum === undefined ? [] : [[resource.key, { maximum, current: Math.min(resource.initial, maximum) }] as const];
 })) };
}
