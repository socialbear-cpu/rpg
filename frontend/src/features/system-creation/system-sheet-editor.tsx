'use client';
import {ApiError,downloadJson} from '../../api/client';

import { useTabRecovery } from '../system-management/tab-recovery';
import { useManagementDraft } from '../system-management/management-drafts-provider';
import { BifrostLoading } from '../loading/bifrost-loading';

import { useEffect, useRef, useState } from 'react';
import { type CharacterSheetDefinition, type CharacterSheetVisualElement } from '../../api';
import { isCharacterSheetDefinitionValid } from './sheet-model';
import {ProfessionalSheetBuilder} from './professional-sheet-builder';
import { creationIssue, milestoneIssue } from './sheet-rule-validation';
import {Modal} from '../shell/modal';
import {UiIcon} from '../shell/ui-icon';
import {getSheetRestoreImpact,getSheetDraft,saveSheetDraft,getSheetImpact,publishSheetDraft,getSheetVersions,restoreSheetVersion,type SheetDraft,type SheetImpact,type SheetVersions} from '../../api/sheets';
import { normalizeSingleVisualComposition } from '../character-sheet/composition';
import { sheetCreationFieldMissing } from '@rpg/contracts/sheet-views';
import { characterSheetDefinitionWriteSchema } from '@rpg/contracts/game-systems';

function getImageValidationError(definition: CharacterSheetDefinition): string | null {
  for (const step of definition.steps) {
    for (const element of step.elements ?? []) {
      if (element.type !== 'image') continue;
      try {
        if (element.image_url.length > 2048 || new URL(element.image_url).protocol !== 'https:') throw new Error();
      } catch {
        return `Confira a URL HTTPS da imagem na etapa “${step.label}”. URLs precisam começar com https:// e ter até 2048 caracteres.`;
      }
    }
    for (const component of step.components) {
      if (component.type !== 'single_select') continue;
      for (const option of component.options) {
        if (!option.image_url) continue;
        try {
          if (option.image_url.length > 2048 || new URL(option.image_url).protocol !== 'https:') throw new Error();
        } catch {
          return `Confira a URL HTTPS da imagem da opção “${option.label}” na etapa “${step.label}”. URLs precisam começar com https:// e ter até 2048 caracteres.`;
        }
      }
    }
  }
  return null;
}

function formatSheetValidationIssue(definition: CharacterSheetDefinition, issue: { path: (string | number | symbol)[]; message: string }): string {
  const path = issue.path.map(String);
  const propertyLabels: Record<string, string> = {
    key: 'identificador', label: 'nome', position: 'posição', x: 'posição horizontal',
    y: 'posição vertical', width: 'largura', height: 'altura', rotation: 'rotação',
    options: 'opções', condition: 'condição', composition_key: 'composição visual',
    formula: 'fórmula', default_value: 'valor inicial', access: 'acesso', views: 'exibição',
    image_url: 'URL da imagem', description: 'descrição', text: 'texto', type: 'tipo',
    presentation: 'apresentação', selection_mode: 'modo de seleção', required: 'obrigatoriedade',
    show_on_card: 'exibição na galeria', control: 'controle',
  };
  let step = path[0] === 'steps'
    ? (Number.isInteger(Number(path[1])) && path[1] !== '' ? definition.steps[Number(path[1])] : definition.steps.find(item => item.key === path[1]))
    : undefined;
  let cursor = path[0] === 'steps' ? 2 : 0;
  let component: CharacterSheetDefinition['steps'][number]['components'][number] | undefined;
  let element: CharacterSheetVisualElement | undefined;

  if (!step && path[0] === 'steps' && path[1]) {
    for (const candidate of definition.steps) {
      component = candidate.components.find(item => item.key === path[1]);
      if (component) {
        step = candidate;
        break;
      }
    }
  }
  if (step && path[cursor] === 'components') {
    const componentIndex = Number(path[cursor + 1]);
    component = Number.isInteger(componentIndex)
      ? step.components[componentIndex]
      : step.components.find(item => item.key === path[cursor + 1]);
    cursor += 2;
  } else if (step && !component && path[cursor]) {
    component = step.components.find(item => item.key === path[cursor]);
    if (component) cursor++;
  }
  if (step && path[cursor] === 'elements') {
    const elementIndex = Number(path[cursor + 1]);
    element = Number.isInteger(elementIndex) ? step.elements?.[elementIndex] : undefined;
    cursor += 2;
  }
  if (component && path[cursor] === 'options') {
    const optionIndex = Number(path[cursor + 1]);
    const option = component.type === 'single_select' ? component.options[optionIndex] : undefined;
    if (option) component = { ...component, label: `${component.label}, opção “${option.label}”` };
    cursor += 2;
  }

  const subject = [
    step && `etapa “${step.label}”`,
    component && `campo “${component.label}”`,
    element && `elemento visual “${element.key}”`,
  ].filter(Boolean).join(', ') || (path[0] ? `regra “${path[0]}”` : 'regra da ficha');
  const rule = path.slice(cursor).map(part => propertyLabels[part] ?? part).filter(part => !/^\d+$/.test(part)).join(' → ');
  return `${subject}${rule ? ` · ${rule}` : ''}: ${issue.message}`;
}

interface SystemSheetEditorProps {
  systemId: string;
  systemName: string;
  onCancel?: () => void;
  onSaved?: () => void;
  onAccessLost?: () => void;
}

export function SystemSheetEditor({systemId,systemName,onCancel,onSaved,onAccessLost}:SystemSheetEditorProps){
 const [initialLabels,setInitialLabels]=useState(new Map<string,string>());
 const reviewButton=useRef<HTMLButtonElement>(null),historyButton=useRef<HTMLButtonElement>(null);
 const returnFocus=useRef<HTMLButtonElement|null>(null);
 const [conflict,setConflict]=useState<'stale'|SheetDraft|null>(null);
 const conflictNotice=useRef<HTMLParagraphElement>(null);
 const revisionNotice=useRef<HTMLParagraphElement>(null);
 const loadedNotice=useRef<HTMLParagraphElement>(null);
 const [historyOpen, setHistoryOpen] = useState(false);
 const [editorReset,setEditorReset]=useState(0),[reviewing,setReviewing]=useState(false),[publishing,setPublishing]=useState(false);
 const reviewedRevision=useRef<number|null>(null),savedSnapshot=useRef<CharacterSheetDefinition|null>(null);
 const [definition,setDefinition]=useState<CharacterSheetDefinition|null>(null),[baseline,setBaseline]=useState(''),[editorialRevision,setEditorialRevision]=useState(1),[error,setError]=useState(''),[notice,setNotice]=useState(''),[saving,setSaving]=useState(false),[impact,setImpact]=useState<SheetImpact|null>(null),[versions,setVersions]=useState<SheetVersions['versions']>([]),[restore,setRestore]=useState<string|null>(null),[valid,setValid]=useState(true);
 const generation=useRef(0),localRevision=useRef(0),serverRevision=useRef(1),pending=useRef(false);
 useEffect(()=>{
   if(impact) returnFocus.current=restore ? historyButton.current : reviewButton.current;
   else if(returnFocus.current){
     returnFocus.current.focus();
     returnFocus.current=null;
   }
 },[impact,restore]);
 useEffect(()=>{
   if(conflict==='stale') conflictNotice.current?.focus();
   else if(conflict) revisionNotice.current?.focus();
   else loadedNotice.current?.focus();
 },[conflict]);
 function closeImpact(){setImpact(null);setRestore(null);setError('');}
 const dirty=!!definition&&(JSON.stringify(definition)!==baseline||!valid);
 useEffect(()=>{let cancelled=false;generation.current++;pending.current=false;setConflict(null);setSaving(false);setReviewing(false);setPublishing(false);setDefinition(null);setError('');setNotice('');setBaseline('');setVersions([]);setHistoryOpen(false);setImpact(null);setRestore(null);setValid(true);void getSheetDraft(systemId).then(value=>{if(cancelled)return;serverRevision.current=value.revision;setEditorialRevision(value.revision);setInitialLabels(new Map(value.definition.steps.flatMap(step=>step.components.map(field=>[field.key,field.label] as const))));
 savedSnapshot.current=value.definition;setDefinition(value.definition);setBaseline(JSON.stringify(value.definition));}).catch(e=>{if(!cancelled&&!accessDenied(e,true))setError(e instanceof Error?e.message:'Não foi possível carregar o rascunho.');});return()=>{cancelled=true;generation.current++;};},[systemId]);
 const recovery = useTabRecovery('sheet:' + systemId, definition ? String(editorialRevision) : '',
   dirty && valid ? JSON.stringify(definition) : null, value => {
     if (!value || typeof value !== 'object' || !('steps' in value) || !Array.isArray(value.steps)) return false;
     const restored = value as CharacterSheetDefinition;
     if (!isCharacterSheetDefinitionValid(restored)) return false;
     localRevision.current++;
     setDefinition(restored);
     setEditorReset(n => n + 1);
     setNotice('Cópia recuperada. Revise antes de salvar.');
     return true;
   }, {busy:saving, check:readCurrentDraft});
 useManagementDraft('sheet',{dirty,saving,save,discard:()=>{recovery.clear();if(baseline){setDefinition(JSON.parse(baseline));localRevision.current++;setValid(true);setEditorReset(n=>n+1);setNotice('Rascunho local descartado.');}}});
 function accessDenied(reason:unknown, readingDraft=false){
   if(!onAccessLost || !(reason instanceof ApiError))return false;
   if(reason.status!==401 && reason.status!==403 && !(readingDraft && reason.status===404))return false;
   generation.current++;
   onAccessLost();
   return true;
 }
 function handleConflict(reason:unknown){
   if(!(reason instanceof ApiError) || reason.status!==409) return false;
   reviewedRevision.current=null;
   setImpact(null);
   setRestore(null);
   setNotice('');
   setError('');
   setConflict('stale');
   return true;
 }
 function applyServerDraft(draft:SheetDraft,keepCopy=false){
   if(!keepCopy)recovery.clear();
   localRevision.current++;
   serverRevision.current=draft.revision;
   savedSnapshot.current=draft.definition;
   setInitialLabels(new Map(draft.definition.steps.flatMap(step=>step.components.map(field=>[field.key,field.label] as const))));
   setBaseline(JSON.stringify(draft.definition));
   setDefinition(draft.definition);
   setEditorialRevision(draft.revision);
   setValid(true);
   setEditorReset(n=>n+1);
   setVersions([]);
   setConflict(null);
   setError('');
   setNotice('Revisão '+draft.revision+' carregada. Confira a ficha antes de continuar.');
 }
 async function readCurrentDraft(action:'recover'|'download'|'compare'|'apply'|'export'):Promise<boolean>{
   if(pending.current)return false;
   const current=generation.current;
   pending.current=true;
   setSaving(true);
   setError('');
   try{
     const draft=await getSheetDraft(systemId);
     if(current!==generation.current)return false;
     if(action==='export' && definition && conflict){
       downloadJson(JSON.stringify(definition,null,2),'ficha-local-revisao-'+editorialRevision+'.json');
       return true;
     }
     if(action==='download'||action==='recover'){
       if(draft.revision===serverRevision.current)return true;
       if(draft.revision>serverRevision.current){
         applyServerDraft(draft,true);
         return action==='download';
       }
     }
     if(draft.revision<=serverRevision.current)throw new Error('A nova revisão ainda não está disponível. Tente novamente.');
     if(dirty && !(action==='apply' && conflict && conflict!=='stale' && draft.revision===conflict.revision))setConflict(draft);
     else applyServerDraft(draft);
     return false;
   }catch(e){
     if(current===generation.current&&!accessDenied(e,true))setError(e instanceof Error?e.message:'Não foi possível carregar a nova revisão.');
     return false;
   }finally{
     if(current===generation.current){pending.current=false;setSaving(false);}
   }
 }
 async function save():Promise<boolean>{
  if(pending.current||conflict||!definition)return false;
  const normalized={...definition,layout_mode:definition.layout_mode??'single_page',steps:definition.steps.map(normalizeSingleVisualComposition)};
  for (const step of normalized.steps) {
    const missing = sheetCreationFieldMissing(step.components);
    if (missing) {
      setError(`Defina um valor inicial para “${step.components.find(({ key }) => key === missing.key)?.label}” ou mostre o campo na criação.`);
      return false;
    }
  }
  const creationError = creationIssue(normalized);
  const milestoneError = milestoneIssue(normalized);
  if (creationError || milestoneError) {
    setError(creationError ? 'Regras de criação — ' + creationError : 'Marcos de evolução — ' + milestoneError);
    return false;
  }
  if(!valid){setError('Corrija as fórmulas da ficha antes de salvar ou publicar.');return false;}
  if(!isCharacterSheetDefinitionValid(normalized)){
    const imageError = getImageValidationError(normalized);
    const parsed = characterSheetDefinitionWriteSchema.safeParse(normalized);
    const validationError = parsed.success
      ? 'A validação local identificou uma incompatibilidade em campos, fórmulas ou referências da ficha.'
      : formatSheetValidationIssue(normalized, parsed.error.issues[0]!);
    setError(imageError ?? validationError);
    return false;
  }
  const current=generation.current,local=localRevision.current;pending.current=true;setSaving(true);setError('');
  try{const result=await saveSheetDraft(systemId,normalized,serverRevision.current);if(current!==generation.current)return false;serverRevision.current=result.revision;setEditorialRevision(result.revision);savedSnapshot.current=result.definition;setBaseline(JSON.stringify(result.definition));if(local===localRevision.current){recovery.clear();setDefinition(result.definition);}setNotice('Rascunho salvo. A ficha publicada continua disponível aos jogadores.');return local===localRevision.current;}catch(e){if(current===generation.current&&!accessDenied(e)&&!handleConflict(e))setError(e instanceof Error?e.message:'Não foi possível salvar o rascunho.');return false;}finally{if(current===generation.current){pending.current=false;setSaving(false);}}
 }
 async function review(){if(conflict||!definition||!valid)return;if(dirty&&!await save())return;const current=generation.current,local=localRevision.current;setReviewing(true);setSaving(true);setError('');try{const result=await getSheetImpact(systemId,savedSnapshot.current??definition);if(current===generation.current&&local===localRevision.current){reviewedRevision.current=local;setImpact(result);}}catch(e){if(current===generation.current&&!accessDenied(e))setError(e instanceof Error?e.message:'Não foi possível verificar o impacto.');}finally{if(current===generation.current){setSaving(false);setReviewing(false);}}}
 async function publish(version?:string){if(pending.current||conflict)return;if(!version&&(reviewedRevision.current!==localRevision.current||dirty)){setError('A ficha foi alterada. Revise o impacto novamente.');setImpact(null);return;}const current=generation.current;pending.current=true;setPublishing(true);setSaving(true);setError('');try{const result=version?await restoreSheetVersion(systemId,version,serverRevision.current):await publishSheetDraft(systemId,serverRevision.current);if(current!==generation.current)return;serverRevision.current=result.revision;setEditorialRevision(result.revision);savedSnapshot.current=result.definition;setDefinition(result.definition);setBaseline(JSON.stringify(result.definition));setImpact(null);setRestore(null);setEditorReset(n=>n+1);setNotice('Nova versão publicada. Personagens existentes mantêm sua versão e respostas.');onSaved?.();await history();}catch(e){if(current===generation.current&&!accessDenied(e)){setError(e instanceof Error?e.message:'Não foi possível publicar.');const details=e instanceof ApiError?e.details:null;if(details&&typeof details==='object'&&'impact' in details){const blocked=details.impact as SheetImpact;
 if(blocked?.compatible===false && Array.isArray(blocked.issues)){setImpact(blocked);setError('');}}else handleConflict(e);}}finally{if(current===generation.current){pending.current=false;setPublishing(false);setSaving(false);}}}
 async function reviewRestore(version:string){if(dirty||pending.current)return;setReviewing(true);setSaving(true);setError('');const current=generation.current;try{const result=await getSheetRestoreImpact(systemId,version);if(current===generation.current){setHistoryOpen(false);setRestore(version);setImpact(result);}}catch(e){if(current===generation.current&&!accessDenied(e))setError(e instanceof Error?e.message:'Não foi possível conferir a versão.');}finally{if(current===generation.current){setReviewing(false);setSaving(false);}}}
 async function history(){const current=generation.current;try{const result=await getSheetVersions(systemId);if(current===generation.current)setVersions(result.versions);}catch(e){if(current===generation.current&&!accessDenied(e))setError(e instanceof Error?e.message:'Não foi possível carregar o histórico.');}}
 const blockedNotice=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(impact?.compatible===false) blockedNotice.current?.focus();},[impact]);
 const grouped=new Map<string,{key:string;reason:string;characters:Set<string>}>();
 const labels=new Map<string,string>();
 if(impact?.compatible===false){
   if(!restore){
     initialLabels.forEach((label,key)=>labels.set(key,label));
     for(const step of definition?.steps ?? []) for(const field of step.components) labels.set(field.key,field.label);
   }
   for(const {key,reason,character_id} of impact.issues){
     const id=key+':'+reason;
     const group=grouped.get(id) ?? {key,reason,characters:new Set<string>()};
     group.characters.add(character_id);
     grouped.set(id,group);
   }
 }
 const reasons:Record<string,string>={
   used_field_removed:'Campo respondido removido. Recupere o campo com a mesma chave e o mesmo tipo.',
   used_type_changed:'Tipo alterado. Mantenha o tipo original do campo respondido.',
   used_option_removed:'Opção em uso removida. Recupere a opção com o valor original.',
   used_control_changed:'Controle alterado. Mantenha o controle original do campo respondido.',
   required_without_default:'Campo obrigatório sem valor inicial. Defina um valor inicial ou torne o campo opcional.',
 };
 return <div className="system-sheet-editor">
  {recovery.prompt}
  <header className="sheet-editor-heading">
    <div>
      <h3>{systemName}</h3>
      {definition && <p role="status">Revisão {editorialRevision}{dirty && ' · Alterações não salvas no rascunho'}</p>}
      {definition && <p>Salve para continuar depois. Revise o impacto antes de publicar para novos personagens.</p>}
    </div>
    {definition && <div className="sheet-publication-actions" aria-label="Publicação da ficha">
      {onCancel && <button type="button" disabled={saving} onClick={onCancel}>Cancelar</button>}
      <button ref={historyButton} type="button" disabled={!!conflict || saving || recovery.pending} title="Histórico de versões" aria-label="Histórico de versões"
        onClick={() => { setHistoryOpen(true); void history(); }}><UiIcon name="clock" /></button>
      <button className="button" type="button" disabled={!!conflict || saving || !valid || recovery.pending} onClick={() => void save()}>Salvar rascunho</button>
      <button ref={reviewButton} className="button primary" type="button" disabled={!!conflict || saving || !valid || recovery.pending} onClick={() => void review()}>Revisar e publicar</button>
    </div>}
  </header>
  {conflict && definition && <section aria-label="Conflito de revisão">
    <p role="alert" ref={conflictNotice} tabIndex={-1}>Outra edição alterou a ficha.</p>
    <p>Esta aba usa a revisão {editorialRevision}. Nada foi sobrescrito. Carregue a revisão mais recente para continuar.</p>
    {dirty && <button type="button" className="button secondary"
      disabled={saving} onClick={()=>void readCurrentDraft('export')}>Baixar rascunho desta aba</button>}
    {conflict==='stale' ?
      <button type="button" className="button" disabled={saving} onClick={()=>void readCurrentDraft('compare')}>Carregar revisão atual</button>
      : <>
        <p role="status" tabIndex={-1} ref={revisionNotice}>Revisão {conflict.revision} disponível. Ao usá-la, você perderá as alterações desta aba. Baixe uma cópia antes de continuar.</p>
        <button type="button" className="button secondary" disabled={saving} onClick={()=>setConflict('stale')}>Manter cópia local</button>
        <button type="button" className="button" disabled={saving} onClick={()=>void readCurrentDraft('apply')}>Descartar alterações locais e usar esta revisão</button>
      </>}
  </section>}
  {error && <p className="systems-error" role="alert">{error}</p>}
  {!valid && <p className="systems-error" role="status">Corrija as fórmulas da ficha antes de salvar ou publicar.</p>}
  {notice && <p ref={loadedNotice} tabIndex={-1} role="status">{notice}</p>}
  {definition ? <fieldset disabled={!!conflict||recovery.pending||reviewing||publishing||!!impact||!!restore} className="sheet-editor-fieldset"><ProfessionalSheetBuilder systemId={systemId} key={systemId+':'+editorReset} definition={definition} onValidityChange={setValid} onChange={next=>{if(conflict||reviewing||publishing||impact||restore)return;localRevision.current++;setDefinition(next);setNotice('');}}/></fieldset> : !error && <BifrostLoading variant="panel" label="Carregando rascunho da ficha..." />}
  {historyOpen && <Modal open title="Histórico de versões" onClose={() => setHistoryOpen(false)}>
    {error && <p role="alert">{error}</p>}
    <ul className="admin-list">{versions.map(version => <li key={version.id}>
      <span>Versão {version.revision} · {new Date(version.created_at).toLocaleString('pt-BR')}{version.active ? ' · Atual' : ''}</span>
      <button type="button" disabled={saving || dirty || version.active}
        onClick={() => void reviewRestore(version.id)}>Restaurar versão {version.revision}</button>
    </li>)}</ul>
  </Modal>}
 {impact && <Modal open title={restore ? 'Restaurar versão da ficha' : 'Impacto da publicação'} busy={saving} onClose={closeImpact}>
   {error && <p role="alert">{error}</p>}
   {impact.compatible ? <>
     {restore ? <p>Esta ação cria uma nova publicação da versão selecionada e preserva todo o histórico e as respostas.</p>
       : <p>Os personagens existentes ({impact.existing_characters}) mantêm suas versões e respostas. A nova versão será usada por novos personagens.</p>}
     <button type="button" className="button primary" disabled={saving} onClick={()=>void publish(restore ?? undefined)}>
       {restore ? 'Confirmar restauração' : 'Confirmar publicação'}
     </button>
   </> : <>
     <p role="alert" tabIndex={-1} data-modal-autofocus ref={blockedNotice}>
       {restore ? 'Restauração bloqueada.' : 'Publicação bloqueada.'} O rascunho foi preservado. A versão publicada e as respostas não mudaram.
     </p>
     <ul>{Array.from(grouped, ([id,{key,reason,characters}])=>{
       const label=labels.get(key);
       return <li key={id}>
         <strong>{label ? label+' ('+key+')' : key}</strong> — {reasons[reason] ?? reason}
         {' · '}{characters.size} {characters.size===1 ? 'personagem' : 'personagens'}
       </li>;
     })}</ul>
     <p>{restore ? 'Escolha outra versão no histórico ou continue editando o rascunho.' : 'Corrija os campos indicados no rascunho e revise o impacto novamente.'}</p>
     <button type="button" className="button secondary" onClick={closeImpact}>Voltar ao rascunho</button>
   </>}
 </Modal>}
 </div>;
}
