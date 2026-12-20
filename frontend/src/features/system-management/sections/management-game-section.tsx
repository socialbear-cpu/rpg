'use client';
import {useState} from 'react';
import {ProgressionEditor} from '../../experience/progression-editor';
import {ProgressionOperations} from '../../experience/progression-operations';
import {ManagementGameRules} from './management-game-rules';
import {useManagementDrafts} from '../management-drafts-provider';
import {EntityLibrary} from '../../entity-library/entity-library';
import {CurrencySettings} from '../../store/currency-settings';
import {MissionAdministration} from '../../missions/mission-administration';
const areas=[['progression','Progressão'],['experience','Experiência'],['rewards','Recompensas diárias'],['entities','NPCs e criaturas'],['currencies','Moedas'],['missions','Missões']] as const;
export function ManagementGameSection({systemId,name,isOwner,economyEnabled,experienceEnabled=true}:{systemId:string;name:string;isOwner:boolean;economyEnabled:boolean;experienceEnabled?:boolean}){
 const [area,setArea]=useState<(typeof areas)[number][0]>('progression'),drafts=useManagementDrafts();
 const activeArea=area==='experience'&&!experienceEnabled?'progression':area;
 return <div className="admin-form"><nav className="admin-toolbar" aria-label="Áreas de Jogo">{areas.filter(([id])=>id==='currencies'?isOwner&&economyEnabled:id==='experience'?experienceEnabled:!['entities','missions'].includes(id)||isOwner).map(([id,label])=><button type="button" key={id} aria-pressed={activeArea===id} onClick={()=>{if(activeArea===id)return;if(drafts)drafts.requestNavigation(()=>setArea(id));else setArea(id);}}>{label}</button>)}</nav><div key={systemId+'-'+activeArea}>{activeArea==='progression'?
  experienceEnabled?<ProgressionEditor systemId={systemId}/>:<ProgressionOperations systemId={systemId} experienceEnabled={false}/>
  :activeArea==='entities'?<EntityLibrary systemId={systemId}/>:activeArea==='currencies'?<CurrencySettings systemId={systemId}/>:activeArea==='missions'?<MissionAdministration systemId={systemId}/>:<ManagementGameRules systemId={systemId} name={name} isOwner={isOwner} area={activeArea}/>}</div></div>;
}
