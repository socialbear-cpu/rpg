import type {CharacterSheetDefinition,CharacterSheetComponent,CharacterSheetStep} from '../../api';
const fresh=(prefix:string)=>prefix+'_'+crypto.randomUUID().replaceAll('-','');
function cloneContents(components:CharacterSheetComponent[],elements:CharacterSheetStep['elements']){
 const keys=new Map<string,string>(),compositions=new Map<string,string>(),options=new Map<string,Map<string,string>>();
 const visualCompositions=components.filter((field):field is Extract<CharacterSheetComponent,{type:'visual_composition'}>=>field.type==='visual_composition');
 for(const field of visualCompositions)compositions.set(field.composition_key,fresh('comp'));
 for(const field of components){keys.set(field.key,fresh('field'));if(field.type==='single_select'){options.set(field.key,new Map(field.options.map(o=>[o.value??o.label,field.control ? (o.value??o.label) : fresh('option')])));}}
 for(const element of elements??[]){keys.set(element.key,fresh('element'));const composition=element.composition_key??(visualCompositions.length===1?visualCompositions[0]!.composition_key:undefined);if(composition&&!compositions.has(composition))compositions.set(composition,fresh('comp'));}
 function rewrite(value:unknown):any{if(Array.isArray(value))return value.map(rewrite);if(!value||typeof value!=='object')return value;const original=value as Record<string,unknown>,out:Record<string,unknown>={};for(const[k,v]of Object.entries(original))out[k]=rewrite(v);
 if(typeof original.key==='string'&&keys.has(original.key))out.key=keys.get(original.key);
 if(typeof original.composition_key==='string'&&compositions.has(original.composition_key))out.composition_key=compositions.get(original.composition_key);
 if(typeof original.component_key==='string'&&keys.has(original.component_key)){out.component_key=keys.get(original.component_key);if(typeof original.value==='string')out.value=options.get(original.component_key)?.get(original.value)??original.value;}
 if(original.type==='single_select'&&typeof original.key==='string'){if(original.presentation==='canvas'&&!original.composition_key&&visualCompositions.length===1)out.composition_key=compositions.get(visualCompositions[0]!.composition_key);const map=options.get(original.key)!;out.options=(original.options as Array<Record<string,unknown>>).map(o=>({...rewrite(o),value:map.get(String(o.value??o.label))}));if(original.default_value!==undefined)out.default_value=Array.isArray(original.default_value)?original.default_value.map(v=>map.get(String(v))??v):map.get(String(original.default_value))??original.default_value;}
 return out;}
 return {components:components.map(c=>rewrite(c) as CharacterSheetComponent),elements:elements?.map(e=>{const composition=e.composition_key??(visualCompositions.length===1?visualCompositions[0]!.composition_key:undefined);const rewritten=rewrite(e) as typeof e;return composition&&compositions.has(composition)?{...rewritten,composition_key:compositions.get(composition)}:rewritten;})};
}
export function copySheetComponent(definition:CharacterSheetDefinition,key:string):CharacterSheetDefinition{
 const step=definition.steps.find(s=>s.components.some(c=>c.key===key)),field=step?.components.find(c=>c.key===key);if(!step||!field)return definition;
 const visualCompositions=step.components.filter((component):component is Extract<CharacterSheetComponent,{type:'visual_composition'}>=>component.type==='visual_composition');
 const hasOnlyLinkedComposition=field.type==='visual_composition'&&visualCompositions.length===1&&visualCompositions[0]!.composition_key===field.composition_key;
 const linked=field.type==='visual_composition'?step.components.filter(c=>c.key===key||c.type==='single_select'&&c.presentation==='canvas'&&(c.composition_key===field.composition_key||c.composition_key===undefined&&hasOnlyLinkedComposition)):[field];
 const elements=field.type==='visual_composition'?(step.elements??[]).filter(e=>e.composition_key===field.composition_key||e.composition_key===undefined&&hasOnlyLinkedComposition):[];
 if(definition.steps.reduce((n,s)=>n+s.components.length,0)+linked.length>50||definition.steps.reduce((n,s)=>n+(s.elements?.length??0),0)+elements.length>50)return definition;
 const copied = cloneContents(linked, elements);
 const duplicate = copied.components[linked.indexOf(field)]!;
 duplicate.label = field.label.slice(0, 72) + ' (cópia)';
 // Once a second composition exists, implicit links on the original are ambiguous.
 const originalKey = field.type === 'visual_composition' && hasOnlyLinkedComposition ? field.composition_key : undefined;
 const components = step.components.map(component =>
   originalKey && component.type === 'single_select' && component.presentation === 'canvas' && !component.composition_key
     ? {...component, composition_key: originalKey} : component);
 const originals = (step.elements ?? []).map(element =>
   originalKey && !element.composition_key ? {...element, composition_key: originalKey} : element);
 const additions = copied.components.map((component, index) => ({...component, position: components.length + index}));
 return {...definition, steps: definition.steps.map(item => item !== step ? item : {
   ...item, components: [...components, ...additions], elements: [...originals, ...(copied.elements ?? [])],
 })};
}
export function copySheetStep(definition:CharacterSheetDefinition,key:string):CharacterSheetDefinition{
 const step=definition.steps.find(s=>s.key===key);if(!step||definition.steps.length>=20||definition.steps.reduce((n,s)=>n+s.components.length,0)+step.components.length>50||definition.steps.reduce((n,s)=>n+(s.elements?.length??0),0)+(step.elements?.length??0)>50)return definition;
 const copied=cloneContents(step.components,step.elements);return {...definition,steps:[...definition.steps,{...step,key:fresh('step'),label:(step.label.slice(0,72)+' (cópia)').slice(0,80),position:definition.steps.length,components:copied.components,...(copied.elements?{elements:copied.elements}:{})}]};
}
