import type {AdministrativeActivityPage,AdministrativeListQuery,AdministrativeLocationDetail,AdministrativeLocationInput,AdministrativeLocationPage,AdministrativeMemberPage,AdministrativeMutation,AdministrativeOverview,MemberStatus} from '@rpg/contracts/http/system-administration';
export type * from '@rpg/contracts/http/system-administration';
import {authenticatedRequest,jsonRequest} from './client';
import {config} from '../config';
import {getValidAccessToken} from '../supabase-auth';

const base=(systemId:string)=>`/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/administration`;
function queryString(query:AdministrativeListQuery){const params=new URLSearchParams();for(const[key,value]of Object.entries(query))if(value!==undefined&&value!=='')params.set(key,String(value));const text=params.toString();return text?'?'+text:'';}
export function getAdministrativeOverview(systemId:string){return authenticatedRequest<AdministrativeOverview>(base(systemId)+'/overview');}
export function getAdministrativeMembers(systemId:string,query:AdministrativeListQuery={}){return authenticatedRequest<AdministrativeMemberPage>(base(systemId)+'/members'+queryString(query));}
export function getAdministrativeLocations(systemId:string,query:AdministrativeListQuery={}){return authenticatedRequest<AdministrativeLocationPage>(base(systemId)+'/locations'+queryString(query));}
export function getAdministrativeLocation(systemId:string,roomId:string){return authenticatedRequest<AdministrativeLocationDetail>(base(systemId)+'/locations/'+encodeURIComponent(roomId));}
export function getAdministrativeActivity(systemId:string,userId?:string){return authenticatedRequest<AdministrativeActivityPage>(base(systemId)+'/activity'+(userId?'?user_id='+encodeURIComponent(userId):''));}
export function saveAdministrativeLocation(systemId:string,roomId:string|null,input:AdministrativeLocationInput){return jsonRequest<AdministrativeMutation>(base(systemId)+'/locations'+(roomId?'/'+encodeURIComponent(roomId):''),roomId?'PUT':'POST',input);}
export function reorderAdministrativeLocations(systemId:string,ids:string[]){return jsonRequest<AdministrativeMutation>(base(systemId)+'/locations/order','PUT',{ids});}
export function changeAdministrativeLocationStatus(systemId:string,roomId:string,action:'archive'|'restore'|'delete'){return jsonRequest<AdministrativeMutation>(base(systemId)+'/locations/'+encodeURIComponent(roomId)+'/'+action,'POST',{});}
export function removeAdministrativeParticipant(systemId:string,roomId:string,userId:string){return jsonRequest<AdministrativeMutation>(base(systemId)+'/locations/'+encodeURIComponent(roomId)+'/participants/remove','POST',{user_id:userId});}
export function changeAdministrativeMemberStatus(systemId:string,userId:string,status:MemberStatus){return jsonRequest<AdministrativeMutation>(base(systemId)+'/members/'+encodeURIComponent(userId)+'/status','PUT',{status});}
export function changeAdministrativeMemberRole(systemId:string,userId:string,role:'mod'|'user'){return jsonRequest<AdministrativeMutation>(base(systemId)+'/members/'+encodeURIComponent(userId)+'/role','PUT',{role});}
export function getLocalityImageUrl(systemId:string,roomId:string){return authenticatedRequest<{url:string|null}>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/localities/${encodeURIComponent(roomId)}/image`);}

export function localityImageFileError(file:File):string|null{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size===0||file.size>5*1024*1024)return 'Escolha uma imagem JPEG, PNG ou WebP de até 5 MB.';
  return null;
}
export async function uploadLocalityImage(systemId:string,roomId:string,file:File){
  const error=localityImageFileError(file);if(error)throw new Error(error);
  if(!/^[0-9a-f-]{36}$/i.test(systemId)||!/^[0-9a-f-]{36}$/i.test(roomId))throw new Error('Localidade inválida.');
  const token=await getValidAccessToken();if(!token)throw new Error('Entre na sua conta antes de enviar a imagem.');
  const extension:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
  const path=`${systemId}/${roomId}/${crypto.randomUUID()}.${extension[file.type]}`;
  const response=await fetch(config.supabaseUrl.replace(/\/$/,'')+'/storage/v1/object/system-locality-images/'+path,{method:'POST',headers:{apikey:config.supabasePublishableKey,Authorization:`Bearer ${token}`,'Content-Type':file.type,'x-upsert':'false'},body:file});
  if(!response.ok)throw new Error('Não foi possível enviar a imagem. O formulário foi preservado.');
  return path;
}
export async function deleteLocalityImage(path:string){
  if(!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpe?g|png|webp)$/i.test(path))throw new Error('Imagem inválida.');
  const token=await getValidAccessToken();if(!token)throw new Error('Sua sessão expirou.');
  const response=await fetch(config.supabaseUrl.replace(/\/$/,'')+'/storage/v1/object/system-locality-images',{method:'DELETE',headers:{apikey:config.supabasePublishableKey,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[path]})});
  if(!response.ok)throw new Error('Não foi possível remover a imagem substituída.');
}
