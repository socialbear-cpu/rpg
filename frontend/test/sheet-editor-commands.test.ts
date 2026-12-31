import{it,expect}from'vitest';import{copySheetComponent,copySheetStep}from'../src/features/system-creation/sheet-editor-commands';import{characterSheetDefinitionSchema,characterSheetDefinitionWriteSchema}from'@rpg/contracts/game-systems';
const definition:any={version:1,steps:[{key:'main',label:'Main',position:0,components:[{key:'visual',label:'Visual',type:'visual_composition',required:false,position:0,width:'full',show_on_card:false,composition_key:'composition_1'},{key:'choice',label:'Choice',type:'single_select',presentation:'canvas',required:false,position:1,width:'full',show_on_card:false,composition_key:'composition_1',options:[{label:'One',value:'one',x:5,y:5,width:20,height:20,rotation:0}]}],elements:[{key:'title',type:'text',text:'Title',x:0,y:0,width:20,height:20,rotation:0,composition_key:'composition_1'}]}]};
it('duplicates a complete composition with fresh linked keys',()=>{const copy=copySheetComponent(definition,'visual');const parsed=characterSheetDefinitionSchema.safeParse(copy);expect(parsed.success,JSON.stringify(parsed.error?.issues)).toBe(true);const step=copy.steps[0]!;expect(step.components).toHaveLength(4);expect(step.elements).toHaveLength(2);expect((step.components[2] as any).composition_key).not.toBe('composition_1');expect((step.components[3] as any).composition_key).toBe((step.components[2] as any).composition_key);expect(step.elements![1]!.composition_key).toBe((step.components[2] as any).composition_key);expect(definition.steps[0].components).toHaveLength(2);});
it('duplicates only explicitly linked content when multiple compositions exist',()=>{const source:any={version:1,steps:[{key:'main',label:'Main',position:0,components:[{key:'art_a',label:'A',type:'visual_composition',composition_key:'art_a',required:false,position:0,width:'full',show_on_card:false},{key:'choice_a',label:'Choice A',type:'single_select',presentation:'canvas',composition_key:'art_a',required:false,position:1,width:'full',show_on_card:false,options:[{label:'A',x:5,y:5,width:20,height:20,rotation:0}]},{key:'art_b',label:'B',type:'visual_composition',composition_key:'art_b',required:false,position:2,width:'full',show_on_card:false},{key:'orphan_choice',label:'Orphan',type:'single_select',presentation:'canvas',required:false,position:3,width:'full',show_on_card:false,options:[{label:'O',x:5,y:5,width:20,height:20,rotation:0}]}],elements:[{key:'linked',type:'text',text:'Linked',x:0,y:0,width:20,height:20,rotation:0,composition_key:'art_a'},{key:'orphan',type:'text',text:'Orphan',x:0,y:0,width:20,height:20,rotation:0}]}]};const copy=copySheetComponent(source,'art_a');const step=copy.steps[0]!;expect(step.components.filter((component:any)=>component.label==='Orphan')).toHaveLength(1);expect(step.elements).toHaveLength(3);const duplicated=step.components.find(component=>component.type==='visual_composition'&&component.label==='A (cópia)');expect(duplicated).toBeDefined();const linkedChoice=step.components.find(component=>component.type==='single_select'&&component.label==='Choice A'&&component.composition_key!=='art_a');expect(linkedChoice?.type==='single_select'?linkedChoice.composition_key:undefined).toBe(duplicated?.type==='visual_composition'?duplicated.composition_key:undefined);expect(step.elements![2]!.composition_key).toBe(duplicated?.type==='visual_composition'?duplicated.composition_key:undefined);});
it('reuses an entire system section without sharing keys',()=>{const copy=copySheetStep(definition,'main');expect(characterSheetDefinitionSchema.safeParse(copy).success).toBe(true);expect(copy.steps).toHaveLength(2);expect(copy.steps[1]!.key).not.toBe('main');expect(copy.steps[1]!.components[0]!.key).not.toBe('visual');});
it('keeps a duplicated canvas choice on the original composition', () => {
  const copy = copySheetComponent(definition, 'choice');
  expect(characterSheetDefinitionWriteSchema.safeParse(copy).success).toBe(true);
  expect(copy.steps[0]!.components.at(-1)).toMatchObject({composition_key: 'composition_1'});
});

it('preserves implicit links on both compositions when the choice comes first', () => {
  const source = structuredClone(definition);
  const step = source.steps[0];
  step.components.reverse().forEach((field: any, position: number) => { field.position = position; });
  delete step.components[0].composition_key;
  delete step.elements[0].composition_key;
  expect(characterSheetDefinitionWriteSchema.safeParse(source).success).toBe(true);
  const copy = copySheetComponent(source, 'visual');
  expect(characterSheetDefinitionWriteSchema.safeParse(copy).success).toBe(true);
  const copied = copy.steps[0]!.components.slice(2);
  expect(copied.find(field => field.type === 'visual_composition')?.label).toBe('Visual (cópia)');
  expect(copied.find(field => field.type === 'single_select')?.label).toBe('Choice');
  expect(step.components[0].composition_key).toBeUndefined();
});
