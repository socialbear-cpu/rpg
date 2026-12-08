import{authenticatedRequest,jsonRequest}from'./client';import type{EventFutureSaveInput,EventSeriesInput,EventSeriesPreview,EventParticipants,EventRegistrationInput}from'@rpg/contracts/http/event-participation';import type{AdministrativeEvent,EventSaveInput}from'@rpg/contracts/http/event-administration';
export type{EventFutureSaveInput,EventSeriesInput,EventSeriesPreview,EventParticipants};
const root=(system:string,owner=false)=>'/api/v1/'+(owner?'owner/':'')+'game-systems/'+encodeURIComponent(system)+'/events';
export const previewEventSeries=(system:string,input:EventSeriesInput)=>jsonRequest<EventSeriesPreview>(root(system,true)+'/series/preview','POST',input);
export const createEventSeries=(system:string,input:EventSeriesInput)=>jsonRequest<{series_id:string;events:AdministrativeEvent[]}>(root(system,true)+'/series','POST',input);
export const updateFutureEvents=(system:string,event:string,input:EventFutureSaveInput)=>jsonRequest<{events:AdministrativeEvent[]}>(root(system,true)+'/'+encodeURIComponent(event)+'/series-future','PUT',input);
export const getEventParticipants=(system:string,event:string,page=1)=>authenticatedRequest<EventParticipants>(root(system)+'/'+encodeURIComponent(event)+'/participants?page='+page+'&page_size=20');
export const registerForEvent=(system:string,event:string,input:EventRegistrationInput)=>jsonRequest(root(system)+'/'+encodeURIComponent(event)+'/registrations','POST',input);
export const cancelEventRegistration=(system:string,event:string,revision:number)=>jsonRequest(root(system)+'/'+encodeURIComponent(event)+'/registrations/cancel','POST',{expected_revision:revision});
export const validateEventAttendance=(system:string,event:string,user:string,revision:number,attendance:'unvalidated'|'present'|'absent')=>jsonRequest(root(system,true)+'/'+encodeURIComponent(event)+'/attendance','POST',{user_id:user,expected_revision:revision,attendance});

export const previewFutureEvents=(system:string,event:string,input:EventFutureSaveInput)=>jsonRequest<EventSeriesPreview>(root(system,true)+'/'+encodeURIComponent(event)+'/series-future/preview','POST',input);
