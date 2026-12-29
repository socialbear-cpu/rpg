'use client';
import {ApiError} from '../../api/client';

import { useTabRecovery } from '../system-management/tab-recovery';
import { useManagementDraft } from '../system-management/management-drafts-provider';
import { BifrostLoading } from '../loading/bifrost-loading';

import { useEffect, useRef, useState } from 'react';
import { type CharacterSheetDefinition } from '../../api';
import { isCharacterSheetDefinitionValid } from './sheet-model';
import {ProfessionalSheetBuilder} from './professional-sheet-builder';
import { creationIssue, milestoneIssue } from './sheet-rule-validation';
import {Modal} from '../shell/modal';
import {UiIcon} from '../shell/ui-icon';
import {getSheetRestoreImpact,getSheetDraft,saveSheetDraft,getSheetImpact,publishSheetDraft,getSheetVersions,restoreSheetVersion,type SheetImpact,type SheetVersions} from '../../api/sheets';
import { normalizeSingleVisualComposition } from '../character-sheet/composition';
import { sheetCreationFieldMissing } from '@rpg/contracts/sheet-views';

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

interface SystemSheetEditorProps {
  systemId: string;
  systemName: string;
  onCancel?: () => void;
  onSaved?: () => void;
}

export function SystemSheetEditor({systemId,systemName,onCancel,onSaved}:SystemSheetEditorProps){
 const [historyOpen, setHistoryOpen] = useState(false);
 const [editorReset,setEditorReset]=useState(0),[reviewing,setReviewing]=useState(false),[publishing,setPublishing]=useState(false);
 const reviewedRevision=useRef<number|null>(null),savedSnapshot=useRef<CharacterSheetDefinition|null>(null);
 const [definition,setDefinition]=useState<CharacterSheetDefinition|null>(null),[baseline,setBaseline]=useState(''),[editorialRevision,setEditorialRevision]=useState(1),[error,setError]=useState(''),[notice,setNotice]=useState(''),[saving,setSaving]=useState(false),[impact,setImpact]=useState<SheetImpact|null>(null),[versions,setVersions]=useState<SheetVersions['versions']>([]),[restore,setRestore]=useState<string|null>(null),[valid,setValid]=useState(true);
 const generation=useRef(0),localRevision=useRef(0),serverRevision=useRef(1),pending=useRef(false);
 const dirty=!!definition&&(JSON.stringify(definition)!==baseline||!valid);
 useEffect(()=>{let cancelled=false;generation.current++;pending.current=false;setSaving(false);setReviewing(false);setPublishing(false);setDefinition(null);setError('');setNotice('');setBaseline('');setVersions([]);setHistoryOpen(false);setImpact(null);setRestore(null);setValid(true);void getSheetDraft(systemId).then(value=>{if(cancelled)return;serverRevision.current=value.revision;setEditorialRevision(value.revision);savedSnapshot.current=value.definition;setDefinition(value.definition);setBaseline(JSON.stringify(value.definition));}).catch(e=>{if(!cancelled)setError(e instanceof Error?e.message:'Não foi possível carregar o rascunho.');});return()=>{cancelled=true;generation.current++;};},[systemId]);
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
   });
 useManagementDraft('sheet',{dirty,saving,save,discard:()=>{recovery.clear();if(baseline){setDefinition(JSON.parse(baseline));localRevision.current++;setValid(true);setEditorReset(n=>n+1);setNotice('Rascunho local descartado.');}}});
 async function save():Promise<boolean>{
  if(pending.current||!definition)return false;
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
  if(!valid||!isCharacterSheetDefinitionValid(normalized)){setError(getImageValidationError(normalized)??'Confira campos, valores iniciais, referências e fórmulas antes de salvar.');return false;}
  const current=generation.current,local=localRevision.current;pending.current=true;setSaving(true);setError('');
  try{const result=await saveSheetDraft(systemId,normalized,serverRevision.current);if(current!==generation.current)return false;serverRevision.current=result.revision;setEditorialRevision(result.revision);savedSnapshot.current=result.definition;setBaseline(JSON.stringify(result.definition));if(local===localRevision.current){recovery.clear();setDefinition(result.definition);}setNotice('Rascunho salvo. A ficha publicada continua disponível aos jogadores.');return local===localRevision.current;}catch(e){if(current===generation.current)setError(e instanceof Error?e.message:'Não foi possível salvar o rascunho.');return false;}finally{if(current===generation.current){pending.current=false;setSaving(false);}}
 }
 async function review(){if(!definition||!valid)return;if(dirty&&!await save())return;const current=generation.current,local=localRevision.current;setReviewing(true);setSaving(true);setError('');try{const result=await getSheetImpact(systemId,savedSnapshot.current??definition);if(current===generation.current&&local===localRevision.current){reviewedRevision.current=local;setImpact(result);}}catch(e){if(current===generation.current)setError(e instanceof Error?e.message:'Não foi possível verificar o impacto.');}finally{if(current===generation.current){setSaving(false);setReviewing(false);}}}
 async function publish(version?:string){if(pending.current)return;if(!version&&(reviewedRevision.current!==localRevision.current||dirty)){setError('A ficha foi alterada. Revise o impacto novamente.');setImpact(null);return;}const current=generation.current;pending.current=true;setPublishing(true);setSaving(true);setError('');try{const result=version?await restoreSheetVersion(systemId,version,serverRevision.current):await publishSheetDraft(systemId,serverRevision.current);if(current!==generation.current)return;serverRevision.current=result.revision;setEditorialRevision(result.revision);savedSnapshot.current=result.definition;setDefinition(result.definition);setBaseline(JSON.stringify(result.definition));setImpact(null);setRestore(null);setEditorReset(n=>n+1);setNotice('Nova versão publicada. Personagens existentes mantêm sua versão e respostas.');onSaved?.();await history();}catch(e){if(current===generation.current){setError(e instanceof Error?e.message:'Não foi possível publicar.');const details=e instanceof ApiError?e.details:null;if(details&&typeof details==='object'&&'impact' in details){setImpact(details.impact as SheetImpact);setRestore(null);}}}finally{if(current===generation.current){pending.current=false;setPublishing(false);setSaving(false);}}}
 async function reviewRestore(version:string){if(dirty||pending.current)return;setReviewing(true);setSaving(true);setError('');const current=generation.current;try{const result=await getSheetRestoreImpact(systemId,version);if(current===generation.current){setHistoryOpen(false);setRestore(version);setImpact(result);}}catch(e){if(current===generation.current)setError(e instanceof Error?e.message:'Não foi possível conferir a versão.');}finally{if(current===generation.current){setReviewing(false);setSaving(false);}}}
 async function history(){const current=generation.current;try{const result=await getSheetVersions(systemId);if(current===generation.current)setVersions(result.versions);}catch(e){if(current===generation.current)setError(e instanceof Error?e.message:'Não foi possível carregar o histórico.');}}
 const reasons:Record<string,string>={used_field_removed:'Campo respondido removido',used_type_changed:'Tipo de campo respondido alterado',used_option_removed:'Opção utilizada removida',used_control_changed:'Controle de campo respondido alterado',required_without_default:'Novo campo obrigatório sem valor inicial'};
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
      <button type="button" disabled={saving || recovery.pending} title="Histórico de versões" aria-label="Histórico de versões"
        onClick={() => { setHistoryOpen(true); void history(); }}><UiIcon name="clock" /></button>
      <button className="button" type="button" disabled={saving || !valid || recovery.pending} onClick={() => void save()}>Salvar rascunho</button>
      <button className="button primary" type="button" disabled={saving || !valid || recovery.pending} onClick={() => void review()}>Revisar e publicar</button>
    </div>}
  </header>
  {error && <p className="systems-error" role="alert">{error}</p>}
  {!valid && <p className="systems-error" role="status">Corrija as fórmulas da ficha antes de salvar ou publicar.</p>}
  {notice && <p role="status">{notice}</p>}
  {definition ? <fieldset disabled={recovery.pending||reviewing||publishing||!!impact||!!restore} className="sheet-editor-fieldset"><ProfessionalSheetBuilder systemId={systemId} key={systemId+':'+editorReset} definition={definition} onValidityChange={setValid} onChange={next=>{if(reviewing||publishing||impact||restore)return;localRevision.current++;setDefinition(next);setNotice('');}}/></fieldset> : !error && <BifrostLoading variant="panel" label="Carregando rascunho da ficha..." />}
  {historyOpen && <Modal open title="Histórico de versões" onClose={() => setHistoryOpen(false)}>
    {error && <p role="alert">{error}</p>}
    <ul className="admin-list">{versions.map(version => <li key={version.id}>
      <span>Versão {version.revision} · {new Date(version.created_at).toLocaleString('pt-BR')}{version.active ? ' · Atual' : ''}</span>
      <button type="button" disabled={saving || dirty || version.active}
        onClick={() => void reviewRestore(version.id)}>Restaurar versão {version.revision}</button>
    </li>)}</ul>
  </Modal>}
 {impact&&!restore&&<Modal open title="Impacto da publicação" busy={saving} onClose={()=>setImpact(null)}>{error&&<p role="alert">{error}</p>}<p>{impact.existing_characters} personagens existentes manterão suas versões e respostas.</p>{impact.compatible?<><p>A nova versão será usada por novos personagens. Nenhuma resposta existente será migrada.</p><button className="button primary" disabled={saving} onClick={()=>void publish()}>Confirmar publicação</button></>:<><p role="alert">Publicação bloqueada. Estas alterações exigem uma migração de respostas aprovada separadamente.</p><ul>{impact.issues.map((issue,index)=><li key={index}>{issue.key}: {reasons[issue.reason]??issue.reason}</li>)}</ul></>}</Modal>}
 {restore&&<Modal open title="Restaurar versão da ficha" busy={saving} onClose={()=>{setRestore(null);setImpact(null);}}><p>Esta ação cria uma nova publicação da versão selecionada e preserva todo o histórico e as respostas. Alterações incompatíveis serão bloqueadas.</p>{impact?.compatible?<button className="button primary" disabled={saving} onClick={()=>void publish(restore)}>Confirmar restauração</button>:<><p role="alert">Restauração bloqueada. Revise os campos afetados:</p><ul>{impact?.issues.map((issue,index)=><li key={index}>{issue.key}: {reasons[issue.reason]??issue.reason}</li>)}</ul></>}{error&&<p role="alert">{error}</p>}</Modal>}
 </div>;
}
