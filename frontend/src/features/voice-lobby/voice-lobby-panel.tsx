'use client';

import type { FormEvent } from 'react';
import type { VoiceLobbyData, VoiceTable } from '../../api';
import { BifrostLoading } from '../loading/bifrost-loading';
import { UiIcon } from '../shell/ui-icon';

export interface VoiceLobbyPanelProps {
  data: VoiceLobbyData | null; loading: boolean; error: string | null; busy: boolean; characterId: string;
  draft: string; onDraftChange: (value: string) => void; onSend: (event: FormEvent<HTMLFormElement>) => void;
  onEnter: (tableId: string) => void; onCreate: () => void; onRetry: () => void;
  connected?: boolean;
}

export function canReviewVoiceTable(table: VoiceTable) {
  const room = table.chat;
  const full = room.max_players !== null && room.player_count >= room.max_players && !room.has_player_seat;
  return table.phase === 'closed' ? room.is_member && room.permissions.view || room.can_manage : full && room.can_manage;
}

export function VoiceLobbyPanel({ data, loading, error, busy: actionPending, characterId, draft, onDraftChange, onSend, onEnter, onCreate, onRetry, connected = true }: VoiceLobbyPanelProps) {
  const busy = actionPending || !connected;
  if (loading) return <BifrostLoading variant="panel" label="Carregando mesas e chat do sistema…" />;
  return <>
    {error && <p className="voice-error" role="alert">{error}<button type="button" onClick={onRetry} disabled={actionPending}>Tentar novamente</button></p>}
    {data && <div className="voice-lobby-grid">
      <section aria-labelledby="voice-tables-heading"><header className="voice-section-heading"><div><h2 id="voice-tables-heading">Mesas do sistema</h2><p>Escolha uma mesa para jogar.</p></div>{data.can_manage && <button type="button" className="voice-create" onClick={onCreate} disabled={busy}>+ Criar mesa</button>}</header>
        {data.tables.length === 0 ? <p className="voice-empty">Nenhuma mesa criada.{data.can_manage ? ' Crie a primeira mesa para reunir seu grupo.' : 'O dono ou um moderador pode criar uma mesa para o grupo.'}</p> : <div className="voice-tables">{data.tables.map(table => {
          const room = table.chat;
          const full = room.max_players !== null && room.player_count >= room.max_players && !room.has_player_seat;
          const closed = table.phase === 'closed';
          const canReview = canReviewVoiceTable(table);
          return <article className="voice-table-card" key={room.id}>
            <div className="voice-table-meta"><span><UiIcon name={table.phase === 'playing' ? 'microphone' : 'users'} />{closed ? 'Encerrada' : table.phase === 'playing' ? 'Em sessão' : 'Reunindo o grupo'}</span><span>{room.player_count} / {room.max_players ?? 'sem limite'} jogadores</span></div>
            <h3>{room.name}</h3><p>Mestre {table.host_name}{room.description && ` · ${room.description}`}</p>
            <div className="voice-table-bottom"><div className="voice-participants" aria-label="Participantes da mesa">{table.participants.slice(0, 5).map(p => <span className="voice-avatar" key={p.character_id} title={p.character_name} aria-label={p.character_name}>{p.character_name.charAt(0).toLocaleUpperCase('pt-BR')}</span>)}{table.participants.length > 5 && <span>+{table.participants.length - 5}</span>}{room.is_member && <small>Você está nesta mesa</small>}</div>
              <button type="button" className={room.is_member ? 'voice-primary' : undefined} disabled={busy || (!canReview && (closed || full || !room.permissions.enter))} onClick={() => onEnter(room.id)}>{canReview ? 'Ver mesa' : closed ? 'Mesa encerrada' : room.is_member ? 'Voltar à mesa' : full ? 'Mesa completa' : 'Entrar na mesa'}</button>
            </div>
          </article>;
        })}</div>}
      </section>
      <section className="voice-system-chat" aria-labelledby="voice-chat-heading"><header><h2 id="voice-chat-heading">Chat do sistema</h2><p>Um espaço para todos os jogadores.</p></header>
        <ol className="voice-system-messages" aria-label="Mensagens do sistema" aria-live="polite">{data.messages.length === 0 && <li className="voice-empty">Nenhuma mensagem ainda. Converse com o grupo.</li>}{data.messages.map(message => <li className="voice-system-message" key={message.id}><span className="voice-avatar" aria-hidden="true">{message.character_name.charAt(0).toLocaleUpperCase('pt-BR')}</span><div><strong>{message.character_name}{message.character_id === characterId && <small> · Você</small>}</strong><p>{message.content}</p></div></li>)}</ol>
        <form className="voice-composer" onSubmit={onSend}><label className="voice-sr-only" htmlFor="voice-system-message">Mensagem para o sistema</label><textarea id="voice-system-message" value={draft} onChange={event => onDraftChange(event.target.value)} placeholder="Conversar com o sistema…" rows={1} maxLength={2000} disabled={busy} required /><button type="submit" className="voice-primary" aria-label="Enviar mensagem" disabled={busy || !draft.trim()}><UiIcon name="send" /></button></form>
      </section>
    </div>}
  </>;
}
