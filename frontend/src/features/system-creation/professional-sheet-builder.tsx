'use client';
import {copySheetComponent,copySheetStep} from './sheet-editor-commands';
import {useId,useRef,useState,type KeyboardEvent,type ReactNode} from 'react';
import type {CharacterSheetDefinition,CharacterSheetComponent} from '../../api';
import {addSheetComponent,addSheetChoiceComponent,moveSheetComponent,moveSheetComponentToStep,moveSheetStep,removeSheetStep,removeSheetComponent,removeSheetComposition} from './sheet-model';
import {CharacterSheetBuilder} from './character-sheet-builder';
import {CharacterForm, summaryValue} from '../characters/character-form';
import {Modal} from '../shell/modal';
import {UiIcon} from '../shell/ui-icon';
import { SheetResourceEditor } from './sheet-resource-editor';
import { SheetModifierEditor } from './sheet-modifier-editor';
import { SheetEffectEditor } from './sheet-effect-editor';
import { SheetFieldAccessEditor } from './sheet-field-access-editor';
import { SheetViewEditor } from './sheet-view-editor';
import { SheetActionEditor } from './sheet-action-editor';
import { SheetAbilityEditor } from './sheet-ability-editor';
import { SheetEquipmentSlotEditor } from './sheet-equipment-slot-editor';
import { SheetCreationEditor } from './sheet-creation-editor';
import { SheetMilestoneEditor } from './sheet-milestone-editor';
import { creationIssue, milestoneIssue } from './sheet-rule-validation';
import { SheetFormulaInput } from './sheet-formula-input';
import { CreationRollEditor } from './creation-roll-editor';
import type { CreationRoll } from '@rpg/contracts/http/creation';
import { SheetControlPalette, SheetReferenceProperty } from './sheet-control-palette';
import { addSheetControl, controlLabels, sheetFieldDependents, sheetFieldMatches, sheetEditIssue } from './sheet-field-tools';
import type { SheetFieldControl } from '@rpg/contracts/http/sheets';
import { CharacterSheetStepRenderer } from '../character-sheet/character-sheet-step-renderer';
import { pruneCharacterSheetValues } from '../character-sheet/conditions';
import './professional-sheet-builder.css';
const sheetTopics = [
 ['structure', 'Estrutura', 'sheet', 'Defina o que o jogador preenche e como a ficha aparece.'],
 ['resource', 'Recursos da ficha', 'plus', 'Acompanhe valores atuais e máximos, como vida, energia e munição. Defina o gasto por uso e a recuperação no descanso.'],
 ['action', 'Ações da ficha', 'swords', 'Configure o que o jogador pode executar na ficha, com rolagens, custos, alvos e recargas.'],
 ['ability', 'Habilidades da ficha', 'tag', 'Associe ações a habilidades e defina os requisitos para desbloqueá-las.'],
 ['modifier', 'Modificadores da ficha', 'filter', 'Ajuste atributos sem mudar o valor original. As fórmulas podem usar o valor efetivo com os ajustes aplicados.'],
 ['effect', 'Efeitos e condições da ficha', 'clock', 'Defina condições manuais ou automáticas, como fadiga após uma ação. Configure também os eventos que ativam regras.'],
 ['equipment-slot', 'Slots de equipamento', 'inventory', 'Defina onde cada personagem pode equipar itens e quais bônus entram em vigor com peças ou conjuntos.'],
 ['creation', 'Regras de criação', 'settings', 'Configure pontos, modelos de personagem e aprovação durante a criação. As rolagens iniciais são configuradas no campo numérico que recebe o resultado.'],
 ['milestone', 'Marcos de evolução', 'bridge', 'Ofereça escolhas de evolução ao atingir um nível ou concluir um marco anterior.'],
] as const;
type SheetTopic = (typeof sheetTopics)[number][0];

const fieldTypes = {
 short_text: 'Texto curto',
 long_text: 'Texto longo',
 number: 'Número',
 single_select: 'Lista de opções',
 visual_composition: 'Composição visual',
};
function SheetTopicPanel({ id, topic, active, children }: { id: string; topic: SheetTopic; active: SheetTopic; children: ReactNode }) {
 const [, title, , description] = sheetTopics.find(([key]) => key === topic)!;
 return <section id={id} className="sheet-topic-panel" aria-label={title} hidden={active !== topic}>
  <header className="sheet-section-heading"><h4>{title}</h4><p>{description}</p></header>
  {children}
 </section>;
}
type Snapshot={definition:CharacterSheetDefinition;selection:string|null;stepKey:string};
const freshKey=()=>`field_${crypto.randomUUID().replaceAll('-','')}`;
export function ProfessionalSheetBuilder({definition,onChange,onValidityChange,systemId}:{definition:CharacterSheetDefinition;onChange:(value:CharacterSheetDefinition)=>void;onValidityChange?:(valid:boolean)=>void;systemId?:string}){
 const topicId = useId();
 const creationError = creationIssue(definition);
 const milestoneError = milestoneIssue(definition);
 const [formulaReset,setFormulaReset]=useState(0);
 const [topic, setTopic] = useState<SheetTopic>('structure');
 const [authoringArea, setAuthoringArea] = useState<'structure' | 'visual' | 'preview'>('structure');
 const [editError, setEditError] = useState('');
 const [fieldSearch, setFieldSearch] = useState('');
 const [previewValues, setPreviewValues] = useState<Record<string, unknown>>({});
 const [bulkWidth, setBulkWidth] = useState<CharacterSheetComponent['width']>('full');
 const [selectedStep,setSelectedStep]=useState(definition.steps[0]!.key);
 const [selection,setSelection]=useState<string|null>(null),[undo,setUndo]=useState<Snapshot[]>([]),[redo,setRedo]=useState<Snapshot[]>([]),[full,setFull]=useState(false),[preview,setPreview]=useState(false),[testResult,setTestResult]=useState('');
 const invalidFormulas=useRef(new Set<string>());
 function formulaValidity(key:string,valid:boolean){if(valid)invalidFormulas.current.delete(key);else invalidFormulas.current.add(key);onValidityChange?.(invalidFormulas.current.size===0);}
 const fields=definition.steps.flatMap(step=>step.components),selected=fields.find(field=>field.key===selection),step=definition.steps.find(s=>s.components.some(c=>c.key===selection))??definition.steps.find(s=>s.key===selectedStep)??definition.steps[0]!;
 const visiblePreviewValues = pruneCharacterSheetValues(definition, previewValues);
 const nameInput = useRef<HTMLInputElement>(null);
 const roll = definition.creation?.rolls?.find(rule => rule.field_key === selection);
 const budget = definition.creation?.budgets?.find(group => group.fields.some(field => field.field_key === selection));
 const template = definition.creation?.templates?.find(model => selection && Object.hasOwn(model.values, selection));
 const snapshot = { definition, selection, stepKey: step.key };
 const group = useRef<Snapshot | null>(null);
 const latest = useRef(snapshot);
 latest.current = snapshot;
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

 }
 function change(next:CharacterSheetDefinition,key:string|null=selection){setEditError('');for(const invalid of invalidFormulas.current)if(!next.steps.some(s=>s.components.some(c=>c.key===invalid)) && !next.resources?.some(r=>'resource:'+r.key===invalid) && !next.modifiers?.some(m=>'modifier:'+m.key===invalid))invalidFormulas.current.delete(invalid);onValidityChange?.(invalidFormulas.current.size===0);if(JSON.stringify(next)===JSON.stringify(definition)&&key===selection)return;if(!group.current)setUndo(old=>[...old.slice(-99),snapshot]);setRedo([]);setSelection(key);onChange(next);}
 function travel(back: boolean) {
  setEditError('');
  const history = back ? undo : redo;
  const target = history.at(-1);
  if (!target) return;
  invalidFormulas.current.clear();
  onValidityChange?.(true);
  setFormulaReset(count => count + 1);
  if (back) {
   setUndo(history.slice(0, -1));
   setRedo(old => [...old, snapshot]);
  } else {
   setRedo(history.slice(0, -1));
   setUndo(old => [...old, snapshot]);
  }
  setSelection(target.selection);
  setSelectedStep(target.stepKey);
  onChange(target.definition);
 }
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
 function add(type:'short_text'|'long_text'|'number'|'single_select'){if(fields.length>=50)return;let next=type==='single_select'?addSheetChoiceComponent(definition,step.key):addSheetComponent(definition,step.key);const key=next.steps.find(s=>s.key===step.key)!.components.at(-1)!.key;if(type!=='single_select')next={...next,steps:next.steps.map(s=>({...s,components:s.components.map(c=>c.key===key?{...c,type,label:type==='number'?'Novo atributo':type==='long_text'?'Novo texto longo':'Novo texto'} as CharacterSheetComponent:c)}))};change(next,key);
   if(type==='number') requestAnimationFrame(() => {
     nameInput.current?.focus();
     nameInput.current?.select();
   });
 }
 function editStructure(next: CharacterSheetDefinition, key: string | null = selection) {
  const issue = sheetEditIssue(definition, next);
  if (issue) {
   setEditError(issue);
   return false;
  }
  change(next, key);
  return true;
 }
 function reorder(key:string,target:string,position:number){const source=definition.steps.find(s=>s.components.some(f=>f.key===key));if(!source)return definition;if(source.key!==target)return moveSheetComponentToStep(definition,source.key,target,key,position);const ordered=[...source.components].sort((a,b)=>a.position-b.position),index=ordered.findIndex(f=>f.key===key),[field]=ordered.splice(index,1);ordered.splice(position,0,field!);return ({...definition,steps:definition.steps.map(s=>s.key===target?{...s,components:ordered.map((f,i)=>({...f,position:i}))}:s)});}
 function duplicate() {
  if (!selected) return;
  const next = copySheetComponent(definition, selected.key);
  if (next === definition) return setEditError('A cópia excede o limite de 50 campos ou 50 elementos visuais.');
  const added = next.steps.find(s => s.key === step.key)!.components.slice(step.components.length);
  setFieldSearch('');
  change(next, added.find(field => field.type === selected.type)!.key);
 }
 function reuseStep(key: string) {
  if (!key) return;
  const next = copySheetStep(definition, key);
  if (next === definition) return setEditError('A cópia excede o limite de 20 etapas, 50 campos ou 50 elementos visuais.');
  setSelectedStep(next.steps.at(-1)!.key);
  setFieldSearch('');
  change(next, null);
 }
 function keys(event:KeyboardEvent){if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA','SELECT'].includes((event.target as HTMLElement).tagName)){event.preventDefault();travel(!event.shiftKey);}if(event.key==='Escape')setFull(false);}
 function endGroup(){const before=group.current;group.current=null;if(before&&JSON.stringify(before.definition)!==JSON.stringify(latest.current.definition))setUndo(old=>[...old.slice(-99),before]);}
 return <section className={`professional-sheet ${full?'professional-sheet-full':''}`} onKeyDown={keys} aria-label="Editor profissional de ficha">
 <header className="sheet-command-bar">
  <button type="button" disabled={!undo.length} onClick={() => travel(true)}>Desfazer</button>
  <button type="button" disabled={!redo.length} onClick={() => travel(false)}>Refazer</button>
  <button type="button" aria-label={full ? 'Sair da tela cheia' : 'Tela cheia'} title={full ? 'Sair da tela cheia' : 'Tela cheia'}
   onClick={() => setFull(!full)}><UiIcon name={full ? 'close' : 'expand'} /></button>
  <button type="button" onClick={() => { setTestResult(''); setPreview(true); }}><UiIcon name="search" />Prévia e teste</button>
  <div className="sheet-layout-mode" role="group" aria-label="Modo de preenchimento">
   {([['single_page', 'Página única'], ['step_by_step', 'Por etapas']] as const).map(([mode, label]) =>
    <button type="button" key={mode} aria-pressed={(definition.layout_mode ?? 'single_page') === mode}
     onClick={() => {
      if ((definition.layout_mode ?? 'single_page') !== mode) change({ ...definition, layout_mode: mode });
     }}>{label}</button>)}
  </div>
 </header>
 <div className="sheet-workspace" data-topic={topic}>
 <nav className="sheet-topic-nav" aria-label="Tópicos da ficha">
  {sheetTopics.filter(([id]) => systemId || !['equipment-slot', 'creation', 'milestone'].includes(id)).map(([id, label, icon]) =>
   <button type="button" key={id} aria-pressed={topic === id} aria-controls={topicId + '-' + id} onClick={() => setTopic(id)}>
    <UiIcon name={icon} />{label}
   </button>)}
 </nav>
 <SheetTopicPanel id={topicId + '-resource'} topic='resource' active={topic}>
  <SheetResourceEditor onDefinitionChange={next => change(next)} sources={definition} key={formulaReset} resources={definition.resources ?? []} fields={fields}
  onChange={(resources) => change({...definition, resources})}
  onFormulaValidity={(key, valid) => formulaValidity('resource:'+key, valid)} />
 </SheetTopicPanel>
 <SheetTopicPanel id={topicId + '-modifier'} topic='modifier' active={topic}>
  {!fields.some(f => f.type === 'number') && <button type="button" onClick={() => setTopic('structure')}>Abrir estrutura para criar atributo</button>}
  <SheetModifierEditor key={formulaReset} onFormulaValidity={(key, valid) => formulaValidity('modifier:'+key, valid)} fields={fields} modifiers={definition.modifiers ?? []}
  onChange={(modifiers) => change({...definition, modifiers})} />
 </SheetTopicPanel>
 <SheetTopicPanel id={topicId + '-effect'} topic='effect' active={topic}>
  <SheetEffectEditor fields={fields} resources={definition.resources ?? []} actions={definition.actions ?? []} effects={definition.effects ?? []}
  events={definition.rule_events ?? []} slots={definition.equipment_slots ?? []}
  onEventsChange={(rule_events) => change({...definition, rule_events})}
  onChange={(effects) => change({...definition, effects})} />
 </SheetTopicPanel>
 <SheetTopicPanel id={topicId + '-action'} topic='action' active={topic}>
  {!definition.resources?.some(r => r.edit_mode === 'player' && r.spend_amount !== undefined) &&
    <p>Para cobrar um custo, configure um recurso que o jogador possa alterar e preencha “Custo por uso”. <button type="button" onClick={() => setTopic('resource')}>Configurar recurso</button></p>}
  {!fields.some(f => f.type === 'number' && !f.formula && f.access?.write === 'action') &&
    <p>Para alterar um atributo, escolha “Só por ação autorizada” nas permissões de um número sem fórmula. <button type="button" onClick={() => setTopic('structure')}>Configurar campo</button></p>}
  <SheetActionEditor fields={fields} resources={definition.resources ?? []} actions={definition.actions ?? []} effects={definition.effects ?? []}
  onChange={(actions) => change({...definition, actions})} />
 </SheetTopicPanel>
 <SheetTopicPanel id={topicId + '-ability'} topic='ability' active={topic}>
  {!definition.actions?.length && <button type="button" onClick={() => setTopic('action')}>Abrir ações da ficha</button>}
  <SheetAbilityEditor abilities={definition.abilities ?? []} actions={definition.actions ?? []} fields={fields}
  onChange={(abilities) => change({ ...definition, abilities })} />
 </SheetTopicPanel>
  {systemId && <SheetTopicPanel id={topicId + '-equipment-slot'} topic='equipment-slot' active={topic}>
  <SheetEquipmentSlotEditor active={topic === 'equipment-slot'} systemId={systemId} definition={definition}
  onChange={(equipment_slots) => change({ ...definition, equipment_slots })}
  onSetsChange={(equipment_sets) => change({ ...definition, equipment_sets })} />
 </SheetTopicPanel>}
  {systemId && <SheetTopicPanel id={topicId + '-creation'} topic='creation' active={topic}>
  {creationError && <p role="alert">{creationError}</p>}
  <SheetCreationEditor systemId={systemId} definition={definition} onStructure={() => setTopic('structure')}
  onChange={(creation) => change({ ...latest.current.definition, creation })} />
 </SheetTopicPanel>}
  {systemId && <SheetTopicPanel id={topicId + '-milestone'} topic='milestone' active={topic}>
  {milestoneError && <p role="alert">{milestoneError}</p>}
  <SheetMilestoneEditor definition={definition} onStructure={() => setTopic('structure')}
  onChange={(milestones) => change({ ...latest.current.definition, milestones })} />
 </SheetTopicPanel>}
 <div id={topicId + '-structure'} className="sheet-structure" hidden={topic !== 'structure'}>
 <header className="sheet-section-heading">
  <h4>Monte a experiência de criação</h4>
  <p>Adicione os campos que os jogadores vão preencher. Use página única para mostrar tudo junto ou separe o preenchimento em etapas, como identidade e atributos.</p>
 </header>
 <nav className="sheet-authoring-tabs" role="group" aria-label="Área de edição da ficha">
  {([['structure', 'Estrutura'], ['visual', 'Editor visual'], ['preview', 'Prévia do jogador']] as const).map(([area, label]) =>
   <button key={area} type="button" aria-pressed={authoringArea === area} onClick={() => setAuthoringArea(area)}>{label}</button>)}
 </nav>
 <div className="sheet-step-controls" hidden={authoringArea !== 'structure'} role="group" aria-label="Etapas da ficha">{definition.steps.map(s=><button key={s.key} type="button" aria-pressed={s.key === step.key} onDragOver={event => event.preventDefault()} onDrop={event => {
  event.preventDefault();
  const key = event.dataTransfer.getData('text/plain');
  if (!fields.some(field => field.key === key) || s.components.some(field => field.key === key)) return;
  if (editStructure(reorder(key, s.key, s.components.length), key)) {
   setSelectedStep(s.key);
   setFieldSearch('');
  }
 }} onClick={()=>{setEditError('');setSelectedStep(s.key);setFieldSearch('');setSelection(null);}}>{s.label}</button>)}<button type="button" disabled={definition.steps.length>=20} onClick={() => {
  const key = freshKey();
  setSelectedStep(key);
  setFieldSearch('');
  change({...definition,steps:[...definition.steps,{key,label:'Nova etapa',position:definition.steps.length,components:[]}]}, null);
 }}><UiIcon name="plus" />Adicionar etapa</button>
 <label>Reutilizar etapa do sistema
  <select aria-label="Reutilizar etapa do sistema" value="" onChange={event => reuseStep(event.target.value)}>
   <option value="">Copiar uma etapa…</option>
   {definition.steps.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
  </select>
 </label></div>
 {definition.steps.length > 1 && !searchActive && authoringArea === 'structure' && <div className="sheet-field-tools" role="group" aria-label="Organizar etapa atual">
  <button type="button" disabled={step.position === 0}
   onClick={() => editStructure(moveSheetStep(definition, step.key, 'up'))}>Antecipar etapa</button>
  <button type="button" disabled={step.position === definition.steps.length - 1}
   onClick={() => editStructure(moveSheetStep(definition, step.key, 'down'))}>Adiar etapa</button>
  <details key={step.key}>
   <summary>Remover etapa</summary>
   <p>Remover “{step.label}”? A remoção inclui todos os campos e elementos visuais desta etapa.</p>
   <button type="button" onClick={event => {
    const details = event.currentTarget.closest('details')!;
    details.open = false;
    details.querySelector('summary')?.focus();
   }}>Cancelar</button>
   <button type="button" onClick={() => {
    const next = removeSheetStep(definition, step.key);
    if (editStructure(next, null)) setSelectedStep(next.steps[Math.min(step.position, next.steps.length - 1)]!.key);
   }}>Confirmar remoção da etapa</button>
  </details>
 </div>}
 {editError && <p role="alert" hidden={authoringArea !== 'structure'}>{editError}</p>}
 <section className="sheet-design-canvas" aria-label="Canvas da ficha" hidden={authoringArea !== 'structure'}>
  <h4>Campos da ficha</h4>
  <p>Selecione um campo para ajustar suas propriedades. Arraste pelo nome para ordenar ou use os botões de mover.</p>
  <div className="sheet-built-in-field"><div><strong>Nome do personagem</strong><span>Incluído automaticamente em toda ficha.</span></div><span className="sheet-required-badge">Obrigatório</span></div>
  <label>Pesquisar campos<input type="search" aria-label="Pesquisar campos" value={fieldSearch} onChange={(event) => setFieldSearch(event.target.value)} /></label>
 {searchActive && <div>
  <p role="status">{matches.length} {matches.length === 1 ? 'campo encontrado' : 'campos encontrados'}</p>
  <label>Largura dos campos encontrados<select value={bulkWidth} onChange={(event) => setBulkWidth(event.target.value as CharacterSheetComponent['width'])}>
   <option value="full">Linha inteira</option><option value="half">Metade</option><option value="third">Um terço</option>
  </select></label>
  <button type="button" disabled={!matches.length} onClick={changeMatchedWidths}>Aplicar largura aos resultados</button>
 </div>}{(searchActive ? definition.steps.filter(item => item.components.some(field => sheetFieldMatches(field, fieldSearch))) : [step]).map(s=><section key={s.key}><label>Nome da etapa<input maxLength={80} value={s.label} onChange={e=>change({...definition,steps:definition.steps.map(other=>other.key===s.key?{...other,label:e.target.value}:other)})}/></label>{s.components.filter((field) => field.type !== 'single_select' || field.presentation !== 'canvas').filter((field) => sheetFieldMatches(field, fieldSearch)).sort((a,b)=>a.position-b.position).map(c=><div className={`sheet-selectable-field width-${c.width}${selection === c.key ? ' selected' : ''}`} key={c.key} role="group" aria-label={c.label}>
 <button type="button" className="sheet-field-handle" draggable onDragStart={e=>{e.dataTransfer.setData('text/plain',c.key);e.dataTransfer.effectAllowed='move';}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const key=e.dataTransfer.getData('text/plain');if(fields.some(f=>f.key===key))editStructure(reorder(key,s.key,c.position),key);}} onClick={()=>{setSelectedStep(s.key);setSelection(c.key);}} aria-pressed={selection===c.key}>{c.label}</button><span>{c.type === 'single_select' && c.presentation === 'canvas' ? 'Escolha visual' : c.control ? controlLabels[c.control.kind] : fieldTypes[c.type]}</span></div>)}</section>)}{!searchActive && !step.components.length && <p>Adicione o primeiro elemento desta etapa com os botões abaixo.</p>}
  <div className="sheet-palette">
   <p>Use texto para respostas livres, atributo numérico para valores fixos, fórmulas ou dados e lista de opções para escolhas como classe ou origem.</p>
   <div className="sheet-field-tools">{([['short_text','Texto curto'],['long_text','Texto longo'],['number','Atributo numérico'],['single_select','Lista de opções']] as const).map(([type,label])=><button type="button" key={type} disabled={fields.length>=50} onClick={()=>add(type)}>{label}</button>)}</div>
  <details className="sheet-more-fields"><summary>Controles especiais e modelos</summary>
   <p>Use caixa de seleção para marcar estados, listas repetíveis para registrar anotações e referências para escolher ações, recursos ou efeitos já cadastrados.</p>
   <div className="sheet-field-tools"><SheetControlPalette definition={definition} disabled={fields.length >= 50} onAdd={addControl}/><label>Modelo local<select disabled={fields.length >= 50} defaultValue="" onChange={e=>{if(!e.target.value)return;let next=definition;if(e.target.value==='attributes'){for(const label of ['Força','Agilidade','Vigor']){next=addSheetComponent(next,step.key);const s=next.steps.find(s=>s.key===step.key)!;s.components[s.components.length-1]={...s.components.at(-1)!,type:'number',label,default_value:1} as CharacterSheetComponent;}}else next=addSheetChoiceComponent(next,step.key);change(next);e.target.value='';}}><option value="">Adicionar modelo…</option><option value="attributes" disabled={fields.length > 47}>Atributos básicos</option><option value="choice">Escolha com opções</option></select></label></div>
  </details>
  </div>
 </section>
 <aside className="sheet-properties" hidden={!selected || authoringArea !== 'structure'}><h4>{selected?.type === 'visual_composition' ? 'Propriedades da composição' : 'Propriedades do campo'}</h4>
 {selected?<><label>{selected.type === 'number' ? 'Nome do atributo' : 'Nome do campo selecionado'}
   <input ref={nameInput} maxLength={80} value={selected.label} onChange={e=>patch({label:e.target.value})}/>
 </label>
 {selected.type === 'number' && <>
   {!roll && !selected.formula && <DefaultProperty key={selected.key} field={selected} onChange={patch}/>}
   {selected.formula && <p>Valor calculado pela fórmula.</p>}
   {(!selected.formula || roll) && <CreationRollEditor fieldKey={selected.key} fields={fields} rule={roll}
     conflict={budget ? 'Retire o atributo da distribuição de pontos em “' + budget.label + '” para usar dados.'
       : template ? 'Retire o valor inicial do modelo “' + template.label + '” para usar dados.' : undefined}
     onChange={rule => setCreationRoll(selected.key, rule)} />}
 </>}
 <details><summary>Identificador técnico</summary><p>Chave do campo <code>{selected.key}</code></p></details>
 {selected.type !== 'visual_composition' && <SheetFieldAccessEditor key={selected.key} field={selected} onChange={patch} />}
 {selected.type === 'single_select' && !selected.control && selected.presentation === 'select' &&
  <label><input type="checkbox" checked={selected.selection_mode === 'multiple'} onChange={e => {
    const multiple = e.target.checked;
    const value = selected.default_value;
    patch({selection_mode: multiple ? 'multiple' : 'single', default_value: multiple
      ? (typeof value === 'string' ? [value] : undefined) : (Array.isArray(value) ? value[0] : undefined)});
  }} />Permitir seleção múltipla</label>}
 {selected.type !== 'visual_composition' && <SheetViewEditor key={'views:' + selected.key} field={selected} onChange={(views) => patch({ views })} />}
 <label>Largura<select value={selected.width} onChange={e=>patch({width:e.target.value as 'full'})}><option value="full">Linha inteira</option><option value="half">Metade</option><option value="third">Um terço</option></select></label>{selected.type !== 'visual_composition' && <><label><input type="checkbox" checked={selected.required} onChange={e=>patch({required:e.target.checked})}/>Obrigatório</label><label><input type="checkbox" checked={selected.show_on_card} onChange={e=>patch({show_on_card:e.target.checked})}/>Exibir na galeria</label></>}{selected.type!=='visual_composition'&&selected.type!=='number'&&<DefaultProperty key={'default:'+selected.key} field={selected} onChange={patch}/>} {selected.type !== 'visual_composition' && <SheetReferenceProperty definition={definition} field={selected} onChange={patch}/>}
 {definition.steps.length > 1 && selected.type !== 'visual_composition' && <label>Mover campo para outra etapa
  <select value={step.key} onChange={event => {
   const target = event.target.value;
   if (editStructure(moveSheetComponentToStep(definition, step.key, target, selected.key), selected.key)) {
    setSelectedStep(target);
    setFieldSearch('');
   }
  }}>
   {definition.steps.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
  </select>
 </label>}
 {dependents.length > 0 && <div><h5>Usos deste campo</h5><ul>
  {dependents.map((item, index) => <li key={index}>{item}</li>)}
 </ul></div>}<button type="button" onClick={duplicate}>Duplicar campo</button><button type="button" disabled={selected.position===0} onClick={()=>editStructure(moveSheetComponent(definition,step.key,selected.key,'up'))}>Mover para cima</button><button type="button" disabled={selected.position>=step.components.length-1} onClick={()=>editStructure(moveSheetComponent(definition,step.key,selected.key,'down'))}>Mover para baixo</button><button type="button" onClick={()=>editStructure(selected.type === 'visual_composition' ? removeSheetComposition(definition,step.key,selected.key) : removeSheetComponent(definition,step.key,selected.key),null)}>Remover {selected.type === 'visual_composition' ? 'composição' : 'campo'}</button></>:<p>Selecione um campo na ficha.</p>}{fields.filter((f):f is Extract<CharacterSheetComponent,{type:'number'}>=>f.type==='number').map(field=><div key={field.key} hidden={selection!==field.key || (!!roll && !field.formula)}><SheetFormulaInput key={'formula:'+field.key+':'+formulaReset} value={field.formula} label="Fórmula" placeholder="floor(forca / 2)"
    onChange={formula=>change({...definition,steps:definition.steps.map(s=>({...s,components:s.components.map(c=>c.key===field.key&&c.type==='number'?{...c,formula,access:formula && c.access ? {...c.access,write:'read_only' as const} : c.access}:c)}))})}
    privateField={field.access?.read === 'master'} fields={fields.filter(candidate => candidate.key !== field.key)} sources={definition}
    onValidityChange={valid=>formulaValidity(field.key,valid)}>
    <small>Use chaves numéricas, + − * /, comparações e if(condição, valor, alternativa). Comparações retornam 1 ou 0. Combine condições com &amp;&amp;, || e !. A função selected testa se uma opção foi escolhida.</small>
    <small>Use <code>progression_level()</code> para o nível e <code>progression_xp()</code> para o XP total. A prévia começa no nível 1 com 0 XP.</small>
    {!!definition.modifiers?.length && <small>Use <code>modifier(chave)</code> para ler um ajuste ou <code>effective(campo)</code> para somá-los ao valor do atributo.</small>}
    {!!definition.effects?.length && <small><code>condition_active(chave)</code> retorna 1 quando a condição está ativa e 0 quando está inativa.</small>}
   </SheetFormulaInput></div>)}{invalidFormulas.current.size>0&&<p role="alert">Corrija a fórmula de {[...fields.filter(f=>invalidFormulas.current.has(f.key)), ...(definition.resources??[]).filter(r=>invalidFormulas.current.has('resource:'+r.key)), ...(definition.modifiers??[]).filter(m=>invalidFormulas.current.has('modifier:'+m.key))].map(f=>f.label).join(', ')}.</p>}</aside>
 <div className="sheet-visual-workspace" hidden={authoringArea !== 'visual'} onPointerDownCapture={() => { group.current = snapshot; }} onPointerUpCapture={endGroup} onPointerCancelCapture={endGroup}>
  <CharacterSheetBuilder definition={definition} managed={{ stepKey: step.key, fieldKey: null }} onChange={next => editStructure(next)} />
 </div>
 <section className="sheet-player-preview visual-sheet-preview" hidden={authoringArea !== 'preview'}>
  <h4>Prévia interativa do jogador</h4>
  <p>Teste escolhas e campos condicionais. Os valores ficam somente nesta prévia e não são salvos no sistema.</p>
  {definition.steps.slice().sort((first, second) => first.position - second.position).map(previewStep => <section className="sheet-preview-step" key={previewStep.key} aria-label={previewStep.label}>
   <h5>{previewStep.label}</h5>
   <CharacterSheetStepRenderer step={previewStep} values={visiblePreviewValues}
    onValueChange={(key, value) => setPreviewValues(current => pruneCharacterSheetValues(definition, { ...current, [key]: value }))}
    mode="entry" />
  </section>)}
  <h4>Teste completo de criação</h4>
  <p>Use o fluxo de criação completo para conferir também fórmulas, valores calculados e navegação entre etapas.</p>
  <button type="button" onClick={() => { setTestResult(''); setPreview(true); }}><UiIcon name="search" />Abrir prévia para jogadores</button>
 </section>
 </div>
 </div>
 {preview && <Modal open title="Prévia e teste da ficha" onClose={() => setPreview(false)}>
  <p>Preenchimento de teste local. Nenhum personagem será criado.</p>
  <CharacterForm definition={definition} preview submitLabel="Testar ficha" onCancel={() => setPreview(false)}
    onSubmit={(name, attributes) => setTestResult([name, ...fields.filter(field => Object.hasOwn(attributes, field.key))
      .map(field => field.label + ' — ' + summaryValue(field, attributes[field.key]))].join('\n'))} />
  {testResult && <p role="status" style={{whiteSpace: 'pre-wrap'}}>{testResult}</p>}
 </Modal>}
 </section>;
}
function DefaultProperty({field,onChange}:{field:CharacterSheetComponent;onChange:(patch:Partial<CharacterSheetComponent>)=>void}){const current=field.default_value;return <label>Valor inicial{field.type==='single_select'?<select multiple={field.selection_mode==='multiple'} value={field.selection_mode==='multiple'?(Array.isArray(current)?current:[]):typeof current==='string'?current:''} onChange={e=>onChange({default_value:field.selection_mode==='multiple'?[...e.target.selectedOptions].map(o=>o.value):e.target.value||undefined})}>{field.control?.kind!=='checkbox'&&field.selection_mode!=='multiple'&&<option value="">Sem valor inicial</option>}{field.options.map(o=><option key={o.value??o.label} value={o.value??o.label}>{o.label}</option>)}</select>:field.control?.kind==='repeater'?<textarea value={typeof current==='string'?current:''} onChange={e=>onChange({default_value:e.target.value||undefined})}/>:<input type={field.type==='number'?'number':'text'} value={typeof current==='string'||typeof current==='number'?current:''} onChange={e=>onChange({default_value:field.type==='number'?e.target.value===''?undefined:Number(e.target.value):e.target.value||undefined} as Partial<CharacterSheetComponent>)}/>}</label>;}
