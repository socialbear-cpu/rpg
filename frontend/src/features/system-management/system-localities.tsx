'use client';
import { EditorList } from './management-editor-panel';
import {useCallback,useRef,useState} from 'react';
import {getAdministrativeLocations,reorderAdministrativeLocations,type AdministrativeListQuery,type AdministrativeLocation} from '../../api/system-administration';
import {useAdministrativeResource,useAdministrativeSearch} from './use-administrative-resource';
import {useManagementDraft,useManagementDrafts} from './management-drafts-provider';
import {ManagementState} from './management-state';
import {AdministrativeLocalityEditor} from './administrative-locality-editor';
import {LocalityNavigationEditor} from './locality-navigation-editor';
import {ChatCommands} from '../chats/chat-commands';
import {LocalityImage} from '../system-lobby/locality-image';
import {locationKinds} from './administrative-labels';

export function SystemLocalities({systemId,isOwner=false,allowOrganization=true,mapSelected=false,onExitMap,onMapAccessLost}:{onMapAccessLost:()=>void;mapSelected?:boolean;onExitMap?:()=>void;systemId:string;isOwner?:boolean;allowOrganization?:boolean}){
 const [query,setQuery]=useState(''),[kind,setKind]=useState<AdministrativeListQuery['kind']>(),[status,setStatus]=useState<AdministrativeListQuery['location_status']>(),[availability,setAvailability]=useState<AdministrativeListQuery['availability']>(),[page,setPage]=useState(1);
 const search=useAdministrativeSearch(query),drafts=useManagementDrafts();
 const load=useCallback(()=>getAdministrativeLocations(systemId,{query:search,kind,location_status:status,availability,page,page_size:20}),[systemId,search,kind,status,availability,page]);
 const resource=useAdministrativeResource(load);
 const permissions=resource.data?.moderation?.permissions;
 const [commands,setCommands]=useState<AdministrativeLocation|null>(null);
 const [mapOpen,setMapOpen]=useState(false);
 const [editor,setEditor]=useState<{id:string|null}|null>(null),[ordering,setOrdering]=useState(false),[order,setOrder]=useState<AdministrativeLocation[]>([]),[original,setOriginal]=useState<string[]>([]),[orderBusy,setOrderBusy]=useState(false),[orderError,setOrderError]=useState('');
 const pending=useRef(false),dragged=useRef<string|null>(null);
 async function saveOrder(){if(pending.current)return false;pending.current=true;setOrderBusy(true);setOrderError('');try{await reorderAdministrativeLocations(systemId,order.map(r=>r.id));setOriginal(order.map(r=>r.id));setOrdering(false);resource.refresh();return true;}catch(e){setOrderError(e instanceof Error?e.message:'Não foi possível salvar a ordem.');return false;}finally{pending.current=false;setOrderBusy(false);}}
 const dirty=ordering&&JSON.stringify(order.map(r=>r.id))!==JSON.stringify(original);
 useManagementDraft('locations-order',{dirty,saving:orderBusy,save:saveOrder,discard:()=>{setOrdering(false);setOrder([]);}});
 function navigate(action:()=>void){if(drafts)drafts.requestNavigation(action,['locations-order']);else action();}
 async function organize(){if(pending.current)return;pending.current=true;setOrderBusy(true);setOrderError('');try{const all:AdministrativeLocation[]=[];let next=1,total=0;do{const result=await getAdministrativeLocations(systemId,{page:next++,page_size:100});all.push(...result.locations);total=result.total;if(!result.locations.length&&all.length<total)throw Error('A lista mudou. Recarregue antes de ordenar.');}while(all.length<total);setOrder(all);setOriginal(all.map(r=>r.id));setOrdering(true);}catch(e){setOrderError(e instanceof Error?e.message:'Não foi possível carregar a ordem.');}finally{pending.current=false;setOrderBusy(false);}}
 function move(id:string,target:number){setOrder(current=>{const from=current.findIndex(r=>r.id===id);if(from<0||target<0||target>=current.length)return current;const next=current.slice(),[room]=next.splice(from,1);next.splice(target,0,room!);return next;});}
 const rooms=ordering?order:resource.loading||resource.error?[]:resource.data?.locations??[];
 return <div className="admin-localities">
  <EditorList editing={!!editor || (allowOrganization && !!(mapOpen || mapSelected))}>
  {!resource.loading&&!resource.error&&<div className="admin-toolbar">
   {allowOrganization&&<button className="button primary" disabled={orderBusy} onClick={()=>navigate(()=>setEditor({id:null}))}>Criar chat</button>}
   {(allowOrganization||permissions?.includes('order'))&&<button className="button secondary" disabled={orderBusy||ordering} onClick={()=>void organize()}>Organizar ordem</button>}
   {allowOrganization&&<button className="button secondary" disabled={orderBusy||ordering} onClick={()=>setMapOpen(true)}>Editar mapa</button>}
  </div>}
  {!ordering&&<div className="admin-filters"><label>Buscar chat<input type="search" maxLength={80} value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></label><label>Tipo<select aria-label="Tipo" value={kind??''} onChange={e=>{setKind(e.target.value as typeof kind||undefined);setPage(1);}}><option value="">Todos</option>{Object.entries(locationKinds).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>Situação<select aria-label="Situação" value={status??''} onChange={e=>{setStatus(e.target.value as typeof status||undefined);setPage(1);}}><option value="">Todas</option><option value="active">Ativas</option><option value="archived">Arquivadas</option></select></label><label>Vagas<select aria-label="Vagas" value={availability??''} onChange={e=>{setAvailability(e.target.value as typeof availability||undefined);setPage(1);}}><option value="">Todas</option><option value="available">Disponíveis</option><option value="full">Lotadas</option></select></label></div>}
  <ManagementState loading={!ordering&&resource.loading} error={orderError||resource.error} onRetry={resource.refresh}/>
  {ordering&&<><p>Arraste os espaços ou use os botões para alterar a ordem completa do saguão.</p><div className="admin-toolbar"><button disabled={orderBusy||!dirty} onClick={()=>void saveOrder()}>Salvar ordem</button><button disabled={orderBusy} onClick={()=>navigate(()=>setOrdering(false))}>Cancelar ordenação</button></div></>}
  <ul className={ordering ? "admin-list" : "admin-list management-catalog locality-catalog"}>{rooms.map((room,index)=><li key={room.id} draggable={ordering&&!orderBusy} onDragStart={e=>{dragged.current=room.id;e.dataTransfer.setData('text/plain',room.id);}} onDragOver={e=>{if(ordering)e.preventDefault();}} onDrop={e=>{e.preventDefault();if(ordering&&dragged.current)move(dragged.current,index);dragged.current=null;}}>
   {room.image_path&&<LocalityImage systemId={systemId} roomId={room.id} alt="" className="admin-locality-image"/>}<div className="admin-list-identity"><strong>{room.name}</strong><p>{locationKinds[room.kind]} · {room.player_count} / {room.max_players??'sem limite'} jogadores</p><small>{room.status==='archived'?'Arquivada':room.is_visible?'Visível no saguão':'Oculta no saguão'}{room.featured?' · Em destaque':''}</small></div>
   {ordering?<div className="admin-actions"><button disabled={orderBusy||index===0} aria-label={`Mover ${room.name} para cima`} onClick={()=>move(room.id,index-1)}>↑</button><button disabled={orderBusy||index===rooms.length-1} aria-label={`Mover ${room.name} para baixo`} onClick={()=>move(room.id,index+1)}>↓</button></div>:<button className="button secondary" onClick={()=>setEditor({id:room.id})}>Editar {room.name}</button>}
   {!ordering&&isOwner&&room.kind==='locality'&&room.status==='active'&&<button className="button secondary" onClick={()=>setCommands(room)}>Comandos de {room.name}</button>}
  </li>)}</ul>
  {!ordering&&!resource.loading&&!resource.error&&<><ManagementState empty={!rooms.length?'Nenhum chat encontrado.':undefined}/>{(page > 1 || (resource.data?.total ?? 0) > 20) && <div className="admin-pagination"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Anterior</button><span>Página {page} · {resource.data?.total??0} chats</span><button disabled={page*20>=(resource.data?.total??0)} onClick={()=>setPage(p=>p+1)}>Próxima</button></div>}</>}
  </EditorList>
  {commands&&<ChatCommands chatId={commands.id} title={commands.name} onClose={()=>setCommands(null)}/>}
  {allowOrganization&&(mapOpen||mapSelected)&&<LocalityNavigationEditor onAccessLost={onMapAccessLost} onRoomsChanged={resource.refresh} systemId={systemId} onClose={()=>{setMapOpen(false);if(mapSelected)onExitMap?.();}}/>}
  {editor&&<AdministrativeLocalityEditor key={editor.id??'new'} systemId={systemId} roomId={editor.id} permissions={permissions} canOrganize={allowOrganization} onSaved={resource.refresh} onClose={()=>setEditor(null)}/>}
 </div>;
}
