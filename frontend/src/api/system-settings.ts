import{authenticatedRequest,jsonRequest}from'./client';import type{SystemAccessSettings,SystemAccessSave,SystemInvitations,SystemInvitationsQuery,SystemInvitation}from'@rpg/contracts/http/system-settings';export type{SystemAccessSettings,SystemAccessSave,SystemInvitations,SystemInvitation};
const root=(s:string)=>'/api/v1/owner/game-systems/'+encodeURIComponent(s)+'/settings';
export const getSystemAccessSettings=(s:string)=>authenticatedRequest<SystemAccessSettings>(root(s)+'/access');
export const previewSystemAccessSettings=(s:string,input:SystemAccessSave)=>jsonRequest<SystemAccessSettings>(root(s)+'/access/preview','POST',input);
export const saveSystemAccessSettings=(s:string,input:SystemAccessSave)=>jsonRequest<SystemAccessSettings>(root(s)+'/access','PUT',input);
export const getSystemInvitations=(s:string,q:SystemInvitationsQuery={})=>authenticatedRequest<SystemInvitations>(root(s)+'/invitations?'+new URLSearchParams(Object.entries(q).filter(([,v])=>v!==undefined).map(([k,v])=>[k,String(v)])));
export const createSystemInvitation=(s:string,user:string,hours=168)=>jsonRequest<{invitation:SystemInvitation}>(root(s)+'/invitations','POST',{user_id:user,valid_for_hours:hours});
export const updateSystemInvitation=(s:string,id:string,revision:number,hours:number)=>jsonRequest<{invitation:SystemInvitation}>(root(s)+'/invitations/'+encodeURIComponent(id),'PUT',{expected_revision:revision,valid_for_hours:hours});
export const revokeSystemInvitation=(s:string,id:string,revision:number)=>jsonRequest<{invitation:SystemInvitation}>(root(s)+'/invitations/'+encodeURIComponent(id)+'/revoke','POST',{expected_revision:revision});
