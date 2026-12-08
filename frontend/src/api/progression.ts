import type {ProgressionSettings,ProgressionPreview,ProgressionPublishInput,ProgressionRule} from '@rpg/contracts/http/progression';
export type * from '@rpg/contracts/http/progression';
import {authenticatedRequest,jsonRequest} from './client';
const base=(id:string)=>`/api/v1/owner/game-systems/${encodeURIComponent(id)}/progression`;
export function getProgressionSettings(id:string){return authenticatedRequest<ProgressionSettings>(base(id));}
export function previewProgression(id:string,input:{rule:ProgressionRule;sample_xp:number}){return jsonRequest<ProgressionPreview>(base(id)+'/preview','POST',input);}
export function publishProgression(id:string,input:ProgressionPublishInput){return jsonRequest<ProgressionSettings>(base(id)+'/publish','POST',input);}
