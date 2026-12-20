'use client';
import {copySheetComponent,copySheetStep} from './sheet-editor-commands';
import {useRef,useState,type KeyboardEvent} from 'react';
import type {CharacterSheetDefinition,CharacterSheetComponent} from '../../api';
import {addSheetComponent,addSheetChoiceComponent,moveSheetComponent,moveSheetComponentToStep,clearInvalidCharacterSheetConditions,removeSheetComponent} from './sheet-model';
import {CharacterSheetBuilder} from './character-sheet-builder';
import {CharacterSheetStepRenderer} from '../character-sheet/character-sheet-step-renderer';
import {CharacterForm} from '../characters/character-form';
import {Modal} from '../shell/modal';
import {formatSheetExpression} from '@rpg/contracts/sheet-expressions';
import { SheetResourceEditor } from './sheet-resource-editor';
import { SheetModifierEditor } from './sheet-modifier-editor';
import { SheetEffectEditor } from './sheet-effect-editor';
import { SheetFieldAccessEditor } from './sheet-field-access-editor';
import { SheetViewEditor } from './sheet-view-editor';
import { SheetActionEditor } from './sheet-action-editor';
import { SheetAbilityEditor } from './sheet-ability-editor';
import { SheetEquipmentSlotEditor } from './sheet-equipment-slot-editor';
import { SheetCreationEditor, SheetMilestoneEditor } from './sheet-creation-editor';
import type { SheetResourceDefinition } from '@rpg/contracts/http/sheets';
import { SheetFormulaInput } from './sheet-formula-input';
import { CreationRollEditor } from './creation-roll-editor';
import type { CreationRoll } from '@rpg/contracts/http/creation';
import { SheetControlPalette, SheetReferenceProperty } from './sheet-control-palette';
import { addSheetControl, sheetFieldDependents, sheetFieldMatches } from './sheet-field-tools';
import type { SheetFieldControl } from '@rpg/contracts/http/sheets';
import './professional-sheet-builder.css';
type Snapshot={definition:CharacterSheetDefinition;selection:string|null};
const freshKey=()=>`field_${crypto.randomUUID().replaceAll('-','')}`;
export function ProfessionalSheetBuilder({definition,onChange,onValidityChange,systemId}:{definition:CharacterSheetDefinition;onChange:(value:CharacterSheetDefinition)=>void;onValidityChange?:(valid:boolean)=>void;systemId?:string}){
 const [formulaReset,setFormulaReset]=useState(0);
 const [fieldSearch, setFieldSearch] = useState('');
 const [bulkWidth, setBulkWidth] = useState<CharacterSheetComponent['width']>('full');
 const [selectedStep,setSelectedStep]=useState(definition.steps[0]!.key);
 const [selection,setSelection]=useState<string|null>(null),[undo,setUndo]=useState<Snapshot[]>([]),[redo,setRedo]=useState<Snapshot[]>([]),[full,setFull]=useState(false),[panel,setPanel]=useState('canvas'),[preview,setPreview]=useState(false),[testResult,setTestResult]=useState('');
 const invalidFormulas=useRef(new Set<string>());
 function formulaValidity(key:string,valid:boolean){if(valid)invalidFormulas.current.delete(key);else invalidFormulas.current.add(key);onValidityChange?.(invalidFormulas.current.size===0);}
 const group=useRef<Snapshot|null>(null),latest=useRef<Snapshot>({definition,selection});latest.current={definition,selection};
 const fields=definition.steps.flatMap(step=>step.components),selected=fields.find(field=>field.key===selection),step=definition.steps.find(s=>s.components.some(c=>c.key===selection))??definition.steps.find(s=>s.key===selectedStep)??definition.steps[0]!;
 const searchActive = fieldSearch.trim().length > 0;
 const matches = fields.filter((field) => sheetFieldMatches(field, fieldSearch));
 const dependents = selected ? sheetFieldDependents(definition, selected.key) : [];
 function changeMatchedWidths() {
  if (!searchActive || matches.length === 0) return;
  const keys = new Set(matches.map(({ key }) => key));
  change({ ...definition, steps: definition.steps.map((item) => ({ ...item,
   components: item.components.map((field) => keys.has(field.key) ? { ...field, width: bulkWidth } : field),
  })) });
 }
 function addControl(control: SheetFieldControl) {
  if (fields.length >= 50) return;
  const next = addSheetControl(definition, step.key, control);
  setFieldSearch('');
  change(next.definition, next.key);
  setPanel('properties');
 }
 function change(next:CharacterSheetDefinition,key:string|null=selection){for(const invalid of invalidFormulas.current)if(!next.steps.some(s=>s.components.some(c=>c.key===invalid)) && !next.resources?.some(r=>'resource:'+r.key===invalid))invalidFormulas.current.delete(invalid);onValidityChange?.(invalidFormulas.current.size===0);if(JSON.stringify(next)===JSON.stringify(definition)&&key===selection)return;if(!group.current)setUndo(old=>[...old.slice(-99),{definition,selection}]);setRedo([]);setSelection(key);onChange(next);}
 function travel(back:boolean){invalidFormulas.current.clear();onValidityChange?.(true);setFormulaReset(n=>n+1);const from=back?undo:redo,target=from.at(-1);if(!target)return;const current={definition,selection};if(back){setUndo(from.slice(0,-1));setRedo(old=>[...old,current]);}else{setRedo(from.slice(0,-1));setUndo(old=>[...old,current]);}setSelection(target.selection);onChange(target.definition);}
 function patch(patch:Partial<CharacterSheetComponent>){if(!selected)return;change({...definition,steps:definition.steps.map(s=>({...s,components:s.components.map(c=>c.key===selected.key?{...c,...patch} as CharacterSheetComponent:c)}))});}
 function setCreationRoll(key: string, rule: CreationRoll | undefined) {
   const creation = definition.creation;
   const rolls = (creation?.rolls ?? []).filter(({ field_key }) => field_key !== key);
   if (rule) rolls.push(rule);
   const { rolls: _previous, ...otherRules } = creation ?? {};
   const nextCreation = rolls.length ? { ...otherRules, rolls } : Object.keys(otherRules).length ? otherRules : undefined;
   change({ ...definition, creation: nextCreation, steps: definition.steps.map((section) => ({ ...section,
     components: section.components.map((field) => rule && field.key === key ? { ...field, default_value: undefined } : field),
   })) });
 }
 function add(type:'short_text'|'long_text'|'number'|'single_select'){if(fields.length>=50)return;let next=type==='single_select'?addSheetChoiceComponent(definition,step.key):addSheetComponent(definition,step.key);const key=next.steps.find(s=>s.key===step.key)!.components.at(-1)!.key;if(type!=='single_select')next={...next,steps:next.steps.map(s=>({...s,components:s.components.map(c=>c.key===key?{...c,type,label:type==='number'?'Novo número':type==='long_text'?'Novo texto longo':'Novo texto'} as CharacterSheetComponent:c)}))};change(next,key);setPanel('properties');}
 function reorder(key:string,target:string,position:number){const source=definition.steps.find(s=>s.components.some(f=>f.key===key));if(!source)return definition;if(source.key!==target)return moveSheetComponentToStep(definition,source.key,target,key,position);const ordered=[...source.components].sort((a,b)=>a.position-b.position),index=ordered.findIndex(f=>f.key===key),[field]=ordered.splice(index,1);ordered.splice(position,0,field!);return clearInvalidCharacterSheetConditions({...definition,steps:definition.steps.map(s=>s.key===target?{...s,components:ordered.map((f,i)=>({...f,position:i}))}:s)}).definition;}
 function duplicate(){if(!selected)return;const next=copySheetComponent(definition,selected.key);const key=next.steps.find(s=>s.key===step.key)?.components[step.components.length]?.key??selection;change(next,key);}
 function keys(event:KeyboardEvent){if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA','SELECT'].includes((event.target as HTMLElement).tagName)){event.preventDefault();travel(!event.shiftKey);}if(event.key==='Escape')setFull(false);}
 function endGroup(){const before=group.current;group.current=null;if(before&&JSON.stringify(before.definition)!==JSON.stringify(latest.current.definition))setUndo(old=>[...old.slice(-99),before]);}
 return <section className={`professional-sheet ${full?'professional-sheet-full':''}`} onKeyDown={keys} aria-label="Editor profissional de ficha">
 <SheetResourceEditor key={formulaReset} resources={definition.resources ?? []}
  onChange={(resources) => change({...definition, resources})}
  onFormulaValidity={(key, valid) => formulaValidity('resource:'+key, valid)} />
 <SheetModifierEditor fields={fields} modifiers={definition.modifiers ?? []}
  onChange={(modifiers) => change({...definition, modifiers})} />
 <SheetEffectEditor fields={fields} resources={definition.resources ?? []} actions={definition.actions ?? []} effects={definition.effects ?? []}
  events={definition.rule_events ?? []} slots={definition.equipment_slots ?? []}
  onEventsChange={(rule_events) => change({...definition, rule_events})}
  onChange={(effects) => change({...definition, effects})} />
 <SheetActionEditor fields={fields} resources={definition.resources ?? []} actions={definition.actions ?? []} effects={definition.effects ?? []}
  onChange={(actions) => change({...definition, actions})} />
 <SheetAbilityEditor abilities={definition.abilities ?? []} actions={definition.actions ?? []} fields={fields}
  onChange={(abilities) => change({ ...definition, abilities })} />
 {systemId && <SheetEquipmentSlotEditor systemId={systemId} definition={definition}
  onChange={(equipment_slots) => change({ ...definition, equipment_slots })}
  onSetsChange={(equipment_sets) => change({ ...definition, equipment_sets })} />}
 {systemId && <SheetCreationEditor key={JSON.stringify(definition.creation)} systemId={systemId} definition={definition}
  onChange={(creation) => change({ ...latest.current.definition, creation })} />}
 {systemId && <SheetMilestoneEditor key={'milestones:'+JSON.stringify(definition.milestones)} systemId={systemId} definition={definition}
  onChange={(milestones) => change({ ...latest.current.definition, milestones })} />}
 {selected && <SheetFieldAccessEditor key={selected.key} field={selected} onChange={patch} />}
 {selected && <SheetViewEditor key={'views:' + selected.key} field={selected} onChange={(views) => patch({ views })} />}
 <header className="sheet-command-bar"><button type="button" disabled={!undo.length} onClick={()=>travel(true)}>Desfazer</button><button type="button" disabled={!redo.length} onClick={()=>travel(false)}>Refazer</button><button type="button" onClick={()=>setFull(!full)}>{full?'Sair da tela cheia':'Tela cheia'}</button><button type="button" onClick={()=>{setTestResult('');setPreview(true);}}>Prévia e teste</button><label>Modo de preenchimento<select value={definition.layout_mode??'single_page'} onChange={e=>change({...definition,layout_mode:e.target.value as 'single_page'|'step_by_step'})}><option value="single_page">Página única</option><option value="step_by_step">Por etapas</option></select></label></header>
 <nav className="sheet-mobile-panels" aria-label="Painéis do editor">{[['palette','Paleta'],['canvas','Ficha'],['properties','Propriedades']].map(([key,label])=><button type="button" key={key} aria-pressed={panel===key} onClick={()=>setPanel(key!)}>{label}</button>)}</nav>
 <div className="professional-sheet-panels" data-panel={panel}>
 <aside className="sheet-palette"><h4>Paleta</h4><p>Adicionar à etapa {step.label}</p>{([['short_text','Texto curto'],['long_text','Texto longo'],['number','Número'],['single_select','Lista de opções']] as const).map(([type,label])=><button type="button" key={type} disabled={fields.length>=50} onClick={()=>add(type)}>{label}</button>)}<SheetControlPalette definition={definition} disabled={fields.length >= 50} onAdd={addControl}/><label>Modelo local<select defaultValue="" onChange={e=>{if(!e.target.value)return;let next=definition;if(e.target.value==='attributes'){for(const label of ['Força','Agilidade','Vigor']){next=addSheetComponent(next,step.key);const s=next.steps.find(s=>s.key===step.key)!;s.components[s.components.length-1]={...s.components.at(-1)!,type:'number',label,default_value:1} as CharacterSheetComponent;}}else next=addSheetChoiceComponent(next,step.key);change(next);e.target.value='';}}><option value="">Adicionar modelo…</option><option value="attributes">Atributos básicos</option><option value="choice">Escolha com opções</option></select></label><p>Modelos acrescentam campos com chaves novas ao rascunho.</p><label>Reutilizar etapa do sistema<select aria-label="Reutilizar etapa do sistema" value="" onChange={e=>{if(e.target.value)change(copySheetStep(definition,e.target.value));}}><option value="">Copiar uma etapa…</option>{definition.steps.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select></label><h4>Etapas</h4>{definition.steps.map(s=><button key={s.key} type="button" onClick={()=>{setSelectedStep(s.key);setSelection(s.components[0]?.key??null);setPanel('canvas');}}>{s.label}</button>)}<button type="button" disabled={definition.steps.length>=20} onClick={()=>change({...definition,steps:[...definition.steps,{key:freshKey(),label:'Nova etapa',position:definition.steps.length,components:[]}]})}>Adicionar etapa</button></aside>
 <section className="sheet-design-canvas" aria-label="Canvas da ficha"><h4>Ficha</h4><p>Selecione um campo para editar. Arraste pelo nome para ordenar; as setas também permitem mover.</p><label>Pesquisar campos<input type="search" aria-label="Pesquisar campos" value={fieldSearch} onChange={(event) => setFieldSearch(event.target.value)} /></label>
 {searchActive && <div>
  <p role="status">{matches.length} {matches.length === 1 ? 'campo encontrado' : 'campos encontrados'}</p>
  <label>Largura dos campos encontrados<select value={bulkWidth} onChange={(event) => setBulkWidth(event.target.value as CharacterSheetComponent['width'])}>
   <option value="full">Linha inteira</option><option value="half">Metade</option><option value="third">Um terço</option>
  </select></label>
  <button type="button" disabled={!matches.length} onClick={changeMatchedWidths}>Aplicar largura aos resultados</button>
 </div>}{definition.steps.map(s=><section key={s.key}><label>Nome da etapa<input maxLength={80} value={s.label} onChange={e=>change({...definition,steps:definition.steps.map(other=>other.key===s.key?{...other,label:e.target.value}:other)})}/></label>{s.components.filter((field) => sheetFieldMatches(field, fieldSearch)).sort((a,b)=>a.position-b.position).map(c=><div className={`sheet-selectable-field ${selection===c.key?'selected':''}`} key={c.key}>
 <button type="button" className="sheet-field-handle" draggable onDragStart={e=>{e.dataTransfer.setData('text/plain',c.key);e.dataTransfer.effectAllowed='move';}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const key=e.dataTransfer.getData('text/plain');if(fields.some(f=>f.key===key))change(reorder(key,s.key,c.position),key);}} onClick={()=>{setSelection(c.key);setPanel('properties');}} aria-pressed={selection===c.key}>{c.label}</button><div className="sheet-field-render"><CharacterSheetStepRenderer step={{...s,components:[c]}} values={{}} onValueChange={()=>{}} mode="preview"/></div></div>)}</section>)}{!fields.length&&<p>Adicione o primeiro campo pela paleta.</p>}
 <details><summary>Composições visuais, imagens, opções e condições</summary><div onPointerDownCapture={()=>{group.current={definition,selection};}} onPointerUpCapture={endGroup} onPointerCancelCapture={endGroup}><CharacterSheetBuilder definition={definition} onChange={next=>change(next)}/></div></details></section>
 <aside className="sheet-properties"><h4>Propriedades</h4>{selected?<><p>Chave estável: <code>{selected.key}</code></p><label>Nome do campo selecionado<input maxLength={80} value={selected.label} onChange={e=>patch({label:e.target.value})}/></label><label>Largura<select value={selected.width} onChange={e=>patch({width:e.target.value as 'full'})}><option value="full">Linha inteira</option><option value="half">Metade</option><option value="third">Um terço</option></select></label><label><input type="checkbox" checked={selected.required} onChange={e=>patch({required:e.target.checked})}/>Obrigatório</label><label><input type="checkbox" checked={selected.show_on_card} onChange={e=>patch({show_on_card:e.target.checked})}/>Exibir na galeria</label>{selected.type!=='visual_composition'&&<DefaultProperty key={'default:'+selected.key} field={selected} onChange={patch}/>} <SheetReferenceProperty definition={definition} field={selected} onChange={patch}/>
 {selected.type === 'number' && selected.formula && <p>Valor calculado pela fórmula.</p>}
 {selected.type === 'number' && (!selected.formula || definition.creation?.rolls?.some(({ field_key }) => field_key === selected.key)) && <CreationRollEditor
   fieldKey={selected.key} fields={fields} rule={definition.creation?.rolls?.find(({ field_key }) => field_key === selected.key)}
   onChange={(rule) => setCreationRoll(selected.key, rule)} />}
 {dependents.length > 0 && <div><h5>Usos deste campo</h5><ul>
  {dependents.map((item, index) => <li key={index}>{item}</li>)}
 </ul></div>}<button type="button" onClick={duplicate}>Duplicar campo</button><button type="button" disabled={selected.position===0} onClick={()=>change(moveSheetComponent(definition,step.key,selected.key,'up'))}>Mover para cima</button><button type="button" disabled={selected.position>=step.components.length-1} onClick={()=>change(moveSheetComponent(definition,step.key,selected.key,'down'))}>Mover para baixo</button><button type="button" onClick={()=>change(removeSheetComponent(definition,step.key,selected.key),null)}>Remover campo</button></>:<p>Selecione um campo na ficha.</p>}{fields.filter((f):f is Extract<CharacterSheetComponent,{type:'number'}>=>f.type==='number').map(field=><div key={field.key} hidden={selection!==field.key}><SheetFormulaInput key={'formula:'+field.key+':'+formulaReset} value={field.formula} label="Fórmula" placeholder="floor(forca / 2)"
    onChange={formula=>change({...definition,steps:definition.steps.map(s=>({...s,components:s.components.map(c=>c.key===field.key&&c.type==='number'?{...c,formula}:c)}))})}
    numericFields={fields.filter((candidate) => candidate.type === 'number' && candidate.key !== field.key)}
    onValidityChange={valid=>formulaValidity(field.key,valid)}>
    <small>Use chaves numéricas, + − * /, comparações e if(condição, valor, alternativa). Comparações retornam 1 ou 0. Combine condições com &amp;&amp;, || e !. A função selected testa se uma opção foi escolhida.</small>
    <small>Use <code>progression_level()</code> para o nível e <code>progression_xp()</code> para o XP total. A prévia começa no nível 1 com 0 XP.</small>
    {!!definition.modifiers?.length && <small>Use <code>modifier(chave)</code> para ler um ajuste ou <code>effective(campo)</code> para somá-los ao valor do atributo.</small>}
    {!!definition.effects?.length && <small><code>condition_active(chave)</code> retorna 1 quando a condição está ativa e 0 quando está inativa.</small>}
   </SheetFormulaInput></div>)}{selected?.type==='number'&&<><FormulaChoiceReference key={selected.key} fields={fields}/><FormulaResourceReference key={'resource:'+selected.key} resources={definition.resources ?? []}/></>}{invalidFormulas.current.size>0&&<p role="alert">Corrija a fórmula de {[...fields.filter(f=>invalidFormulas.current.has(f.key)), ...(definition.resources??[]).filter(r=>invalidFormulas.current.has('resource:'+r.key))].map(f=>f.label).join(', ')}.</p>}</aside>
 </div>{preview&&<Modal open title="Prévia e teste da ficha" onClose={()=>setPreview(false)}><p>Preenchimento de teste local. Nenhum personagem será criado.</p><CharacterForm definition={definition} preview submitLabel="Testar ficha" onCancel={()=>setPreview(false)} onSubmit={(name,attributes)=>setTestResult(JSON.stringify({name,attributes},null,2))}/>{testResult&&<pre role="status">{testResult}</pre>}</Modal>}
 </section>;
}
function DefaultProperty({field,onChange}:{field:CharacterSheetComponent;onChange:(patch:Partial<CharacterSheetComponent>)=>void}){const current=field.default_value;return <label>Valor inicial{field.type==='single_select'?<select multiple={field.selection_mode==='multiple'} value={field.selection_mode==='multiple'?(Array.isArray(current)?current:[]):typeof current==='string'?current:''} onChange={e=>onChange({default_value:field.selection_mode==='multiple'?[...e.target.selectedOptions].map(o=>o.value):e.target.value||undefined})}>{field.control?.kind!=='checkbox'&&field.selection_mode!=='multiple'&&<option value="">Sem valor inicial</option>}{field.options.map(o=><option key={o.value??o.label} value={o.value??o.label}>{o.label}</option>)}</select>:field.control?.kind==='repeater'?<textarea value={typeof current==='string'?current:''} onChange={e=>onChange({default_value:e.target.value||undefined})}/>:<input type={field.type==='number'?'number':'text'} value={typeof current==='string'||typeof current==='number'?current:''} onChange={e=>onChange({default_value:field.type==='number'?e.target.value===''?undefined:Number(e.target.value):e.target.value} as Partial<CharacterSheetComponent>)}/>}</label>;}
function FormulaChoiceReference({ fields }: { fields: readonly CharacterSheetComponent[] }) {
 const [reference, setReference] = useState('');
 const groups = fields.filter((field) => field.type === 'single_select').map((field) => ({
  key: field.key,
  label: field.label,
  options: field.options.map(({ label, value }) => ({
   label, source: formatSheetExpression({ kind: 'selection', key: field.key, option: value ?? label }),
  })),
 }));
 if (groups.length === 0) return null;
 const current = groups.some(({ options }) => options.some(({ source }) => source === reference)) ? reference : '';
 return <div>
  <label>Referência de opção
   <select value={current} onChange={(event) => setReference(event.target.value)}>
    <option value="">Selecione uma opção</option>
    {groups.map(({ key, label, options }) => <optgroup key={key} label={label}>
     {options.map(({ label: optionLabel, source }) => <option key={source} value={source}>{optionLabel}</option>)}
    </optgroup>)}
   </select>
  </label>
  {current && <p><code>{current}</code></p>}
 </div>;
}

function FormulaResourceReference({ resources }: { resources: readonly SheetResourceDefinition[] }) {
 const [reference, setReference] = useState('');
 if (resources.length === 0) return null;
 const current = resources.some(({ key }) => reference === 'resource_current(' + key + ')' || reference === 'resource_max(' + key + ')') ? reference : '';
 return <div>
  <label>Referência de recurso
   <select value={current} onChange={(event) => setReference(event.target.value)}>
    <option value="">Selecione um recurso</option>
    {resources.map(({ key, label }) => <optgroup key={key} label={label}>
     <option value={'resource_current(' + key + ')'}>Valor atual de {label}</option>
     <option value={'resource_max(' + key + ')'}>Máximo de {label}</option>
    </optgroup>)}
   </select>
  </label>
  {current && <p><code>{current}</code></p>}
 </div>;
}
