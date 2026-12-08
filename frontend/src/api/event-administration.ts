import type {EventAgenda,EventAgendaQuery,EventSaveInput,EventTimeInput,EventTimePreview,AdministrativeEvent,EventHistory} from '@rpg/contracts/http/event-administration';
export type * from '@rpg/contracts/http/event-administration';
import {authenticatedRequest,jsonRequest} from './client';
const path=(id:string,owner=false)=>`/api/v1/${owner?'owner/':''}game-systems/${encodeURIComponent(id)}/events`;
export function getEventAgenda(id:string,query:EventAgendaQuery){const params=new URLSearchParams();for(const[k,v]of Object.entries(query))if(v!==undefined&&v!=='')params.set(k,String(v));return authenticatedRequest<EventAgenda>(path(id)+'/agenda?'+params);}
export const getEventDetails=(id:string,event:string)=>authenticatedRequest<{event:AdministrativeEvent}>(path(id)+'/'+encodeURIComponent(event)+'/details');
export const saveAgendaEvent=(id:string,event:string|null,input:EventSaveInput)=>jsonRequest<{event:AdministrativeEvent}>(path(id,true)+(event?'/'+encodeURIComponent(event):'')+'/agenda',event?'PUT':'POST',input);
export const previewEventTime=(id:string,input:EventTimeInput)=>jsonRequest<EventTimePreview>(path(id,true)+'/time-preview','POST',input);
export const transitionEvent=(id:string,event:string,action:'start'|'finish'|'cancel'|'delete',expected_revision:number)=>jsonRequest<{event:AdministrativeEvent}>(path(id,true)+'/'+encodeURIComponent(event)+'/actions/'+action,'POST',{expected_revision});
export const getEventHistory=(id:string,event:string)=>authenticatedRequest<EventHistory>(path(id,true)+'/'+encodeURIComponent(event)+'/history');
