'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CampaignDirectory } from '@rpg/contracts/http/chats';
import { jsonRequest } from '../../api/client';

export function CampaignProfiles({character, editing}:{character:string; editing:boolean}) {
  const [data,setData]=useState<CampaignDirectory>();
  const [filter,setFilter]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const pending=useRef(false);
  const own=data?.profiles.find(p=>p.own);
  const load = useCallback(async (fields?:FormData) => {
    if (pending.current) return;
    pending.current=true;
    setBusy(true);
    setNotice('');
    try {
      setData(await jsonRequest<CampaignDirectory>('/api/v1/me/characters/'+encodeURIComponent(character)+'/directory','POST',
        fields ? {action:'save',published:fields.has('published'),guild:fields.get('guild'),bio:fields.get('bio'),
          gallery:String(fields.get('gallery')).split('\n').map(url=>url.trim()).filter(Boolean)} : {action:'read'}));
      if (fields) setNotice('Perfil salvo.');
    } catch {
      setNotice('Não foi possível carregar ou salvar o perfil. Confira as imagens e tente novamente.');
    } finally {pending.current=false;setBusy(false);}
  }, [character]);
  useEffect(() => { void load(); }, [load]);
  return <div className="campaign-directory">
    <p role="status">{busy?'Atualizando…':notice}</p>
    {!busy && !own && <button className="button secondary" onClick={()=>void load()}>Atualizar perfis</button>}
    {own && data && <>
      {editing && <>
      <form className="unified-editor" onSubmit={e=>{e.preventDefault();void load(new FormData(e.currentTarget));}}>
        <label>Biografia<textarea name="bio" maxLength={800} defaultValue={own.bio}/></label>
        <label>Guilda aberta<input name="guild" maxLength={40} defaultValue={own.guild}/></label>
        <small>Use o mesmo nome para aparecer no grupo. Deixe em branco para sair.</small>
        <label>Galeria (até seis links HTTPS, um por linha)<textarea name="gallery" defaultValue={own.gallery.join('\n')}/></label>
        <label className="unified-checkbox"><input type="checkbox" name="published" defaultChecked={own.published}/>Mostrar perfil, galeria e conquistas aos membros deste sistema</label>
        <button disabled={busy} className="button primary">Salvar perfil</button>
      </form>
      <details><summary>Alterações do meu perfil</summary>
        {data.history.map(h=><p key={h.saved}>{new Date(h.saved).toLocaleString('pt-BR')} · {h.published?'Publicado':'Privado'} · {h.guild} · {h.bio}</p>)}
      </details>
      </>}
      {!editing && <label>Filtrar por guilda<select value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="">Todas</option>
        {[...new Set(data.profiles.map(p=>p.guild).filter(Boolean))].map(g=><option key={g}>{g}</option>)}
      </select></label>}
      <ul className="campaign-list">
        {data.profiles.filter(p=>editing ? p.own : !filter || p.guild===filter).map((p,i)=><li key={i}>
          <strong>{p.name} {p.own && '(você)'} · {p.guild || 'Sem guilda'}</strong>
          <p>{p.bio}</p>
          <p>Reputação {p.quests+p.victories} · {p.quests} missões públicas concluídas · {p.victories} vitórias classificadas</p>
          {p.quests>0 && <span>🏅 Primeira missão </span>}{p.victories>0 && <span>🏆 Primeira vitória</span>}
          {p.gallery.map((url,index)=><img key={index} src={url} alt={p.name+' · '+(index+1)} loading="lazy" width={128} referrerPolicy="no-referrer"/>)}
        </li>)}
      </ul>
    </>}
  </div>;
}
