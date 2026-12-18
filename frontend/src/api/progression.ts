import type {
 ProgressionSettings,ProgressionPreview,ProgressionPublishInput,ProgressionRule,
 CharacterMilestones,MilestoneDecisionResult,MilestoneReviewQueue,ProgressionCredit,
} from '@rpg/contracts/http/progression';
export type * from '@rpg/contracts/http/progression';
import {authenticatedRequest,jsonRequest} from './client';
const base=(id:string)=>`/api/v1/owner/game-systems/${encodeURIComponent(id)}/progression`;
export function getProgressionSettings(id:string){return authenticatedRequest<ProgressionSettings>(base(id));}
export function previewProgression(id:string,input:{rule:ProgressionRule;sample_xp:number}){return jsonRequest<ProgressionPreview>(base(id)+'/preview','POST',input);}
export function publishProgression(id:string,input:ProgressionPublishInput){return jsonRequest<ProgressionSettings>(base(id)+'/publish','POST',input);}

const milestones=(s:string,c:string)=>`/api/v1/game-systems/${encodeURIComponent(s)}/characters/${encodeURIComponent(c)}/milestones`;
export const getCharacterMilestones=(s:string,c:string,signal:AbortSignal)=>
 authenticatedRequest<CharacterMilestones>(milestones(s,c),{signal});
export const claimCharacterMilestone=(s:string,c:string,key:string,choice_key:string)=>
 jsonRequest<MilestoneDecisionResult>(milestones(s,c)+'/'+encodeURIComponent(key),'POST',{choice_key});
export const getMilestoneReviews=(s:string)=>authenticatedRequest<MilestoneReviewQueue>(base(s)+'/milestone-reviews');
export const reviewMilestone=(s:string,c:string,key:string,decision:'granted'|'rejected')=>
 jsonRequest<MilestoneDecisionResult>(base(s)+`/milestone-reviews/${encodeURIComponent(c)}/${encodeURIComponent(key)}`,'POST',{decision});
export const creditProgression=(s:string,command:ProgressionCredit)=>
 jsonRequest<{amount:number}>(base(s)+'/credits','POST',command);
