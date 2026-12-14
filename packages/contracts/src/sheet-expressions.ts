export const sheetBinaryOperators = ['+', '-', '*', '/', '<', '<=', '>', '>=', '==', '!=', '&&', '||'] as const;
export const sheetFunctions = ['min', 'max', 'floor', 'ceil', 'not', 'if'] as const;
type SheetBinaryOperator = typeof sheetBinaryOperators[number];
type SheetFunction = typeof sheetFunctions[number];

const operatorPrecedence: Record<SheetBinaryOperator, number> = {
 '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4,
 '+': 5, '-': 5, '*': 6, '/': 6,
};
const exactArity: Partial<Record<SheetFunction, number>> = { floor: 1, ceil: 1, not: 1, if: 3 };

export type SheetExpression =
 | { kind: 'number'; value: number }
 | { kind: 'field'; key: string }
 | { kind: 'binary'; operator: SheetBinaryOperator; left: SheetExpression; right: SheetExpression }
 | { kind: 'call'; name: SheetFunction; args: SheetExpression[] };

export function validateSheetExpression(value:unknown):asserts value is SheetExpression{
 let count=0;
 function visit(candidate:unknown,depth:number){
 if(++count>256||depth>16||!candidate||typeof candidate!=='object'||Array.isArray(candidate))throw Error('Expressão excede os limites.');
 const node = candidate as Record<string, unknown>;
 const keys=Object.keys(node).sort().join(',');
 if(node.kind==='number'&&keys==='kind,value'&&typeof node.value==='number'&&Number.isFinite(node.value)&&Math.abs(node.value)<=Number.MAX_SAFE_INTEGER)return;
 if(node.kind==='field'&&keys==='key,kind'&&typeof node.key==='string'&&/^[a-z][a-z0-9_]{0,39}$/.test(node.key))return;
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
 const tokens=source.match(/\d+(?:\.\d+)?|[a-z][a-z0-9_]*|<=|>=|==|!=|&&|\|\||\S/g)??[];let i=0,depth=0;
 function expression(min=0):SheetExpression{if(++depth>16)throw Error('Expressão profunda demais.');let node:SheetExpression;const token=tokens[i++];
 if(token==='-')node={kind:'binary',operator:'-',left:{kind:'number',value:0},right:expression(7)};
 else if(token==='!')node={kind:'call',name:'not',args:[expression(7)]};
 else if(token==='('){node=expression();if(tokens[i++]!==')')throw Error('Feche os parênteses.');}
 else if(token&&/^\d+(\.\d+)?$/.test(token))node={kind:'number',value:Number(token)};
 else if(token&&/^[a-z][a-z0-9_]{0,39}$/.test(token)){if(tokens[i]==='('){const name=sheetFunctions.find(candidate=>candidate===token);if(!name)throw Error('Função não permitida.');i++;const args:SheetExpression[]=[];if(tokens[i]!==')'){do{args.push(expression());if(tokens[i]!==',')break;i++;}while(true);}if(tokens[i++]!==')')throw Error('Feche os parênteses.');node={kind:'call',name,args};}else node={kind:'field',key:token};}
 else throw Error('Termo inválido.');
 while(i<tokens.length){
  const operator=sheetBinaryOperators.find(candidate=>candidate===tokens[i]);
  if(!operator||operatorPrecedence[operator]<min)break;
  i++;node={kind:'binary',operator,left:node,right:expression(operatorPrecedence[operator]+1)};
 }depth--;return node;}
 const result=expression();if(i!==tokens.length)throw Error('Expressão inválida.');validateSheetExpression(result);return result;
}
export function formatSheetExpression(node:SheetExpression):string{
 if(node.kind==='number')return String(node.value);if(node.kind==='field')return node.key;if(node.kind==='binary')return '('+formatSheetExpression(node.left)+' '+node.operator+' '+formatSheetExpression(node.right)+')';return node.name+'('+node.args.map(formatSheetExpression).join(', ')+')';
}
export interface SheetValueField {key:string;type:string;default_value?:unknown;formula?:SheetExpression|undefined}

export function validateSheetFieldFormulas(fields: readonly SheetValueField[]): void {
 const byKey = new Map(fields.map((field) => [field.key, field]));
 const visiting = new Set<string>();
 const hasInitialValue = new Map<string, boolean>();

 function canEvaluate(node: SheetExpression): boolean {
  if (node.kind === 'number') return true;
  if (node.kind === 'binary') {
   const left = canEvaluate(node.left);
   const right = canEvaluate(node.right);
   return left && right;
  }
  if (node.kind === 'call') return node.args.map(canEvaluate).every(Boolean);
  const field = byKey.get(node.key);
  if (!field || field.type !== 'number') throw Error('Referência numérica desconhecida: ' + node.key);
  return resolve(field);
 }

 function resolve(field: SheetValueField): boolean {
  const known = hasInitialValue.get(field.key);
  if (known !== undefined) return known;
  if (visiting.has(field.key)) throw Error('Referência circular: ' + field.key);
  visiting.add(field.key);
  let initial = field.default_value !== undefined;
  if (field.formula) {
   validateSheetExpression(field.formula);
   if (field.type !== 'number') throw Error('Fórmula exige campo numérico.');
   initial = canEvaluate(field.formula);
  }
  visiting.delete(field.key);
  hasInitialValue.set(field.key, initial);
  return initial;
 }

 // Validate all references and cycles, then evaluate only constants and actual defaults.
 evaluateSheetFields(fields.filter(resolve), {});
}

export function evaluateSheetFields(fields:readonly SheetValueField[],answers:Record<string,unknown>,onError?:(key:string,error:unknown)=>void):Record<string,unknown>{
 const result={...answers},byKey=new Map(fields.map(f=>[f.key,f])),visiting=new Set<string>(),done=new Set<string>();let operations=0;
 function expression(node:SheetExpression):number{if(++operations>12800)throw Error('Muitas operações.');let value:number;
 if(node.kind==='number')value=node.value;
 else if(node.kind==='field'){const field=byKey.get(node.key);if(!field||field.type!=='number')throw Error('Referência numérica desconhecida: '+node.key);const answer=resolve(field);if(typeof answer!=='number')throw Error('Preencha o número: '+node.key);value=answer;}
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
 function resolve(field:SheetValueField):unknown{if(done.has(field.key))return result[field.key];if(visiting.has(field.key))throw Error('Referência circular: '+field.key);visiting.add(field.key);
 if(field.formula){validateSheetExpression(field.formula);if(field.type!=='number')throw Error('Fórmula exige campo numérico.');result[field.key]=expression(field.formula);}
 else if(!Object.hasOwn(result,field.key)&&field.default_value!==undefined)result[field.key]=field.default_value;
 visiting.delete(field.key);done.add(field.key);return result[field.key];}
 fields.forEach(field=>{if(field.formula)delete result[field.key];});
 fields.forEach(field=>{try{resolve(field);}catch(error){if(!onError)throw error;visiting.clear();onError(field.key,error);}});return result;
}
