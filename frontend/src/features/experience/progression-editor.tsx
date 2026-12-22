'use client';
import {useCallback,useRef,useState,type FormEvent} from 'react';
import {calculateProgression} from '@rpg/contracts/progression-model';
import {getProgressionSettings,previewProgression,publishProgression,type ProgressionRule,type ProgressionSettings,type ProgressionPreview} from '../../api/progression';
import {useAdministrativeResource} from '../system-management/use-administrative-resource';
import {useManagementDraft,useManagementDrafts} from '../system-management/management-drafts-provider';
import {ManagementState} from '../system-management/management-state';
import {ProgressionOperations} from './progression-operations';
export function ProgressionEditor({systemId}:{systemId:string}){
 const load=useCallback(()=>getProgressionSettings(systemId),[systemId]),resource=useAdministrativeResource(load,systemId);
 return <section aria-label="Progressão do sistema"><ManagementState loading={resource.loading} error={resource.error} onRetry={resource.refresh}/>{!resource.loading&&!resource.error&&resource.data&&<ProgressionForm key={resource.data.active_version.id} systemId={systemId} settings={resource.data} onReload={resource.refresh}/>}<ProgressionOperations key={systemId} systemId={systemId}/></section>;
}
function ProgressionForm({systemId,settings,onReload}:{systemId:string;settings:ProgressionSettings;onReload:()=>void}){
 const original=settings.active_version.rule,[rule,setRule]=useState<ProgressionRule>(original),[custom,setCustom]=useState(original.mode==='custom'?original.thresholds.join('\n'):'0\n100\n300');
 const [sample,setSample]=useState('250'),[preview,setPreview]=useState<ProgressionPreview|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=useRef(false),drafts=useManagementDrafts();
 const dirty=JSON.stringify(rule)!==JSON.stringify(original);
 function update(next:ProgressionRule){setRule(next);setPreview(null);setError('');}
 function valid(){try{calculateProgression(rule,0);return true;}catch{return false;}}
 async function publish(event?:FormEvent){event?.preventDefault();if(pending.current)return false;if(!valid()){setError('Confira os valores da curva.');return false;}pending.current=true;setBusy(true);setError('');try{await publishProgression(systemId,{rule,expected_revision:settings.active_version.revision,application:'new_characters'});onReload();return true;}catch(e){setError(e instanceof Error?e.message:'Não foi possível publicar.');return false;}finally{pending.current=false;setBusy(false);}}
 useManagementDraft('progression',{dirty,saving:busy,save:publish,discard:()=>{setRule(original);setCustom(original.mode==='custom'?original.thresholds.join('\n'):'0\n100\n300');}});
 async function simulate(){if(pending.current)return;const xp=Number(sample);if(!valid()||sample===''||!Number.isSafeInteger(xp)||xp<0||xp>=Number.MAX_SAFE_INTEGER){setError('Confira a curva e o XP de teste.');return;}pending.current=true;setBusy(true);setError('');try{setPreview(await previewProgression(systemId,{rule,sample_xp:xp}));}catch(e){setError(e instanceof Error?e.message:'Não foi possível simular.');}finally{pending.current=false;setBusy(false);}}
 const maxPreviewXp = Math.max(1, ...(preview?.levels.map(level => level.total_xp) ?? []));
 return <div className="admin-form progression-layout"><p className="progression-version">Versão publicada {settings.active_version.revision}. Os {settings.existing_characters} personagens existentes permanecem nas regras vinculadas a eles.</p>
  <form onSubmit={e=>void publish(e)}><fieldset disabled={busy}><legend>Curva para novos personagens</legend><label>Modelo de progressão<select aria-label="Modelo de progressão" value={rule.mode} onChange={e=>{
   const limit={max_level:rule.max_level};
   update(e.target.value==='linear'?{...limit,mode:'linear',cost:100}:e.target.value==='progressive'?{...limit,mode:'progressive',base:100,increment:50}:{...limit,mode:'custom',thresholds:custom.split(/[,\s]+/).map(Number)});
  }}><option value="linear">Linear</option><option value="progressive">Progressiva</option><option value="custom">Personalizada</option></select></label>
   <label>Nível máximo<input type="number" min={1} max={1000000} step={1} value={rule.max_level??''} onChange={e=>update({...rule,max_level:e.target.value===''?undefined:Number(e.target.value)})}/></label>
   {rule.mode==='linear'&&<label>Custo por nível<input aria-label="Custo por nível" type="number" min={1} max={1000000} step={1} value={rule.cost} onChange={e=>update({...rule,cost:Number(e.target.value)})}/></label>}
   {rule.mode==='progressive'&&<><label>Custo inicial<input type="number" min={1} max={1000000} step={1} value={rule.base} onChange={e=>update({...rule,base:Number(e.target.value)})}/></label><label>Acréscimo por nível<input type="number" min={0} max={1000000} step={1} value={rule.increment} onChange={e=>update({...rule,increment:Number(e.target.value)})}/></label></>}
   {rule.mode==='custom'&&<><label>XP acumulado por nível<textarea rows={6} value={custom} onChange={e=>{setCustom(e.target.value);update({...rule,thresholds:e.target.value.trim().split(/[,\s]+/).map(Number)});}}/><small>Comece com 0, em ordem crescente. Separe por linha ou vírgula.</small></label>
    <label><input type="checkbox" checked={rule.extrapolate!==false} onChange={e=>update({...rule,extrapolate:e.target.checked?undefined:false})}/>Continuar após o último limiar</label></>}
   <p>Publicar muda o padrão de criação. XP, níveis e regras dos personagens atuais serão preservados.</p><button className="button primary" type="submit" disabled={busy||!valid()}>Publicar para novos personagens</button>
  </fieldset></form>
  <fieldset className="progression-simulator" disabled={busy}><legend>Simulador</legend><label>XP de teste<input type="number" min={0} max={Number.MAX_SAFE_INTEGER-1} step={1} value={sample} onChange={e=>{setSample(e.target.value);setPreview(null);}}/></label><button type="button" onClick={()=>void simulate()}>Simular progressão</button><small>A simulação não concede XP nem publica a configuração.</small></fieldset>
  {preview&&<section className="progression-result" aria-label="Resultado da simulação" aria-live="polite"><h3>Nível {preview.values.level}</h3><p>{preview.values.xp_to_next_level===0?'Nível máximo':`${preview.values.xp_in_level} XP neste nível · ${preview.values.xp_to_next_level} XP até o próximo`}</p><table className="progression-curve"><caption>Curva de experiência simulada</caption><thead><tr><th>Nível</th><th>XP acumulado</th></tr></thead><tbody>{preview.levels.map(level=><tr key={level.level}><td>{level.level}</td><td><span>{level.total_xp.toLocaleString("pt-BR")}</span><span className="progression-curve-bar" aria-hidden="true" style={{ inlineSize: `${100 * level.total_xp / maxPreviewXp}%` }} /></td></tr>)}</tbody></table></section>}
  <ManagementState error={error}/>{error&&<button type="button" disabled={busy} onClick={()=>drafts?drafts.requestNavigation(onReload,['progression']):!dirty&&onReload()}>Recarregar versão</button>}
 </div>;
}
