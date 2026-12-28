import { useRef, useState } from 'react';
import type { OwnerChatTools } from '@rpg/contracts/http/chats';
import { jsonRequest } from '../../api/client';

export function ChatTools({chatId}:{chatId:string}) {
  const [data,setData]=useState<OwnerChatTools>();
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const pending=useRef(false);

  async function update(input:{action:'read'|'presentation'|'arbitrate';[key:string]:unknown}) {
    if (pending.current) return;
    pending.current=true;
    setBusy(true);
    setNotice('');
    try {
      const result=await jsonRequest<OwnerChatTools>('/api/v1/owner/chats/'+encodeURIComponent(chatId)+'/tools','POST',input);
      setData(result);
      if (input.action!=='read') setNotice('Alterações salvas.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível carregar os ajustes.');
    } finally {
      pending.current=false;
      setBusy(false);
    }
  }

  return <details onToggle={e=>{if(e.currentTarget.open) void update({action:'read'});}}>
    <summary>Ambiente e duelos do chat</summary>
    <p role="status">{busy?'Aguarde…':notice}</p>
    {data && <>
      <form className="admin-panel" onSubmit={event=>{
        event.preventDefault();
        const fields=new FormData(event.currentTarget);
        void update({action:'presentation',theme:fields.get('theme'),rules:fields.get('rules'),notice:fields.get('notice')});
      }}>
        <fieldset disabled={busy}>
          <label>Ambiente<select name="theme" defaultValue={data.presentation.theme}>
            <option value="night">Noite</option><option value="forest">Floresta</option><option value="ember">Brasas</option>
          </select></label>
          <label>Aviso fixado<textarea name="notice" maxLength={500} defaultValue={data.presentation.notice}/></label>
          <label>Regras do chat<textarea name="rules" maxLength={1000} defaultValue={data.presentation.rules}/></label>
          <button className="button secondary">Salvar ambiente</button>
        </fieldset>
      </form>
      <h3>Duelos recentes</h3>
      {!data.matches.length && <p>Nenhum duelo registrado.</p>}
      {data.matches.map(match=><div key={match.arena}>
        <p>{match.first} × {match.second}</p>
        {match.decision==='active' ? (['first','second','cancel'] as const).map(decision=>{
          const label=decision==='cancel'?'Interromper duelo':'Vitória de '+match[decision];
          return <button className="button secondary" key={decision} type="button" disabled={busy} onClick={()=>{
            if (window.confirm(label+'? O resultado será definitivo.')) void update({action:'arbitrate',arena:match.arena,decision});
          }}>{label}</button>;
        }) : <strong>{match.decision==='cancel'?'Interrompido':'Vitória de '+match[match.decision]}</strong>}
      </div>)}
    </>}
  </details>;
}
