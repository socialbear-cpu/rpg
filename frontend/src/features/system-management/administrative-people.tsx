'use client';
import {ManagementState} from './management-state';

import {useCallback,useEffect,useRef,useState} from 'react';
import {
 saveModeratorPermissions,getAdministrativeMembers,getAdministrativeActivity,changeAdministrativeMemberRole,changeAdministrativeMemberStatus,
 type AdministrativeMember,type AdministrativeActivity,type MemberStatus,
} from '../../api/system-administration';
import {Modal} from '../shell/modal';
import {CharacterEffectPanel,useCharacterEffects} from '../characters/character-effect-panel';
import { AdministrativeSheetFields } from '../characters/administrative-sheet-fields';
import {administrativeActionLabel} from './administrative-labels';
import {useAdministrativeResource,useAdministrativeSearch} from './use-administrative-resource';

const statusLabel:Record<MemberStatus,string>={active:'Ativo',suspended:'Suspenso',removed:'Removido'};
const grants = [
 ['edit','Editar nome e descrição'],
 ['order','Ordenar chats'],
 ['archive','Arquivar e restaurar chats'],
 ['remove','Remover jogadores dos chats'],
] as const;
const roleLabel={owner:'Owner',mod:'Mod',user:'User'};
type Confirmation={systemId:string;member:AdministrativeMember;label:string}&({kind:'status';value:MemberStatus}|{kind:'role';value:'mod'|'user'});
function date(value:string){return new Date(value).toLocaleDateString('pt-BR');}

export function AdministrativePeople({systemId}:{systemId:string}) {
 const [query,setQuery]=useState(''),[role,setRole]=useState<''|'owner'|'mod'|'user'>(''),[status,setStatus]=useState<''|MemberStatus>(''),[page,setPage]=useState(1);
 const search=useAdministrativeSearch(query.trim());
 const [confirmation,setConfirmation]=useState<Confirmation|null>(null);
 const [conditionTarget,setConditionTarget]=useState<{systemId:string;id:string;name:string}|null>(null);
 const [history,setHistory]=useState<{systemId:string;member:AdministrativeMember}|null>(null);
 const [activities,setActivities]=useState<AdministrativeActivity[]>([]),[historyLoading,setHistoryLoading]=useState(false),[historyError,setHistoryError]=useState('');
 const pending=useRef(false),mounted=useRef(false),currentSystem=useRef(systemId);
 currentSystem.current=systemId;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{setPage(1);setConfirmation(null);setHistory(null);setConditionTarget(null);},[systemId]);
 useEffect(()=>setPage(1),[search]);
 const load=useCallback(()=>getAdministrativeMembers(systemId,{query:search,page,page_size:20,...(role?{role}:{}),...(status?{member_status:status}:{})}),[systemId,search,page,role,status]);
 const resource=useAdministrativeResource(load,systemId);
 const selectedHistory=history?.systemId===systemId?history:null;
 useEffect(()=>{
  if(!selectedHistory)return;
  let active=true;setActivities([]);setHistoryLoading(true);setHistoryError('');
  void getAdministrativeActivity(systemId,selectedHistory.member.user_id).then(result=>{if(active)setActivities(result.activities);}).catch(reason=>{if(active)setHistoryError(reason instanceof Error?reason.message:'Não foi possível carregar o histórico.');}).finally(()=>{if(active)setHistoryLoading(false);});
  return()=>{active=false;};
 },[systemId,selectedHistory]);
 function ask(member:AdministrativeMember,kind:'status'|'role',value:MemberStatus|'mod'|'user',label:string){
  if(resource.busy||pending.current||member.role==='owner')return;
  if(kind==='status')setConfirmation({systemId,member,kind,value:value as MemberStatus,label});
  else setConfirmation({systemId,member,kind,value:value as 'mod'|'user',label});
 }
 async function confirm(){
  const action=confirmation;
  if(!action||action.systemId!==systemId||action.member.role==='owner'||pending.current)return;
  pending.current=true;
  try{
   const success=await resource.mutate(()=>action.kind==='status'?changeAdministrativeMemberStatus(systemId,action.member.user_id,action.value):changeAdministrativeMemberRole(systemId,action.member.user_id,action.value));
   if(success&&mounted.current&&currentSystem.current===action.systemId)setConfirmation(null);
  }finally{pending.current=false;}
 }
 const moderation=resource.data?.moderation;
 const total=resource.data?.total??0,pages=Math.max(1,Math.ceil(total/20));
 return <section className="admin-people" aria-label="Participantes do sistema">
  {moderation&&!resource.error&&<fieldset className="admin-form" disabled={resource.busy||resource.loading}>
   <legend>Permissões dos moderadores</legend>
   <p>Todos os moderadores já gerenciam vagas e acesso aos chats. Cada alteração vale imediatamente para todos neste sistema.</p>
   {grants.map(([id,label])=><label key={id}><input type="checkbox" checked={moderation.permissions.includes(id)}
    onChange={event=>{
     const permissions=event.target.checked?[...moderation.permissions,id]:moderation.permissions.filter(value=>value!==id);
     void resource.mutate(()=>saveModeratorPermissions(systemId,{permissions,revision:moderation.revision}));
    }}/>{label}</label>)}
   {!confirmation&&resource.mutationError&&<ManagementState error={resource.mutationError} onRetry={()=>{resource.clearMutationError();resource.refresh();}}/>}
  </fieldset>}
  <div className="admin-filters">
   <label>Buscar usuário ou personagem<input type="search" maxLength={80} value={query} onChange={event=>setQuery(event.target.value)}/></label>
   <label>Cargo<select aria-label="Cargo" value={role} onChange={event=>{setRole(event.target.value as typeof role);setPage(1);}}><option value="">Todos os cargos</option><option value="owner">Owner</option><option value="mod">Mod</option><option value="user">User</option></select></label>
   <label>Estado da participação<select aria-label="Estado da participação" value={status} onChange={event=>{setStatus(event.target.value as typeof status);setPage(1);}}><option value="">Todos os estados</option><option value="active">Ativo</option><option value="suspended">Suspenso</option><option value="removed">Removido</option></select></label>
  </div>
  {resource.loading&&<p role="status">Carregando pessoas…</p>}
  {resource.error&&<div role="alert"><p>{resource.error}</p><button type="button" onClick={resource.refresh}>Tentar novamente</button></div>}
  {!resource.loading&&!resource.error&&<>
   <p className="admin-results" aria-live="polite">{total} pessoa(s) encontrada(s)</p>
   <div className="admin-people-list">{resource.data?.members.map(member=><article className="admin-person" key={member.user_id}>
    <header className="admin-person-header"><span className="admin-person-avatar" aria-hidden="true">{Array.from(member.display_name.trim())[0]?.toLocaleUpperCase("pt-BR")}</span><div><h3>{member.display_name}</h3>{member.username&&<span>@{member.username}</span>}<span className="admin-badge">{roleLabel[member.role]}</span><span className="admin-badge">{statusLabel[member.status]}</span></div></header>
    <p>Participa desde <time dateTime={member.joined_at}>{date(member.joined_at)}</time></p>
    {member.characters.length?<ul className="admin-characters" aria-label={`Personagens de ${member.display_name}`}>{member.characters.map(character=><li key={character.id}>
      {character.name} <span>({character.status})</span>
      {character.status==='active'&&<button type="button" onClick={()=>setConditionTarget({systemId,id:character.id,name:character.name})}>Condições de {character.name}</button>}
    </li>)}</ul>:<p>Sem personagens neste sistema.</p>}
    <div className="admin-actions"><button type="button" disabled={resource.busy} onClick={()=>setHistory({systemId,member})}>Histórico</button>
     {member.role==='owner'?<span>Owner protegido</span>:<>
      {member.status==='active'&&<button type="button" disabled={resource.busy} onClick={()=>ask(member,'status','suspended','Suspender')}>Suspender</button>}
      {member.status!=='active'&&<button type="button" disabled={resource.busy} onClick={()=>ask(member,'status','active','Reativar')}>Reativar</button>}
      {member.status!=='removed'&&<button type="button" disabled={resource.busy} onClick={()=>ask(member,'status','removed','Remover')}>Remover</button>}
      <button type="button" disabled={resource.busy} onClick={()=>ask(member,'role',member.role==='mod'?'user':'mod',member.role==='mod'?'Tornar User':'Tornar Mod')}>{member.role==='mod'?'Tornar User':'Tornar Mod'}</button>
     </>}
    </div>
   </article>)}</div>
   {total===0&&<ManagementState empty="Nenhuma pessoa encontrada com estes filtros."/>}
   {(page > 1 || pages > 1) && <nav className="admin-pagination" aria-label="Paginação de pessoas"><button type="button" disabled={page<=1||resource.busy} onClick={()=>setPage(value=>value-1)}>Anterior</button><span>Página {page} de {pages}</span><button type="button" disabled={page>=pages||resource.busy} onClick={()=>setPage(value=>value+1)}>Próxima</button></nav>}
  </>}
  {confirmation?.systemId===systemId&&<Modal open title={`${confirmation.label} ${confirmation.member.display_name}`} busy={resource.busy} onClose={()=>{if(!pending.current)setConfirmation(null);}} actions={<><button type="button" disabled={resource.busy} onClick={()=>setConfirmation(null)}>Cancelar</button><button type="button" disabled={resource.busy} onClick={()=>void confirm()}>Confirmar</button></>}>
   <p>{confirmation.kind==='status'?'A mudança afeta a participação somente neste sistema. Personagens, inventários e histórico serão preservados. Direitos administrativos globais permanecem.':'O cargo será alterado somente neste sistema.'}</p>
   {resource.mutationError&&<p role="alert">{resource.mutationError}</p>}
  </Modal>}
  {selectedHistory&&<Modal open title={`Histórico de ${selectedHistory.member.display_name}`} onClose={()=>setHistory(null)} actions={<button type="button" onClick={()=>setHistory(null)}>Fechar histórico</button>}>
   {historyLoading&&<p role="status">Carregando histórico…</p>}{historyError&&<p role="alert">{historyError}</p>}
   {!historyLoading&&!historyError&&(activities.length?<ol className="admin-activity">{activities.map(activity=><li key={activity.id}><strong>{activity.actor_name}</strong>: {administrativeActionLabel(activity.action)} <time dateTime={activity.occurred_at}>{new Date(activity.occurred_at).toLocaleString('pt-BR')}</time></li>)}</ol>:<p>Nenhuma atividade registrada para esta pessoa.</p>)}
  </Modal>}
  {conditionTarget?.systemId===systemId&&<AdministrativeCharacterEffects key={conditionTarget.id} {...conditionTarget}
    onClose={()=>setConditionTarget(null)} />}
 </section>;
}

function AdministrativeCharacterEffects({systemId,id,name,onClose}: {systemId:string;id:string;name:string;onClose:()=>void}) {
 const effects=useCharacterEffects(systemId,id,true,false);
 return <Modal open title={`Condições de ${name}`} busy={effects.busy} onClose={onClose}>
  <AdministrativeSheetFields systemId={systemId} characterId={id} />
  <CharacterEffectPanel {...effects} />
 </Modal>;
}
