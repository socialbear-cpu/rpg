// @vitest-environment jsdom
import {act,createElement as h} from 'react';import {createRoot} from 'react-dom/client';import {it,expect,vi} from 'vitest';
import {ProfessionalSheetBuilder} from '../src/features/system-creation/professional-sheet-builder';
import type { CharacterSheetDefinition } from '../src/api';
import { SheetModifierEditor } from '../src/features/system-creation/sheet-modifier-editor';
import type { SheetModifierDefinition } from '@rpg/contracts/http/sheets';
import { formatSheetExpression } from '@rpg/contracts/sheet-expressions';

it('edits a modifier formula and flags incomplete expressions', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const validity = vi.fn();
  let modifiers: SheetModifierDefinition[] = [{ key: 'bonus', label: 'Treino', target_key: 'strength', amount: 1 }];
  function render() {
    root.render(h(SheetModifierEditor, {
      fields: ['strength', 'x', 'y'].map((key, position) => ({
        key, label: key, position, type: 'number' as const, width: 'full' as const, required: true, show_on_card: false,
      })),
      modifiers, onFormulaValidity: validity, onChange(next) { modifiers = next; render(); },
    }));
  }
  try {
    await act(async () => render());
    const input = host.querySelector<HTMLInputElement>('input[placeholder="x / y"]')!;
    const type = (text: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await type('strength+x/');
    expect(validity).toHaveBeenLastCalledWith('bonus', false);
    await type('strength+x/y');
    expect(validity).toHaveBeenLastCalledWith('bonus', true);
    expect(formatSheetExpression(modifiers[0]!.formula!)).toBe('(strength + (x / y))');
    expect(modifiers[0]!.amount).toBe(0);
    await type('');
    expect(modifiers[0]!.formula).toBeUndefined();
    expect(host.querySelector('input[step="1"]')).toBeTruthy();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
it('adds and duplicates fields with fresh keys, then restores selection through undo and redo',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);const host=document.createElement('div');document.body.append(host);const root=createRoot(host);let value:any={version:1,steps:[{key:'main',label:'Main',position:0,components:[]}]};
 function render(){root.render(h(ProfessionalSheetBuilder,{definition:value,onChange:(next:any)=>{value=next;render();}}));}
 async function click(label:string){await act(async()=>{const b=[...host.querySelectorAll('button')].find(b=>b.textContent===label);expect(b).toBeTruthy();b!.click();});}
 try{await act(async()=>render());await click('Atributo numérico');expect(value.steps[0].components).toHaveLength(1);const key=value.steps[0].components[0].key;await click('Duplicar campo');expect(value.steps[0].components).toHaveLength(2);expect(value.steps[0].components[1].key).not.toBe(key);await click('Desfazer');expect(value.steps[0].components).toHaveLength(1);await click('Refazer');expect(value.steps[0].components).toHaveLength(2);expect(host.textContent).toContain('Propriedades');}finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});

it('groups a visual resize gesture into one undo command',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);const host=document.createElement('div');document.body.append(host);const root=createRoot(host);let value:any={version:1,steps:[{key:'main',label:'Main',position:0,components:[],elements:[{key:'title',type:'text',text:'Title',x:5,y:5,width:20,height:20,rotation:0}]}]};function render(){root.render(h(ProfessionalSheetBuilder,{definition:value,onChange:(next:any)=>{value=next;render();}}));}
 try{await act(async()=>render());const canvas=host.querySelector('.sheet-visual-canvas') as HTMLElement;canvas.setPointerCapture=vi.fn();canvas.getBoundingClientRect=()=>({width:100,height:100,left:0,top:0,right:100,bottom:100,x:0,y:0,toJSON(){}});const handle=canvas.querySelector('[data-resize]')!;async function pointer(target:Element,name:string,x:number,y:number){await act(async()=>{const event=new Event(name,{bubbles:true});Object.assign(event,{clientX:x,clientY:y,pointerId:1});target.dispatchEvent(event);});}await pointer(handle,'pointerdown',20,20);await pointer(canvas,'pointermove',30,30);await pointer(canvas,'pointermove',40,40);await pointer(canvas,'pointerup',40,40);expect(value.steps[0].elements[0].width).toBe(40);await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='Desfazer')!.click());expect(value.steps[0].elements[0].width).toBe(20);expect([...host.querySelectorAll('button')].find(b=>b.textContent==='Desfazer')!.disabled).toBe(true);}finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});

it('reports invalid formula text instead of allowing the previous valid AST to publish',async()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);const host=document.createElement('div');document.body.append(host);const root=createRoot(host),valid=vi.fn();let value:any={version:1,steps:[{key:'main',label:'Main',position:0,components:[{key:'n',label:'N',type:'number',position:0,width:'full',required:false,show_on_card:false,formula:{kind:'number',value:1}}]}]};function render(){root.render(h(ProfessionalSheetBuilder,{definition:value,onValidityChange:valid,onChange:(next:any)=>{value=next;render();}}));}try{await act(async()=>render());await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='N')!.click());await act(async()=>{const input=[...host.querySelectorAll('input')].find(i=>i.maxLength===1000)!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'1+');input.dispatchEvent(new Event('input',{bubbles:true}));});expect(valid).toHaveBeenLastCalledWith(false);expect(host.querySelector('[role=alert]')).not.toBeNull();}finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}});

it('filters sheet fields by label and key and undoes a bulk width change',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 let value:any={version:1,steps:[{key:'main',label:'Main',position:0,components:[
  {key:'strength',label:'Força',type:'number',position:0,width:'full',required:false,show_on_card:false},
  {key:'history',label:'História',type:'long_text',position:1,width:'full',required:false,show_on_card:false},
 ]}]};
 function render(){root.render(h(ProfessionalSheetBuilder,{definition:value,onChange:(next:any)=>{value=next;render();}}));}
 try{
  await act(async()=>render());
  const search=host.querySelector<HTMLInputElement>('[aria-label="Pesquisar campos"]');
  expect(search).not.toBeNull();
  async function query(value: string) {
   await act(async()=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(search,value);
    search!.dispatchEvent(new Event('input',{bubbles:true}));
   });
  }
  async function click(label: string) {
   await act(async()=>[...host.querySelectorAll('button')].find(button=>button.textContent===label)!.click());
  }
  await query('strength');
  expect([...host.querySelectorAll('.sheet-field-handle')].map(field=>field.textContent)).toEqual(['Força']);
  await query('historia');
  expect([...host.querySelectorAll('.sheet-field-handle')].map(field=>field.textContent)).toEqual(['História']);
  const width = [...host.querySelectorAll('label')].find(label=>label.textContent?.startsWith('Largura dos campos encontrados'))!.querySelector('select')!;
  await act(async()=>{
   width.value='half';
   width.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await click('Aplicar largura aos resultados');
  expect(value.steps[0].components.map((field: { width: string })=>field.width)).toEqual(['full','half']);
  await click('Desfazer');
  expect(value.steps[0].components.map((field: { width: string })=>field.width)).toEqual(['full','full']);
 }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});

it('opens the reused step from the step controls and restores the original on undo', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  let value: any = {version: 1, steps: [{key: 'main', label: 'Origem', position: 0, components: []}]};
  function render() {
    root.render(h(ProfessionalSheetBuilder, {definition: value, onChange: next => { value = next; render(); }}));
  }
  try {
    await act(async () => render());
    const reuse = host.querySelector<HTMLSelectElement>('.sheet-step-controls select[aria-label="Reutilizar etapa do sistema"]');
    expect(reuse).toBeTruthy();
    await act(async () => {
      reuse!.value = 'main';
      reuse!.dispatchEvent(new Event('change', {bubbles: true}));
    });
    const active = () => host.querySelector('.sheet-step-controls [aria-pressed=true]')?.textContent;
    expect(active()).toBe('Origem (cópia)');
    await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === 'Desfazer')!.click());
    expect(active()).toBe('Origem');
    expect(value.steps).toHaveLength(1);
    await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === 'Refazer')!.click());
    expect(active()).toBe('Origem (cópia)');
    value = {...value, steps: Array.from({length: 20}, (_, position) => ({
      ...value.steps[0], position, key: 'step_' + position,
    }))};
    await act(async () => render());
    await act(async () => {
      reuse!.value = 'step_0';
      reuse!.dispatchEvent(new Event('change', {bubbles: true}));
    });
    expect(host.querySelector('[role=alert]')?.textContent).toContain('20 etapas');
    expect(value.steps).toHaveLength(20);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it('keeps a referenced attribute selected and blocks removal and type changes', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const onChange = vi.fn();
  const base = { type: 'number', required: false, width: 'full', show_on_card: false } as const;
  try {
    await act(async () => root.render(h(ProfessionalSheetBuilder, { onChange, definition: {
      version: 1, steps: [{ key: 'main', label: 'Etapa', position: 0, components: [
        { ...base, key: 'str', label: 'Força', position: 0 },
        { ...base, key: 'total', label: 'Carga', position: 1, formula: { kind: 'field', key: 'str' } },
      ] }],
    } })));
    const click = (name: string) => act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === name)!.click());
    await click('Força');
    await click('Remover campo');
    expect(onChange).not.toHaveBeenCalled();
    expect(host.querySelector('[role=alert]')?.textContent).toContain('Fórmula de Carga');
    const type = host.querySelector<HTMLSelectElement>('.sheet-field-type-control select')!;
    await act(async () => {
      type.value = 'short_text';
      type.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(type.value).toBe('number');
    expect(onChange).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it('keeps composition choices out of the standalone field list', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const definition: CharacterSheetDefinition = {
    version: 1,
    steps: [{ key: 'main', label: 'Main', position: 0, components: [
      { key: 'city_art', label: 'Arte urbana', type: 'visual_composition', composition_key: 'city_art', required: false, position: 0, width: 'full', show_on_card: false },
      { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'select', required: false, position: 1, width: 'full', show_on_card: false, options: [
        { label: 'Cidade', value: 'city', composition_key: 'city_art' },
      ] },
      { key: 'city_choice', label: 'Nova escolha', type: 'single_select', presentation: 'canvas', composition_key: 'city_art', required: false, position: 2, width: 'full', show_on_card: false, options: [
        { label: 'Opção 1', value: 'option_1', x: 5, y: 5, width: 28, height: 35, rotation: 0 },
      ] },
    ] }],
  };
  try {
    await act(async () => root.render(h(ProfessionalSheetBuilder, { definition, onChange: vi.fn() })));
    const handles = [...host.querySelectorAll<HTMLButtonElement>('.sheet-selectable-field .sheet-field-handle')];
    expect(handles.map(button => button.textContent?.trim())).toEqual(['Arte urbana', 'Origem']);
    expect(definition.steps[0]!.components).toHaveLength(3);

    await act(async () => handles[0]!.click());
    expect([...host.querySelectorAll('.sheet-canvas-choice-group-editor legend')]
      .some(legend => legend.textContent === 'Grupo de escolha')).toBe(true);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
