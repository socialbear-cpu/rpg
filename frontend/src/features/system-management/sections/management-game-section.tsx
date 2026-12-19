'use client';
import {useState} from 'react';
import {ProgressionEditor} from '../../experience/progression-editor';
import {ManagementGameRules} from './management-game-rules';
import {useManagementDrafts} from '../management-drafts-provider';
import {EntityLibrary} from '../../entity-library/entity-library';
import {CurrencySettings} from '../../store/currency-settings';
import {MissionAdministration} from '../../missions/mission-administration';
const areas=[['progression','Progressão'],['experience','Experiência'],['rewards','Recompensas diárias'],['entities','NPCs e criaturas'],['currencies','Moedas'],['missions','Missões']] as const;
export function ManagementGameSection({systemId,name,isOwner,economyEnabled}:{systemId:string;name:string;isOwner:boolean;economyEnabled:boolean}){
 const [area,setArea]=useState<(typeof areas)[number][0]>('progression'),drafts=useManagementDrafts();
 return <div className="admin-form"><nav className="admin-toolbar" aria-label="Áreas de Jogo">{areas.filter(([id])=>id==='currencies'?isOwner&&economyEnabled:!['entities','missions'].includes(id)||isOwner).map(([id,label])=><button type="button" key={id} aria-pressed={area===id} onClick={()=>{if(area===id)return;if(drafts)drafts.requestNavigation(()=>setArea(id));else setArea(id);}}>{label}</button>)}</nav><div key={systemId+'-'+area}>{area==='progression'?<ProgressionEditor systemId={systemId}/>:area==='entities'?<EntityLibrary systemId={systemId}/>:area==='currencies'?<CurrencySettings systemId={systemId}/>:area==='missions'?<MissionAdministration systemId={systemId}/>:<ManagementGameRules systemId={systemId} name={name} isOwner={isOwner} area={area}/>}</div></div>;
}
