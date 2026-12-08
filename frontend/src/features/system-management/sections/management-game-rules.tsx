'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {getOwnerDailyLoginCalendar,getOwnerExperienceSettings,saveOwnerDailyLoginCalendar,saveOwnerExperienceSettings,type DailyLoginOwnerCalendar,type ExperienceSettingsInput} from '../../../api';
import {DailyLoginAdminCard} from '../../daily-login/daily-login-admin-card';
import {ExperienceAdminCard} from '../../experience/experience-admin-card';
import {buildDailyLoginSchedule,changeDailyLoginReward} from '../../daily-login/daily-login-calendar-model';
import {addCustomExperienceSource} from '../../experience/experience-model';
import {ManagementState} from '../management-state';
import {useManagementDraft} from '../management-drafts-provider';
export function ManagementGameRules({systemId,name,isOwner,area}:{systemId:string;name:string;isOwner:boolean;area:'experience'|'rewards'}) {
  const [calendar, setCalendar] = useState<DailyLoginOwnerCalendar | null>(null);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarSaving, setCalendarSaving] = useState(false);
  const [calendarMessage, setCalendarMessage] = useState<string | null>(null);
  const [calendarMessageIsError, setCalendarMessageIsError] = useState(false);
  const [experience, setExperience] = useState<(ExperienceSettingsInput & { game_system_id: string }) | null>(null);
  const [experienceLoading, setExperienceLoading] = useState(true);
  const [experienceSaving, setExperienceSaving] = useState(false);
  const [experienceMessage, setExperienceMessage] = useState<string | null>(null);
  const [experienceMessageIsError, setExperienceMessageIsError] = useState(false);

  const [savedCalendar,setSavedCalendar]=useState(''),[savedExperience,setSavedExperience]=useState('');
  const context=useRef(0);
  const option={system:{id:systemId,name},can_manage:true,is_owner:isOwner};
  const [calendarAttempt,setCalendarAttempt]=useState(0),[experienceAttempt,setExperienceAttempt]=useState(0);
  useEffect(()=>{context.current++;return()=>{context.current++;};},[systemId]);
  useEffect(()=>{
    if(area!=='rewards')return;
    let active=true;setCalendarLoading(true);setCalendarMessage(null);setCalendarMessageIsError(false);
    void getOwnerDailyLoginCalendar(systemId).then(data=>{if(active){setCalendar(data);setSavedCalendar(JSON.stringify(data));}}).catch(error=>{if(active){setCalendarMessage(error instanceof Error?error.message:'Não foi possível carregar o calendário.');setCalendarMessageIsError(true);}}).finally(()=>{if(active)setCalendarLoading(false);});
    return ()=>{active=false;};
  },[systemId,calendarAttempt,area]);
  useEffect(()=>{
    if(area!=='experience')return;
    let active=true;setExperienceLoading(true);setExperienceMessage(null);setExperienceMessageIsError(false);
    void getOwnerExperienceSettings(systemId).then(data=>{if(active){setExperience(data);setSavedExperience(JSON.stringify(data));}}).catch(error=>{if(active){setExperienceMessage(error instanceof Error?error.message:'Não foi possível carregar XP.');setExperienceMessageIsError(true);}}).finally(()=>{if(active)setExperienceLoading(false);});
    return ()=>{active=false;};
  },[systemId,experienceAttempt,area]);
  useManagementDraft('calendar',{dirty:Boolean(calendar&&JSON.stringify(calendar)!==savedCalendar),saving:calendarSaving,save:saveCalendar,discard:()=>{if(savedCalendar)setCalendar(JSON.parse(savedCalendar));}});
  useManagementDraft('experience',{dirty:Boolean(experience&&JSON.stringify(experience)!==savedExperience),saving:experienceSaving,save:saveExperience,discard:()=>{if(savedExperience)setExperience(JSON.parse(savedExperience));}});
  function changeReward(weekday: number, field: 'item_id' | 'quantity' | 'currency_amount', value: string | number | null) {
    setCalendar((current) => current ? changeDailyLoginReward(current, weekday, field, value) : current);
  }

  async function saveCalendar(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!calendar || calendarSaving) return false;
    const generation = context.current;
    const submittedDraft = JSON.stringify(calendar);
    const schedule = buildDailyLoginSchedule(calendar);
    if (!schedule) {
      setCalendarMessage('Escolha um item e uma quantidade válida para cada dia da semana.');
      setCalendarMessageIsError(true);
      return false;
    }
    setCalendarSaving(true);
    setCalendarMessage(null);
    try {
      await saveOwnerDailyLoginCalendar(systemId, schedule);
      if (generation !== context.current) return false;
      setSavedCalendar(submittedDraft);
      setCalendarMessage('Calendário salvo.');
      setCalendarMessageIsError(false);
      return true;
    } catch (error) {
      if (generation !== context.current) return false;
      setCalendarMessage(error instanceof Error ? error.message : 'Não foi possível salvar o calendário.');
      setCalendarMessageIsError(true);
      return false;
    } finally { if (generation === context.current) setCalendarSaving(false); }
  }

  async function saveExperience(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!experience || experienceSaving) return false;
    const generation = context.current;
    const submittedDraft = JSON.stringify(experience);
    setExperienceSaving(true);
    setExperienceMessage(null);
    try {
      const sources = experience.sources.map(({ id, ...source }) => ({ ...(id ? { id } : {}), ...source }));
      await saveOwnerExperienceSettings(systemId, { xp_per_level: experience.xp_per_level, sources });
      if (generation !== context.current) return false;
      setSavedExperience(submittedDraft);
      setExperienceMessage('Configuração de XP salva.');
      setExperienceMessageIsError(false);
      return true;
    } catch (error) {
      if (generation !== context.current) return false;
      setExperienceMessage(error instanceof Error ? error.message : 'Não foi possível salvar as regras de XP.');
      setExperienceMessageIsError(true);
      return false;
    } finally { if (generation === context.current) setExperienceSaving(false); }
  }


return <>{area==='experience'?<ExperienceAdminCard showProgressionControl={false} systems={[option]} selectedSystemId={systemId} settings={experience} hasUnsavedChanges={Boolean(experience && JSON.stringify(experience) !== savedExperience)} loading={experienceLoading} saving={experienceSaving} message={experience?experienceMessage:null} messageIsError={experienceMessageIsError} onSystemChange={() => undefined} onXpPerLevelChange={(amount) => setExperience((current) => current ? { ...current, xp_per_level: amount } : current)} onSourceChange={(index, field, value) => setExperience((current) => current ? { ...current, sources: current.sources.map((source, sourceIndex) => sourceIndex === index ? { ...source, [field]: value } : source) } : current)} onAddCustomSource={() => setExperience((current) => current ? { ...current, sources: addCustomExperienceSource(current.sources) } : current)} onRemoveCustomSource={(index) => setExperience((current) => current ? { ...current, sources: current.sources.filter((_, sourceIndex) => sourceIndex !== index) } : current)} onSave={(event) => void saveExperience(event)} />:<DailyLoginAdminCard systems={[option]} selectedSystemId={systemId} calendar={calendar} hasUnsavedChanges={Boolean(calendar && JSON.stringify(calendar) !== savedCalendar)} loading={calendarLoading} saving={calendarSaving} message={calendar?calendarMessage:null} messageIsError={calendarMessageIsError} onSystemChange={() => undefined} onRewardChange={changeReward} onActiveChange={(isActive) => setCalendar((current) => current ? { ...current, is_active: isActive } : current)} onSave={(event) => void saveCalendar(event)} />}<ManagementState error={area==='experience'?(!experience&&!experienceLoading?experienceMessage:null):(!calendar&&!calendarLoading?calendarMessage:null)} onRetry={()=>area==='experience'?setExperienceAttempt(value=>value+1):setCalendarAttempt(value=>value+1)}/></>;
}
