'use client';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {getAdministrativeLocation,getAdministrativeMembers,saveAdministrativeLocation,changeAdministrativeLocationStatus,removeAdministrativeParticipant,uploadLocalityImage,deleteLocalityImage,localityImageFileError,type AdministrativeLocationInput,type AdministrativeLocationDetail} from '../../api/system-administration';
import {useAdministrativeResource} from './use-administrative-resource';
import {useManagementDraft,useManagementDrafts} from './management-drafts-provider';
import { EditorLoadingPanel, ManagementEditorPanel } from './management-editor-panel';

import {LocalityImage} from '../system-lobby/locality-image';
import {locationKinds as kinds} from './administrative-labels';
const actions=[['view','Visualizar'],['enter','Entrar'],['write','Escrever / falar']] as const;
const roles=[['owner','Owner'],['mod','Mod'],['user','User']] as const;
const empty:AdministrativeLocationInput={name:'',description:null,kind:'locality',featured:false,sort_order:0,is_visible:true,image_path:null,max_players:null,roles:roles.map(([role])=>({role,view:true,enter:true,write:true})),users:[]};
function inputFrom(detail:AdministrativeLocationDetail):AdministrativeLocationInput{const l=detail.location;return{name:l.name,description:l.description,kind:l.kind,featured:l.featured,sort_order:l.sort_order,is_visible:l.is_visible,image_path:l.image_path,max_players:detail.settings.max_players,roles:detail.settings.roles,users:detail.settings.users};}

type Delegation = { permissions?: import('../../api/system-administration').ModeratorPermissions['permissions'] };
export function AdministrativeLocalityEditor(props:Delegation & {systemId:string;roomId:string|null;canOrganize:boolean;onSaved:()=>void;onClose:()=>void}){
 const load=useCallback(async()=>{
  if(props.roomId){const detail=await getAdministrativeLocation(props.systemId,props.roomId);return{detail,members:detail.members};}
  const members:AdministrativeLocationDetail['members']=[];let page=1,total=0;
  do{const result=await getAdministrativeMembers(props.systemId,{page:page++,page_size:100,member_status:'active'});members.push(...result.members);total=result.total;if(!result.members.length&&members.length<total)throw Error('A lista de pessoas mudou. Tente novamente.');}while(members.length<total);
  return{detail:null,members};
 },[props.systemId,props.roomId]);
 const resource=useAdministrativeResource(load);
 return resource.loading||resource.error?<EditorLoadingPanel title="Carregar chat" error={resource.error} retry={resource.refresh} onClose={props.onClose}/>:<LocalityForm {...props} detail={resource.data?.detail??null} members={resource.data?.members??[]} />;
}
function LocalityForm({systemId,roomId,canOrganize,onSaved,onClose,detail,members,permissions=[]}:Delegation & {systemId:string;roomId:string|null;canOrganize:boolean;onSaved:()=>void;onClose:()=>void;detail:AdministrativeLocationDetail|null;members:AdministrativeLocationDetail['members']}){
 const edit=canOrganize||permissions.includes('edit');
 const archive=canOrganize||permissions.includes('archive');
 const remove=canOrganize||permissions.includes('remove');
 const initial=useRef(detail?inputFrom(detail):empty),[input,setInput]=useState(initial.current),[baseline,setBaseline]=useState(JSON.stringify(initial.current));
 const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [confirmation,setConfirmation]=useState<{action:'archive'|'restore'|'delete'|'remove';userId?:string;name?:string}|null>(null);
 const id=useRef(roomId),pending=useRef(false),mounted=useRef(true),drafts=useManagementDrafts();
 const [participants,setParticipants]=useState(() => (detail?.participants??[]).filter(person=>canOrganize||members.some(m=>m.user_id===person.user_id&&m.role==='user'))),[status,setStatus]=useState(detail?.location.status??'active');
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{if(!file){setPreview(null);return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
 const dirty=JSON.stringify(input)!==baseline||file!==null;
 function update<K extends keyof AdministrativeLocationInput>(key:K,value:AdministrativeLocationInput[K]){setInput(old=>({...old,[key]:value}));}
 async function save(event?:FormEvent){event?.preventDefault();if(pending.current)return false;
  if(!input.name.trim()||input.name.trim().length>80||input.description&&input.description.length>2000||!Number.isInteger(input.sort_order)||input.sort_order<0||input.max_players!==null&&(!Number.isInteger(input.max_players)||input.max_players<1||input.max_players>2147483647)){setError('Confira o nome, a ordem e o limite de jogadores.');return false;}
  pending.current=true;setBusy(true);setError('');setNotice('');let uploaded:string|null=null;
  try{let next={...input,name:input.name.trim(),description:input.description?.trim()||null};
   if(!id.current){const created=await saveAdministrativeLocation(systemId,null,next);if(!created.location_id)throw Error('Não foi possível identificar o chat criado.');id.current=created.location_id;onSaved();if(!file){initial.current=next;setBaseline(JSON.stringify(next));onClose();return true;}}
   if(file){uploaded=await uploadLocalityImage(systemId,id.current!,file);next={...next,image_path:uploaded};}
   await saveAdministrativeLocation(systemId,id.current!,next);
   const previous=initial.current.image_path;initial.current=next;
   if(mounted.current){setInput(next);setBaseline(JSON.stringify(next));setFile(null);setNotice('Chat salvo.');}onSaved();
   if(!roomId)onClose();
   if(previous&&previous!==next.image_path)void deleteLocalityImage(previous).catch(()=>{if(mounted.current)setNotice('Chat salvo. A imagem anterior poderá ser removida mais tarde.');});
   return true;
   }catch(e){
   if(uploaded&&id.current){
    // A lost HTTP response can follow a committed transaction. Keep the object
    // unless an authorized read proves that the room does not reference it.
    try{const committed=await getAdministrativeLocation(systemId,id.current);
     if(committed.location.image_path===uploaded){const saved=inputFrom(committed);initial.current=saved;if(mounted.current){setInput(saved);setBaseline(JSON.stringify(saved));setFile(null);setNotice('Chat salvo.');}onSaved();if(!roomId)onClose();return true;}
     await deleteLocalityImage(uploaded);
    }catch{if(mounted.current){setInput(current=>({...current,image_path:uploaded}));setFile(null);}}
   }
   if(mounted.current)setError((e instanceof Error?e.message:'Não foi possível salvar.')+(!roomId&&id.current?' O chat já foi criado; tente novamente para concluir a edição.':''));return false;}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 }
 const draftId='locality-editor-'+(roomId??'new');
 useManagementDraft(draftId,{dirty,saving:busy,save,discard:()=>{setInput(initial.current);setFile(null);}});
 function close(){if(pending.current)return;const proceed=()=>{if(id.current&&!roomId)onSaved();onClose();};if(drafts)drafts.requestNavigation(proceed,[draftId]);else proceed();}
 function requestAction(action:NonNullable<typeof confirmation>){const proceed=()=>setConfirmation(action);if(drafts)drafts.requestNavigation(proceed,[draftId]);else if(!dirty)proceed();else setError('Salve as alterações antes de administrar este chat.');}
 async function confirm(){if(pending.current||!confirmation||!id.current)return;if(dirty){setConfirmation(null);setError('Salve ou descarte as alterações antes de confirmar.');return;}pending.current=true;setBusy(true);setError('');try{if(confirmation.action==='remove'){await removeAdministrativeParticipant(systemId,id.current,confirmation.userId!);setParticipants(current=>current.filter(p=>p.user_id!==confirmation.userId));}else{await changeAdministrativeLocationStatus(systemId,id.current,confirmation.action);if(confirmation.action==='delete'){if(input.image_path)void deleteLocalityImage(input.image_path).catch(()=>{});onSaved();onClose();return;}setStatus(confirmation.action==='archive'?'archived':'active');}setConfirmation(null);setNotice('Administração atualizada.');onSaved();}catch(e){setError(e instanceof Error?e.message:'Não foi possível concluir.');}finally{pending.current=false;if(mounted.current)setBusy(false);}}
 return <ManagementEditorPanel error={error} title={roomId?'Editar chat':'Criar chat'} onClose={confirmation ? () => setConfirmation(null) : close} busy={busy}>
  <form onSubmit={e=>void save(e)} className="admin-form">
   {edit&&<fieldset disabled={busy||Boolean(confirmation)}><legend>Geral</legend><label>Nome<input name="name" required maxLength={80} value={input.name} onChange={e=>update('name',e.target.value)}/></label><label>Descrição<textarea maxLength={2000} value={input.description??''} onChange={e=>update('description',e.target.value||null)}/></label>{canOrganize&&<label>Tipo<select aria-label="Tipo" value={input.kind} onChange={e=>update('kind',e.target.value as typeof input.kind)}>{Object.entries(kinds).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}</fieldset>}
   <fieldset disabled={busy||Boolean(confirmation)}><legend>Acesso</legend><label>Máximo de jogadores<input type="number" min={1} max={2147483647} step={1} value={input.max_players??''} onChange={e=>update('max_players',e.target.value===''?null:Number(e.target.value))}/></label><small>Vazio permite jogadores sem limite. Cada pessoa ocupa uma vaga.</small>
    <fieldset><legend>Permissões por cargo</legend>{roles.map(([role,label])=><fieldset key={role} className="admin-permission"><legend>{label}</legend>{actions.map(([action,text])=><label key={action}><input type="checkbox" checked={input.roles.find(r=>r.role===role)?.[action]??false} onChange={e=>update('roles',[...input.roles.filter(r=>r.role!==role),{role,view:false,enter:false,write:false,...input.roles.find(r=>r.role===role),[action]:e.target.checked}])}/>{text}</label>)}</fieldset>)}</fieldset>
    <details><summary>Exceções por pessoa</summary><p>A exceção individual prevalece sobre o cargo.</p>{members.map(member=><fieldset className="admin-permission" key={member.user_id}><legend>{member.display_name}</legend>{actions.map(([action,label])=>{const value=input.users.find(u=>u.user_id===member.user_id)?.[action];return <label key={action}>{label}<select value={value==null?'inherit':value?'allow':'deny'} onChange={e=>{const rule={user_id:member.user_id,view:null,enter:null,write:null,...input.users.find(u=>u.user_id===member.user_id),[action]:e.target.value==='inherit'?null:e.target.value==='allow'};update('users',[...input.users.filter(u=>u.user_id!==member.user_id),rule].filter(u=>u.view!==null||u.enter!==null||u.write!==null));}}><option value="inherit">Herdar</option><option value="allow">Permitir</option><option value="deny">Negar</option></select></label>;})}</fieldset>)}</details>
   </fieldset>
   {canOrganize&&<fieldset disabled={busy||Boolean(confirmation)}><legend>Organização e imagem</legend><label><input type="checkbox" checked={input.is_visible} onChange={e=>update('is_visible',e.target.checked)}/>Visível no saguão</label><label><input type="checkbox" checked={input.featured} onChange={e=>update('featured',e.target.checked)}/>Em destaque</label><label>Ordem<input type="number" min={0} step={1} value={input.sort_order} onChange={e=>update('sort_order',Number(e.target.value))}/></label>
    {preview?<img className="admin-preview-image" src={preview} alt="Prévia da imagem"/>:input.image_path&&id.current?<LocalityImage key={input.image_path} systemId={systemId} roomId={id.current} alt="Imagem do chat" className="admin-preview-image"/>:null}
    <label>Imagem do chat<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const selected=e.target.files?.[0]??null;const message=selected?localityImageFileError(selected):null;if(message){setError(message);e.target.value='';return;}setFile(selected);}}/></label><small>JPEG, PNG ou WebP até 5 MB. A imagem segue o acesso do chat.</small>{(input.image_path||file)&&<button type="button" onClick={()=>{setFile(null);update('image_path',null);}}>Remover imagem</button>}
   </fieldset>}
   {notice&&<p role="status">{notice}</p>}<button type="submit" disabled={busy||Boolean(confirmation)}>{busy?'Salvando…':'Salvar chat'}</button>
  </form>
  {roomId&&(archive||remove)&&<section className="admin-panel"><h3>Administração</h3>{remove&&<><h4>Participantes</h4>{participants.length?participants.map(person=><div className="admin-person" key={person.user_id}><span>{person.display_name} · {person.characters.map(c=>c.name).join(', ')}</span><button disabled={busy} onClick={()=>requestAction({action:'remove',userId:person.user_id,name:person.display_name})}>Remover participante {person.display_name}</button></div>):<p>Nenhum participante neste chat.</p>}</>}<div className="admin-actions">{archive&&<button disabled={busy} onClick={()=>requestAction({action:status==='archived'?'restore':'archive'})}>{status==='archived'?'Restaurar chat':'Arquivar chat'}</button>}{canOrganize&&<button disabled={busy} onClick={()=>requestAction({action:'delete'})}>Excluir chat</button>}</div>{archive&&<p>Arquivar preserva o histórico.{canOrganize&&' A exclusão só é permitida sem histórico ou vínculos que seriam apagados.'}</p>}</section>}
  {confirmation&&<section role="alertdialog" aria-label="Confirmar administração" className="admin-confirmation"><h3>Confirmar {confirmation.action==='remove'?'remoção de participante':confirmation.action==='delete'?'exclusão':confirmation.action==='archive'?'arquivamento':'restauração'}?</h3><p>{confirmation.action==='delete'?'Esta ação exclui o chat.':confirmation.action==='remove'?`Remover ${confirmation.name} preserva seus personagens e histórico.`:'O histórico será preservado.'}</p><button disabled={busy} onClick={()=>void confirm()}>Confirmar ação</button><button autoFocus disabled={busy} onClick={()=>setConfirmation(null)}>Cancelar ação</button></section>}
 </ManagementEditorPanel>;
}
