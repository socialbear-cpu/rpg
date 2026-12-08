'use client';
import{useSystemModule}from'../system-management/system-modules-context';

import { useManagementDraft, useManagementDrafts } from '../system-management/management-drafts-provider';
import { Modal } from '../shell/modal';
import { BifrostLoading } from '../loading/bifrost-loading';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createSystemEvent, deleteSystemEvent, getSystemEvents, startSystemEvent, updateSystemEvent, type SystemEvent, type SystemEventInput } from '../../api';
import './system-events-card.css';
import{EventParticipationButton}from'./event-participants';
import{isEventOverdue}from'./events-model';

interface SystemEventsListProps {
  events: SystemEvent[];
  canManage: boolean;
  onEdit: (event: SystemEvent) => void;
  onDelete: (event: SystemEvent) => void;
  onStart?: (event: SystemEvent) => void;
  presentation?: 'default' | 'lobby';
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function SystemEventsList({ events, canManage, onEdit, onDelete, onStart, presentation = 'default' }: SystemEventsListProps) {
  if (events.length === 0) return <p className="system-events-empty">Nenhum evento foi marcado para este sistema.</p>;
  return <ol className={`system-events-list${presentation === 'lobby' ? ' system-events-list-lobby' : ''}`}>{events.map((event) => <li key={event.id}>
    <article className={`system-event${presentation === 'lobby' ? ' system-event-lobby' : ''}`}>
      {presentation === 'lobby' && <time className="system-event-calendar" dateTime={event.starts_at} aria-label={formatDate(event.starts_at)}><span>{new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(new Date(event.starts_at))}</span><strong>{new Intl.DateTimeFormat('pt-BR', { day: '2-digit' }).format(new Date(event.starts_at))}</strong><small>{new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' }).format(new Date(event.starts_at))}</small></time>}
      <div className="system-event-copy"><h3>{event.title}</h3>{presentation === 'default' && event.description && <p>{event.description}</p>}
        {isEventOverdue(event) && <p>Início atrasado</p>}
        {event.started_at && <p className="system-event-started" role="status">Evento iniciado</p>}
        {presentation === 'lobby' ? <details className="system-event-details"><summary>Ver detalhes</summary>{event.description && <p>{event.description}</p>}<dl><div><dt>Início</dt><dd>{formatDate(event.starts_at)}</dd></div><div><dt>Término</dt><dd>{formatDate(event.ends_at)}</dd></div></dl></details> : <dl><div><dt>Início</dt><dd>{formatDate(event.starts_at)}</dd></div><div><dt>Término</dt><dd>{formatDate(event.ends_at)}</dd></div></dl>}
      {event.location_name&&<p>Localidade: {event.location_name}</p>}{event.registration_enabled&&<EventParticipationButton systemId={event.game_system_id} eventId={event.id} title={event.title} canManage={canManage}/>}</div>
      {canManage && <div className="system-event-actions">{!event.started_at && onStart && <button type="button" aria-label={`Iniciar evento ${event.title}`} onClick={() => onStart(event)}>Iniciar evento</button>}<button type="button" aria-label={`Editar evento ${event.title}`} onClick={() => onEdit(event)}>Editar</button><button type="button" aria-label={`Excluir evento ${event.title}`} onClick={() => onDelete(event)}>Excluir</button></div>}
    </article>
  </li>)}</ol>;
}

function localDateTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function ActiveSystemEventsCard({ systemId, canManage = false, presentation = 'default' }: { systemId: string; canManage?: boolean; presentation?: 'default' | 'lobby' }) {
  const [events, setEvents] = useState<SystemEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [startingEventId, setStartingEventId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<SystemEvent | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const managementDisclosure = useRef<HTMLDetailsElement>(null);
  const generation = useRef(0);
  const [deleting, setDeleting] = useState<SystemEvent | null>(null);
  const drafts = useManagementDrafts();
  const revision = useRef(0);
  const snapshot = JSON.stringify([title, description, startsAt, endsAt]);
  const baseline = editing ? JSON.stringify([editing.title, editing.description ?? '', localDateTime(editing.starts_at), localDateTime(editing.ends_at)]) : JSON.stringify(['', '', '', '']);
  useManagementDraft('events', { dirty: canManage && snapshot !== baseline, saving: busy, save, discard: resetForm });

  async function refresh() {
    const request = generation.current;
    setLoading(true);
    setError(null);
    try { const result = await getSystemEvents(systemId); if (request === generation.current) setEvents(result.events.filter(event=>event.status!=='finished'&&event.status!=='cancelled')); }
    catch (reason) { if (request === generation.current) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os eventos.'); }
    finally { if (request === generation.current) setLoading(false); }
  }

  useEffect(() => { generation.current++; setEvents([]); setBusy(false); setStartingEventId(null); resetForm(); setDeleting(null); void refresh(); return () => { generation.current++; }; }, [systemId]);

  function resetForm() {
    revision.current++;
    setEditing(null); setTitle(''); setDescription(''); setStartsAt(''); setEndsAt('');
  }

  function startEditing(event: SystemEvent) {
    revision.current++;
    setEditing(event); setTitle(event.title); setDescription(event.description ?? '');
    setStartsAt(localDateTime(event.starts_at)); setEndsAt(localDateTime(event.ends_at));
    if (managementDisclosure.current) managementDisclosure.current.open = true;
  }

  async function save(event?: FormEvent<HTMLFormElement>): Promise<boolean> {
    event?.preventDefault();
    if (busy || !title.trim() || !startsAt || !endsAt || !Number.isFinite(Date.parse(startsAt)) || !Number.isFinite(Date.parse(endsAt)) || Date.parse(endsAt) <= Date.parse(startsAt)) { setError("Confira o título e as datas do evento."); return false; }
    const request = generation.current;
    const submittedRevision = revision.current;
    setBusy(true); setError(null);
    const input: SystemEventInput = { title: title.trim(), description: description.trim() || null, starts_at: new Date(startsAt).toISOString(), ends_at: new Date(endsAt).toISOString() };
    try {
      if (editing) await updateSystemEvent(systemId, editing.id, {...input,expected_revision:editing.revision});
      else await createSystemEvent(systemId, input);
      if (request !== generation.current) return false;
      if (revision.current !== submittedRevision) return false;
      resetForm();
      if (managementDisclosure.current) managementDisclosure.current.open = false;
      await refresh();
      return true;
    } catch (reason) { if (request === generation.current) setError(reason instanceof Error ? reason.message : 'Não foi possível salvar o evento.'); return false; }
    finally { if(request===generation.current)setBusy(false); }
  }

  async function remove(event: SystemEvent) {
    const request=generation.current;
    setBusy(true); setError(null);
    try { await deleteSystemEvent(systemId, event.id,event.revision); if(request!==generation.current)return; setDeleting(null); await refresh(); }
    catch (reason) { if(request===generation.current)setError(reason instanceof Error ? reason.message : 'Não foi possível excluir o evento.'); }
    finally { if(request===generation.current)setBusy(false); }
  }

  async function start(event: SystemEvent) {
    const request=generation.current;
    setStartingEventId(event.id); setError(null);
    try { await startSystemEvent(systemId, event.id,event.revision); if(request===generation.current)await refresh(); }
    catch (reason) { if(request===generation.current)setError(reason instanceof Error ? reason.message : 'Não foi possível iniciar o evento.'); }
    finally { if(request===generation.current)setStartingEventId(null); }
  }

  return <section className={`system-events-card${presentation === 'lobby' ? ' system-events-card-lobby' : ''}`} aria-labelledby="system-events-heading">
    <header><div><p className="system-events-eyebrow">AGENDA DO SISTEMA</p><h2 id="system-events-heading">{presentation === 'lobby' ? 'Acontece no mundo' : 'Próximo encontro'}</h2></div></header>
    {canManage && <details className="system-events-management" ref={managementDisclosure}><summary>{editing ? 'Editar evento' : 'Gerenciar eventos'}</summary><form className="system-events-form" onSubmit={(event) => void save(event)}>
      <h3>{editing ? 'Editar evento' : 'Novo evento'}</h3>
      <fieldset disabled={busy} style={{display:'contents'}}>
      <label>Título<input required minLength={1} maxLength={120} value={title} onChange={(event) => {revision.current++;setTitle(event.target.value);}} /></label>
      <label>Descrição (opcional)<textarea maxLength={2000} value={description} onChange={(event) => {revision.current++;setDescription(event.target.value);}} /></label>
      <div className="system-events-dates"><label>Início<input required type="datetime-local" value={startsAt} onChange={(event) => {revision.current++;setStartsAt(event.target.value);}} /></label><label>Término<input required type="datetime-local" value={endsAt} onChange={(event) => {revision.current++;setEndsAt(event.target.value);}} /></label></div>
      <div className="system-events-form-actions"><button type="submit" disabled={busy || !startsAt || !endsAt}>{busy ? <BifrostLoading variant="inline" label="Salvando…" /> : editing ? 'Salvar evento' : 'Criar evento'}</button>{editing && <button type="button" disabled={busy} onClick={()=>drafts?drafts.requestNavigation(resetForm,['events']):resetForm()}>Cancelar edição</button>}</div>
      </fieldset>
    </form></details>}
    {error && <p role="alert" className="system-events-error">{error}</p>}
    {loading ? <BifrostLoading variant="panel" label="Carregando eventos…" /> : <SystemEventsList events={events} canManage={canManage && !busy} presentation={presentation} onEdit={event=>drafts?drafts.requestNavigation(()=>startEditing(event),['events']):startEditing(event)} onDelete={setDeleting} onStart={(event) => { if (startingEventId !== event.id) void start(event); }} />}
    <Modal open={Boolean(deleting)} onClose={() => { if (!busy) setDeleting(null); }} busy={busy} title="Excluir evento?" actions={<><button type="button" data-modal-autofocus disabled={busy} onClick={() => setDeleting(null)}>Cancelar</button><button type="button" className="button danger" disabled={busy} onClick={() => { if (deleting) void remove(deleting); }}>Excluir evento</button></>}><p>O evento {deleting?.title} será excluído permanentemente.</p>{error && <p role="alert">{error}</p>}</Modal>
  </section>;
}

export function SystemEventsCard(props:Parameters<typeof ActiveSystemEventsCard>[0]){const enabled=useSystemModule('events');return enabled?<ActiveSystemEventsCard {...props}/>:null;}
