'use client';
import {ProgressionEditor} from '../../experience/progression-editor';
import {ProgressionOperations} from '../../experience/progression-operations';
import {ManagementGameRules} from './management-game-rules';
import type { GameTopic } from '../management-sections';
import {EntityLibrary} from '../../entity-library/entity-library';
import {CurrencySettings} from '../../store/currency-settings';
import {MissionAdministration} from '../../missions/mission-administration';
export function ManagementGameSection({systemId,name,isOwner,experienceEnabled=true,area:activeArea='progression'}:{systemId:string;name:string;isOwner:boolean;experienceEnabled?:boolean;area?:GameTopic}){
 return <div className="admin-form"><div key={systemId+'-'+activeArea}>{activeArea==='progression'?
  experienceEnabled?<ProgressionEditor systemId={systemId}/>:<ProgressionOperations systemId={systemId} experienceEnabled={false}/>
  :activeArea==='entities'?<EntityLibrary systemId={systemId}/>:activeArea==='currencies'?<CurrencySettings systemId={systemId}/>:activeArea==='missions'?<MissionAdministration systemId={systemId}/>:<ManagementGameRules systemId={systemId} name={name} isOwner={isOwner} area={activeArea}/>}</div></div>;
}
