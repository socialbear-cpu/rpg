'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import { creditProgression, getMilestoneReviews, reviewMilestone, type ProgressionCredit } from '../../api/progression';
import { getAdministrativeMembers } from '../../api/system-administration';
import { getOwnerExperienceSettings } from '../../api/experience';
import { ApiError } from '../../api/client';
import { useAdministrativeResource, useAdministrativeSearch } from '../system-management/use-administrative-resource';
import { ManagementState } from '../system-management/management-state';

export function ProgressionOperations({systemId,experienceEnabled=true}:{systemId:string;experienceEnabled?:boolean}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={(event)=>setOpen(event.currentTarget.open)}>
    <summary>{experienceEnabled?'Concessões e revisão de marcos':'Revisão de marcos'}</summary>
    {open&&<Operations systemId={systemId} experienceEnabled={experienceEnabled}/>}
  </details>;
}

function Operations({systemId,experienceEnabled}:{systemId:string;experienceEnabled:boolean}) {
  const [filter,setFilter]=useState('');
  const query=useAdministrativeSearch(filter.trim());
  const [notice,setNotice]=useState('');
  const receipt=useRef<ProgressionCredit|null>(null);
  const load=useCallback(()=>Promise.all([
    getMilestoneReviews(systemId),experienceEnabled?getOwnerExperienceSettings(systemId):null,
    experienceEnabled?getAdministrativeMembers(systemId,{query,page_size:50}):null,
  ]),[systemId,query,experienceEnabled]);
  const resource=useAdministrativeResource(load,systemId);
  const [queue,settings,people]=resource.data??[];
  async function mutate(operation:()=>Promise<string>){
    setNotice('');
    await resource.mutate(async()=>setNotice(await operation()));
  }
  function credit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const character_id=String(data.get('character')),source_id=String(data.get('source'));
    void mutate(async()=>{
      const previous=receipt.current;
      const command=previous?.character_id===character_id&&previous.source_id===source_id
        ?previous:{character_id,source_id,request_id:crypto.randomUUID()};
      receipt.current=command;
      try{
        const {amount}=await creditProgression(systemId,command);
        receipt.current=null;
        return `${amount} pontos registrados.`;
      }catch(reason){
        if(reason instanceof ApiError&&reason.status<500)receipt.current=null;
        throw reason;
      }
    });
  }
  return <div>
    <ManagementState loading={resource.loading} error={resource.error||resource.mutationError} onRetry={resource.refresh}/>
    {notice&&<p role="status">{notice}</p>}
    <button type="button" disabled={resource.busy} onClick={resource.refresh}>Atualizar pedidos</button>
    {queue?.entries.map((entry)=><fieldset key={entry.character_id+entry.milestone_key} disabled={resource.busy}>
      <legend>{entry.character_name} · {entry.milestone_label}</legend><p>{entry.choice_label}</p>
      {(['granted','rejected'] as const).map((decision)=><button key={decision} type="button"
        onClick={()=>void mutate(async()=>{
          await reviewMilestone(systemId,entry.character_id,entry.milestone_key,decision);
          return decision==='granted'?'Marco aprovado.':'Marco recusado.';
        })}>{decision==='granted'?'Aprovar':'Recusar'} {entry.milestone_label}</button>)}
    </fieldset>)}
    {experienceEnabled&&<><label>Buscar jogador<input value={filter} onChange={(event)=>setFilter(event.target.value)}/></label>
    <form onSubmit={credit}><fieldset disabled={resource.busy||resource.loading}><legend>Crédito manual de pontos</legend>
      <label>Personagem<select name="character" required defaultValue=""><option value="">Selecione um personagem</option>
        {people?.members.flatMap((member)=>member.characters.filter(({status})=>status==='active').map(({id,name})=>
          <option key={id} value={id}>{name} · {member.display_name}</option>))}
      </select></label>
      <label>Fonte personalizada<select name="source" required defaultValue=""><option value="">Selecione uma fonte ativa</option>
        {settings?.sources.filter(({source_type,is_enabled})=>source_type==='custom'&&is_enabled).map(({id,name,award_amount})=>
          <option key={id} value={id}>{name} · {award_amount} pontos</option>)}
      </select></label>
      <button type="submit">Conceder pontos</button>
    </fieldset></form></>}
  </div>;
}
