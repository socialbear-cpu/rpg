import ts from 'typescript';import{readFileSync,writeFileSync,readdirSync}from'node:fs';import{resolve}from'node:path';
const dir=resolve('packages/contracts/src/http');const files=readdirSync(dir).filter(f=>f.endsWith('.ts')).map(f=>resolve(dir,f));
const program=ts.createProgram(files,{strict:true,skipLibCheck:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.NodeNext,moduleResolution:ts.ModuleResolutionKind.NodeNext});const checker=program.getTypeChecker();
const errors=ts.getPreEmitDiagnostics(program);if(errors.length)throw new Error(ts.formatDiagnosticsWithColorAndContext(errors,{getCanonicalFileName:f=>f,getCurrentDirectory:()=>process.cwd(),getNewLine:()=> '\n'}));
function schema(type,depth=0){
 if(type.aliasSymbol?.name==='SheetExpression')return {$ref:'SheetExpression#'};
 if(depth>25)throw new Error('Recursive HTTP type requires an explicit contract');
 const f=type.flags;if(f&ts.TypeFlags.Any||f&ts.TypeFlags.Unknown)return{};if(f&ts.TypeFlags.Null)return{type:'null'};
 if(type.isUnion()){
  const members=type.types.filter(t=>!(t.flags&ts.TypeFlags.Undefined));const nullable=members.some(t=>t.flags&ts.TypeFlags.Null);const nonnull=members.filter(t=>!(t.flags&ts.TypeFlags.Null));
  let result;if(nonnull.length===1)result=schema(nonnull[0],depth+1);
  else if(nonnull.every(t=>t.isStringLiteral()))result={type:'string',enum:nonnull.map(t=>t.value)};
  else if(nonnull.every(t=>t.flags&ts.TypeFlags.BooleanLiteral))result={type:'boolean'};
  else result={anyOf:nonnull.map(t=>schema(t,depth+1))};
  return nullable?{...result,nullable:true}:result;
 }
 if(type.isStringLiteral())return{type:'string',enum:[type.value]};if(type.isNumberLiteral())return{type:'number',enum:[type.value]};
 if(f&ts.TypeFlags.StringLike)return{type:'string'};if(f&ts.TypeFlags.NumberLike)return{type:'number'};if(f&ts.TypeFlags.BooleanLike)return{type:'boolean'};
 if(type.isIntersection()){
  const primitive=type.types.find(t=>t.flags&(ts.TypeFlags.StringLike|ts.TypeFlags.NumberLike|ts.TypeFlags.BooleanLike));
  if(primitive)return schema(primitive,depth+1);
 }
 if(checker.isArrayType(type)||checker.isTupleType(type))return{type:'array',items:schema(checker.getTypeArguments(type)[0],depth+1)};
 if(f&ts.TypeFlags.Object||type.isIntersection()){
  const props={},required=[];for(const symbol of checker.getPropertiesOfType(type)){const decl=symbol.valueDeclaration??symbol.declarations?.[0];if(!decl)continue;props[symbol.name]=schema(checker.getTypeOfSymbolAtLocation(symbol,decl),depth+1);if(!(symbol.flags&ts.SymbolFlags.Optional))required.push(symbol.name)}
  const index=checker.getIndexTypeOfType(type,ts.IndexKind.String);return{type:'object',properties:props,...(required.length?{required}:{}),additionalProperties:index?schema(index,depth+1):false};
 }
 throw new Error(`Unsupported HTTP type: ${checker.typeToString(type)}`);
}
const definitions={};for(const file of files){const source=program.getSourceFile(file),module=checker.getSymbolAtLocation(source);for(const exported of checker.getExportsOfModule(module)){const actual=exported.flags&ts.SymbolFlags.Alias?checker.getAliasedSymbol(exported):exported;if(!(actual.flags&ts.SymbolFlags.Type))continue;const value=schema(checker.getDeclaredTypeOfSymbol(actual));const name=exported.name;if(definitions[name]&&JSON.stringify(definitions[name])!==JSON.stringify(value))throw new Error(`Conflicting HTTP type ${name}`);definitions[name]=value}}
const output='// Generated from packages/contracts/src/http. Run npm run contracts:generate.\nexport const httpSchemas = '+JSON.stringify(definitions,null,2)+' as const;\n';const file='packages/contracts/src/http-schemas.ts';if(process.argv.includes('--check')){if(readFileSync(file,'utf8')!==output)throw new Error('HTTP schemas are stale; run npm run contracts:generate')}else writeFileSync(file,output);console.log(`${Object.keys(definitions).length} HTTP types verified`);
