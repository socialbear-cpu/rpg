'use client';

import { listenForChat } from '../../../../src/features/chats/live-chat';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { masterLobby, type MasterLobby } from '../../../../src/api/chats';
import { AppHeader } from '../../../../src/features/shell/app-header';
import { BifrostLoading } from '../../../../src/features/loading/bifrost-loading';
import { signOut } from '../../../../src/supabase-auth';
import '../../../../src/features/chats/chat.css';
import './master.css';

const phases = { idle: 'Aguardando início', playing: 'Em andamento', paused: 'Pausada', ended: 'Encerrada' };

export default function MasterPage() {
  const { systemId } = useParams<{ systemId: string }>();
  return <MasterRoom key={systemId} systemId={systemId} />;
}

function MasterRoom({systemId}: {systemId:string}) {
  const router = useRouter();
  const [data, setData] = useState<MasterLobby>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Record<string,string>>({});
  const pending = useRef(false);
  const sequence = useRef(0);
  const list = useRef<HTMLOListElement>(null);
  const chat = data?.chat ?? null;
  const draft = chat ? drafts[chat] ?? '' : '';
  const manage = '/dashboard/systems/' + encodeURIComponent(systemId) + '/manage#localities';

  useEffect(() => {
    async function read() {
      if (document.hidden || pending.current) return;
      const id = ++sequence.current;
      try {
        const next = await masterLobby(systemId,chat,'read');
        if (id === sequence.current) setData(next);
      } catch (reason) {
        if (id === sequence.current) {
          setError(reason instanceof Error ? reason.message : 'Não foi possível atualizar o saguão.');
          setData(undefined);
        }
      }
    }
    if (!chat) void read();
    const stop = chat && listenForChat('/api/v1/owner/game-systems/'+encodeURIComponent(systemId)+'/master',read,chat);
    const timer = setInterval(read,6000);
    return () => { if (stop) stop(); clearInterval(timer); sequence.current++; };
  },[systemId,chat]);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  },[chat,data?.messages.length]);

  async function act(action: Parameters<typeof masterLobby>[2], target = chat, presentation?: Parameters<typeof masterLobby>[4]) {
    if (pending.current) return;
    pending.current = true;
    sequence.current++;
    setBusy(true);
    setError('');
    try {
      setData(await masterLobby(systemId,target,action,action === 'send' ? draft.trim() : undefined,presentation));
      if (target && action === 'send') setDrafts(d => ({...d,[target]:''}));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ação indisponível.');
    } finally { pending.current = false; setBusy(false); }
  }

  return <>
    <AppHeader activeItem="Meus Sistemas" onLogout={() => void signOut().then(() => router.replace('/'))}/>
    <main className="master-room">
      <nav><Link href="/dashboard">Meus sistemas</Link><Link href={manage}>Gerenciar chats</Link>
        <Link href={`/systems/${encodeURIComponent(systemId)}/characters`}>Jogar com personagem</Link></nav>
      <h1>Modo Mestre {data && '· ' + data.title}</h1>
      {error && <p role="alert">{error} <button className="button secondary" disabled={busy} onClick={() => void act('read',null)}>Recarregar</button></p>}
      {!data && !error && <BifrostLoading variant="panel" label="Abrindo saguão…"/>}
      {data && !chat && <Link className="button" href={manage}>Criar primeiro chat</Link>}
      {data && chat && <div className="chat-layout">
        <aside className="chat-list">
          <h2>Chats</h2>
          {data.rooms.map(r => <button key={r.id} disabled={busy} aria-pressed={chat === r.id} onClick={() => void act('read',r.id)}>{r.name}</button>)}
          <h2>Participantes ({data.members.length})</h2>
          <p>{data.members.join(' · ') || 'Nenhum personagem entrou.'}</p>
          {!!data.matches?.length && <details>
            <summary>Duelo e histórico</summary>
            {data.matches.map(match=><div key={match.arena}>
              <p>{match.first} × {match.second}</p>
              {match.decision === 'active' ? (['first','second','cancel'] as const).map(decision=>{
                const label=decision==='cancel'?'Interromper duelo':'Vitória de '+match[decision];
                return <button key={decision} disabled={busy} onClick={()=>{
                  if (window.confirm(label+'? O resultado será definitivo.')) void act('arbitrate',chat,{arena:match.arena,decision});
                }}>{label}</button>;
              }) : <strong>{match.decision==='cancel'?'Interrompido':'Vitória de '+match[match.decision]}</strong>}
            </div>)}
          </details>}
        </aside>
        <section>
          <h2>{data.rooms.find(r => r.id === chat)?.name} · {phases[data.phase]}</h2>
          <nav>
            {data.phase === 'playing' ? <button className="button secondary" disabled={busy} onClick={() => void act('paused')}>Pausar</button> :
              <button className="button" disabled={busy} onClick={() => void act('playing')}>{data.phase === 'paused' ? 'Retomar' : 'Iniciar sessão'}</button>}
            {['playing','paused'].includes(data.phase) && <button className="button secondary" disabled={busy} onClick={() => void act('ended')}>Encerrar sessão</button>}
          </nav>
          <details key={chat}>
            <summary>Personalizar o chat</summary>
            <form onSubmit={e=>{
              e.preventDefault();
              const fields=new FormData(e.currentTarget);
              void act('presentation',chat,{theme:fields.get('theme') as 'night'|'forest'|'ember',notice:String(fields.get('notice')),rules:String(fields.get('rules'))});
            }}>
              <label>Ambiente<select name="theme" defaultValue={data.presentation?.theme}>
                <option value="night">Noite</option><option value="forest">Floresta</option><option value="ember">Brasas</option>
              </select></label>
              <textarea name="notice" aria-label="Aviso fixado" maxLength={500} placeholder="Aviso fixado" defaultValue={data.presentation?.notice}/>
              <textarea name="rules" aria-label="Regras do chat" maxLength={1000} placeholder="Regras do chat" defaultValue={data.presentation?.rules}/>
              <button disabled={busy} className="button secondary">Salvar ambiente</button>
            </form>
          </details>
          {data.presentation?.notice && <p>{data.presentation.notice}</p>}
          <ol data-theme={data.presentation?.theme} className="chat-messages" ref={list} aria-live="polite">
            {data.messages.map(m => <li key={m.id}><strong>{m.author_name}</strong><p>{m.content}</p></li>)}
          </ol>
          <form onSubmit={e => {e.preventDefault(); if (draft.trim()) void act('send');}}>
            <textarea aria-label="Narração do mestre" placeholder="Narrar como Mestre…" disabled={busy} value={draft} maxLength={2000} onChange={e => setDrafts({...drafts,[chat]:e.target.value})}/>
            <button className="button" disabled={busy || !draft.trim()}>Narrar</button>
          </form>
        </section>
      </div>}
    </main>
  </>;
}
