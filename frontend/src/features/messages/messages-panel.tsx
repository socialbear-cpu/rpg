'use client';

import { BifrostLoading } from '../loading/bifrost-loading';

import { useEffect, useMemo, useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, changeSocialGroupMember, getDirectMessages, getSocialGroup, leaveSocialGroup, renameSocialGroup, searchSocialProfiles, sendDirectMessage, sendSocialGroupMessage, transferSocialGroup, type SocialGroup, type SocialGroupMember, type SocialProfile } from '../../api';
import { hasSession } from '../../supabase-auth';
import { clearChatDraftIfUnchanged, emptyChatDrafts, updateChatDraft } from '../chats/chat-state';
import { GroupCreationForm } from './group-creation-form';
import { GroupAdministration } from './group-administration';
import { useGroupCreation } from './use-group-creation';
import { SystemMessagesConversation } from './system-messages';
import { UiIcon } from '../shell/ui-icon';
import { MessageInboxList } from './message-inbox-list';
import { filterMessageInbox, loadMessageInbox, messageEntryKey, readMessageMarkers, saveMessageMarkers, unreadMessageEntries, updateInboxAfterSend, type MessageInboxEntry, type MessageReadMarkers } from './message-inbox';
import './messages.css';

const fullDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const clock = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' });
interface AccountMessage { id: string; sender_user_id: string; content: string; created_at: string; }
type Selection = { type: 'direct' | 'group'; id: string; name: string } | { type: 'system'; id: string; name: string; systemId: string; systemName: string };
const keyOf = (selection: Selection | null) => selection ? `${selection.type}:${selection.id}` : '';

export function MessagesConversation({ title, messages, members, userId, draft, busy, onDraft, onSend }: {
  title: string; messages: AccountMessage[]; members: SocialGroupMember[]; userId: string; draft: string; busy: boolean;
  onDraft: (value: string) => void; onSend: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const timeline = useRef<HTMLOListElement>(null);
  const follow = useRef(true);
  const names = useMemo(() => new Map(members.map(member => [member.user_id, member.display_name])), [members]);
  useEffect(() => {
    const list = timeline.current;
    if (list && (follow.current || messages.at(-1)?.sender_user_id === userId)) list.scrollTop = list.scrollHeight;
  }, [messages, userId]);
  const rows = useMemo(() => messages.map(message => <li key={message.id} data-own={message.sender_user_id === userId}>
      <div className="messages-message-meta"><strong>{names.get(message.sender_user_id) ?? (message.sender_user_id === userId ? 'Você' : 'Jogador')}</strong>
      <time dateTime={message.created_at} title={fullDate.format(new Date(message.created_at))} aria-label={fullDate.format(new Date(message.created_at))}>{clock.format(new Date(message.created_at))}</time></div>
      <p>{message.content}</p>
    </li>), [messages, names, userId]);
  return <section className="messages-conversation" aria-label={`Conversa ${title}`}>
    <ol ref={timeline} tabIndex={0} onScroll={event => {
      const list = event.currentTarget;
      follow.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48;
    }} className="messages-timeline" aria-label={`Histórico de ${title}`} aria-live="polite" aria-relevant="additions">{rows}</ol>
    {messages.length === 0 && <p>Nenhuma mensagem ainda.</p>}
    <p className="messages-sending-as">Conta Bifrost · Enter envia · Shift + Enter quebra a linha</p>
    <form className="messages-composer" onSubmit={onSend}><label className="messages-sr-only" htmlFor="account-message">Mensagem para {title}</label>
      <textarea id="account-message" onKeyDown={event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && !window.matchMedia?.('(pointer: coarse)').matches) {
          event.preventDefault();
          if (!busy && draft.trim()) event.currentTarget.form?.requestSubmit();
        }
      }} required maxLength={2000} rows={1} placeholder={`Mensagem para ${title}…`} value={draft} onChange={event => onDraft(event.target.value)} readOnly={busy} />
      <button type="submit" className="messages-send" aria-label="Enviar mensagem" disabled={busy || !draft.trim()}>{busy ? <BifrostLoading variant="inline" label="Enviando…" /> : <UiIcon name="send" />}</button>
    </form>
  </section>;
}

export function MessagesPanel({ target, headingId, onClose, onUnreadChange, active: panelActive = true }: { target?: { id: string }; headingId?: string; onClose?: () => void; onUnreadChange?: (count: number) => void; active?: boolean } = {}) {
  const router = useRouter();
  const localId = useId(), heading = useRef<HTMLHeadingElement>(null);
  const loadedUser = useRef('');
  const groupMutation = useRef<symbol | null>(null);
  const [userId, setUserId] = useState(''), [userName, setUserName] = useState('Você');
  const [entries, setEntries] = useState<MessageInboxEntry[]>([]), [markers, setMarkers] = useState<MessageReadMarkers>({});
  const roomCharacters = useRef(new Map<string, string>());
  const [filtersOpen, setFiltersOpen] = useState(false), [filter, setFilter] = useState<'all' | MessageInboxEntry['type']>('all'), [onlyUnread, setOnlyUnread] = useState(false);
  const [warning, setWarning] = useState(''), [systemRead, setSystemRead] = useState({ key: '', at: '' });
  const [selected, setSelected] = useState<Selection | null>(null), [loadedKey, setLoadedKey] = useState('');
  const [messages, setMessages] = useState<AccountMessage[]>([]), [members, setMembers] = useState<SocialGroupMember[]>([]), [group, setGroup] = useState<SocialGroup | null>(null);
  const [query, setQuery] = useState(''), [results, setResults] = useState<SocialProfile[]>([]), [searching, setSearching] = useState(false);
  const [groupName, setGroupName] = useState(''), [creatingGroup, setCreatingGroup] = useState(false);
  const [drafts, setDrafts] = useState(emptyChatDrafts), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [loadingConversation, setLoadingConversation] = useState(false), [error, setError] = useState(''), [reload, setReload] = useState(0);
  const draftKeys = new Set(Object.keys(drafts.values).filter(key => drafts.values[key]?.trim()));
  const [threadRetry, setThreadRetry] = useState(0);
  const [memberQuery, setMemberQuery] = useState('');
  const [wide, setWide] = useState(false);
  const handled = useRef<typeof target>(undefined);
  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia('(min-width: 840px)');
    const resize = () => setWide(media.matches);
    resize();
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  const selectedKey = keyOf(selected), currentKey = useRef(selectedKey);
  currentKey.current = selectedKey;
  const ready = loadedKey === selectedKey && selectedKey !== '';
  const owner = ready && group?.owner_user_id === userId;
  const unread = useMemo(() => unreadMessageEntries(entries, markers), [entries, markers]);
  const unreadCount = unread.length;
  const unreadSummary = unreadCount === 0 ? 'Nenhuma conversa não lida.' :
    unreadCount === 1 ? '1 conversa não lida.' : unreadCount + ' conversas não lidas.';
  const visibleEntries = useMemo(() => filterMessageInbox(onlyUnread ? unread : entries, query, filter), [onlyUnread, unread, entries, query, filter]);
  const creation = useGroupCreation({
    accountId: userId, open: creatingGroup, panelActive, selectedKey, blocked: busy, onError: setError,
    onCreated: created => {
      setCreatingGroup(false); setSelected({ type: 'group', id: created.id, name: created.name }); setReload(value => value + 1);
    },
  });
  const panelBusy = busy || creation.busy;

  // Group responses belong to the account, view and panel lifecycle that started them.
  useEffect(() => () => {
    if (groupMutation.current) { groupMutation.current = null; setBusy(false); }
  }, [creatingGroup, panelActive, selectedKey, userId]);

  useEffect(() => { onUnreadChange?.(unread.length); }, [entries, markers, onUnreadChange]);
  useEffect(() => { if (userId) saveMessageMarkers(userId, markers); }, [markers, userId]);
  useEffect(() => {
    const readAt = selected?.type === 'system' ? systemRead.key === selectedKey ? systemRead.at : '' : ready ? messages.at(-1)?.created_at : '';
    if (!panelActive || (target && target !== handled.current) || !readAt || !selectedKey || readAt <= (markers[selectedKey] ?? '')) return;
    setMarkers(current => ({ ...current, [selectedKey]: readAt }));
  }, [panelActive, ready, messages, systemRead, selectedKey, selected?.type, markers]);
  const openingDirect = Boolean(target && target !== handled.current);
  useEffect(() => { setMemberQuery(''); }, [selectedKey]);
  const inboxElement = useRef<HTMLDivElement>(null);
  const returnKey = useRef('');
  useEffect(() => {
    if (!selectedKey && !creatingGroup && returnKey.current) {
      const rows = inboxElement.current?.querySelectorAll<HTMLButtonElement>('[data-conversation]');
      const previous = Array.from(rows ?? []).find(row => row.dataset.conversation === returnKey.current);
      returnKey.current = '';
      // Reading a conversation can remove its row from the unread filter.
      (previous ?? inboxElement.current?.querySelector('input') ?? heading.current)?.focus();
      return;
    }
    heading.current?.focus();
  }, [selectedKey, creatingGroup]);

  useEffect(() => {
    if (!panelActive) return;
    if (!hasSession()) { router.replace('/'); return; }
    let mounted = true; setLoading(true); setError('');
    if (openingDirect) {
      setSelected(null); setCreatingGroup(false); setQuery(''); setFilter('all'); setOnlyUnread(false);
    }
    loadMessageInbox().then(({ profile, entries: inbox, warning: notice }) => {
      if (!mounted) return;
      const sameAccount = loadedUser.current === profile.user_id;
      if (loadedUser.current && !sameAccount) {
        setSelected(null); roomCharacters.current.clear(); setDrafts(emptyChatDrafts);
        setCreatingGroup(false); setGroupName(''); setQuery(''); setResults([]);
      }
      if (target && target !== handled.current) {
        const match = inbox.find(entry => entry.type === 'direct' && entry.id === target.id);
        if (match) {
          handled.current = target;
          setSelected(match);
        } else setError('Conversa indisponível. Atualize a lista para tentar novamente.');
      }
      loadedUser.current = profile.user_id;
      const savedMarkers = readMessageMarkers(profile.user_id);
      setUserId(profile.user_id); setUserName(profile.display_name); setEntries(inbox); setWarning(notice);
      setMarkers(current => sameAccount ? { ...savedMarkers, ...current } : savedMarkers);
    }).catch(reason => { if (mounted) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar suas conversas.'); }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [router, reload, panelActive, target]);

  useEffect(() => {
    let active = true; setResults([]);
    const term = query.trim();
    if (!panelActive || !userId || creatingGroup || (selected && !wide) || term.length < 2 || onlyUnread || (filter !== 'all' && filter !== 'direct')) { setSearching(false); return; }
    setSearching(true);
    const timeout = setTimeout(() => {
      searchSocialProfiles(term).then(value => { if (active) setResults(value.results.filter(profile => profile.user_id !== userId)); })
        .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Não foi possível buscar jogadores.'); }).finally(() => { if (active) setSearching(false); });
    }, 250);
    return () => { active = false; clearTimeout(timeout); };
  }, [query, userId, filter, reload, threadRetry, panelActive, creatingGroup, wide, Boolean(selected), onlyUnread]);

  const [memberResults, setMemberResults] = useState<SocialProfile[]>([]);
  useEffect(() => {
    setMemberResults([]);
    if (!panelActive || !owner || memberQuery.trim().length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      void searchSocialProfiles(memberQuery.trim()).then(value => {
        if (active) setMemberResults(value.results.filter(profile => profile.user_id !== userId));
      }).catch(() => { if (active) setError('Não foi possível buscar jogadores.'); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [memberQuery, owner, userId, panelActive, selectedKey, threadRetry]);

  useEffect(() => {
    if (!panelActive) return;
    let active = true; setMessages([]); setMembers([]); setGroup(null); setLoadedKey('');
    if (!openingDirect) setError('');
    if (!selected || selected.type === 'system' || openingDirect) return;
    const selection = selected; setLoadingConversation(true);
    async function load() {
      try {
        if (selection.type === 'group') {
          const value = await getSocialGroup(selection.id);
          if (active) { setGroup(value.group); setGroupName(value.group.name); setMembers(value.members); setMessages(value.messages); }
        } else {
          const value = await getDirectMessages(selection.id);
          if (active) { setMessages(value.messages); setMembers([{ user_id: selection.id, display_name: selection.name, username: null }, { user_id: userId, display_name: userName, username: null }]); }
        }
        if (active) setLoadedKey(keyOf(selection));
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Não foi possível carregar a conversa.');
          if (reason instanceof ApiError && [403, 404].includes(reason.status)) setDrafts(current => updateChatDraft(current, selectedKey, ''));
        }
      } finally { if (active) setLoadingConversation(false); }
    }
    void load(); return () => { active = false; };
  }, [selectedKey, reload, threadRetry, userId, userName, panelActive]);

  // Only the visible thread polls. Keep the current scroll position and draft.
  useEffect(() => {
    if (!panelActive || openingDirect || !ready || busy || !selected || selected.type === 'system') return;
    const thread = selected;
    let active = true, reading = false;
    async function refresh() {
      if (document.hidden || reading) return;
      reading = true;
      try {
        const value = thread.type === 'direct' ? await getDirectMessages(thread.id) : await getSocialGroup(thread.id);
        if (!active) return;
        setMessages(previous => previous.at(-1)?.id === value.messages.at(-1)?.id && previous.length === value.messages.length ? previous : value.messages);
        if ('members' in value) { setMembers(current => JSON.stringify(current) === JSON.stringify(value.members) ? current : value.members); setGroup(value.group); }
      } catch (reason) {
        if (active && reason instanceof ApiError && [403, 404].includes(reason.status)) handleFailure(reason, selectedKey);
      } finally { reading = false; }
    }
    const timer = setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [selectedKey, panelActive, ready, busy, userId]);

  useEffect(() => {
    const last = messages.at(-1);
    if (!ready || !last || !selected || selected.type === 'system') return;
    setEntries(current => {
      const existing = current.find(item => messageEntryKey(item) === selectedKey);
      if (existing && existing.updatedAt >= last.created_at) return current;
      const base = existing ? current : [...current, {
        type: selected.type, id: selected.id, name: selected.name, source: selected.type === 'group' ? 'Grupo' : 'Mensagem direta',
        preview: '', updatedAt: '', incomingAt: '',
      }];
      return updateInboxAfterSend(base, selectedKey, last.content, last.created_at);
    });
  }, [messages, ready, selectedKey]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected || selected.type === 'system' || !ready || panelBusy) return;
    let sent = false;
    const selection = selected, key = selectedKey, content = (drafts.values[key] ?? '').trim(), version = drafts.versions[key] ?? 0;
    if (!content) return;
    setBusy(true); setError('');
    try {
      if (selection.type === 'group') {
        const value = await sendSocialGroupMessage(selection.id, content);
        if (currentKey.current === key) setMessages(current => [...current, value.message]);
      } else {
        await sendDirectMessage(selection.id, content);
      }
      // A failed refresh must not put a confirmed message back in the composer.
      sent = true;
      if (loadedUser.current !== userId) return;
      setDrafts(current => clearChatDraftIfUnchanged(current, key, version));
      if (selection.type === 'direct' && currentKey.current === key) {
        const value = await getDirectMessages(selection.id);
        if (currentKey.current === key && loadedUser.current === userId) setMessages(value.messages);
      }
      if (currentKey.current !== key) {
        setEntries(current => updateInboxAfterSend(current, key, content, new Date().toISOString()));
      }
    } catch (reason) {
      if (loadedUser.current !== userId) return;
      handleFailure(reason, key);
      if (sent && currentKey.current === key) setError('Mensagem enviada. Não foi possível atualizar as conversas.');
    }
    finally { setBusy(false); }
  }
  function handleFailure(reason: unknown, key: string) {
    if (currentKey.current !== key) return;
    setError(reason instanceof Error ? reason.message : 'Não foi possível concluir a ação.');
    if (reason instanceof ApiError && [403, 404].includes(reason.status)) { setMessages([]); setMembers([]); setGroup(null); setLoadedKey(''); setDrafts(current => updateChatDraft(current, key, '')); }
  }
  async function groupAction(action: () => Promise<unknown>, leaving = false) {
    if (!panelActive || groupMutation.current || panelBusy) return;
    const mutation = Symbol(); groupMutation.current = mutation;
    const key = selectedKey; setBusy(true); setError('');
    try {
      await action();
      if (groupMutation.current !== mutation) return;
      if (currentKey.current === key && leaving) { setSelected(null); setMessages([]); setDrafts(current => updateChatDraft(current, key, '')); }
      setReload(value => value + 1);
    } catch (reason) { if (groupMutation.current === mutation) handleFailure(reason, key); }
    finally { if (groupMutation.current === mutation) { groupMutation.current = null; setBusy(false); } }
  }
  function selectConversation(entry: MessageInboxEntry) {
    handled.current = target;
    setSelected(entry);
  }

  return <section data-split={wide && selected && !creatingGroup ? true : undefined} className="messages-panel" aria-label="Conversas e grupos">
    <header className="messages-popup-heading"><div>
      {(selected || creatingGroup) && <button type="button" className="messages-icon-button" aria-label="Voltar às conversas" onClick={() => { returnKey.current = selectedKey; setSelected(null); setCreatingGroup(false); }}><UiIcon name="back" /></button>}
      <h2 id={headingId ?? localId} ref={heading} tabIndex={-1} data-messages-heading>{creatingGroup ? 'Novo grupo' : selected ? selected.type === 'group' && ready ? group?.name ?? selected.name : selected.name : 'Mensagens'}</h2>
    </div>{onClose && <button type="button" className="messages-icon-button" aria-label="Fechar" onClick={onClose}><UiIcon name="close" /></button>}</header>
    {selected && <p className="messages-origin">{selected.type === 'system' ? `Sistema · ${selected.systemName} / ${selected.name}` : selected.type === 'group' ? 'Grupo' : 'Mensagem direta'}</p>}
    {error && <p className="messages-feedback" role="alert">{error}<button type="button" onClick={() => selected && selected.type !== 'system' ? setThreadRetry(value => value + 1) : setReload(value => value + 1)}>Tentar novamente</button></p>}
    {creatingGroup && <div className="messages-create-group" id="new-group-panel"><GroupCreationForm name={creation.name} friends={creation.friends} selectedIds={creation.selectedIds} loading={creation.loading} error={creation.error} busy={panelBusy}
      onNameChange={creation.setName} onToggleFriend={creation.toggleFriend}
      onSubmit={event => void creation.submit(event)} onCancel={() => setCreatingGroup(false)} onRetry={creation.retry} /></div>}
    {selected?.type === 'system' && <div className="messages-detail" key={selectedKey}>
      <SystemMessagesConversation systemId={selected.systemId} chatId={selected.id} active={panelActive} reloadToken={reload}
        initialCharacterId={roomCharacters.current.get(selectedKey)}
        onCharacterChange={id => roomCharacters.current.set(selectedKey, id)}
        onMessagesRead={at => setSystemRead({ key: selectedKey, at })}
        onMessageSent={message => setEntries(current => updateInboxAfterSend(current, selectedKey, message.content, message.created_at))} />
    </div>}
    {selected && selected.type !== 'system' && <div className="messages-detail">{loadingConversation ? <BifrostLoading variant="panel" label="Carregando mensagens…" /> : ready && <>
      <MessagesConversation key={selectedKey} title={group?.name ?? selected.name} messages={messages} members={members} userId={userId} draft={drafts.values[selectedKey] ?? ''} busy={panelBusy} onDraft={value => setDrafts(current => updateChatDraft(current, selectedKey, value))} onSend={event => void send(event)} />
      {group && <GroupAdministration ownerId={group.owner_user_id} userId={userId} canManage={owner} members={members} name={groupName} query={memberQuery} results={memberResults} busy={panelBusy}
        onNameChange={setGroupName} onQueryChange={setMemberQuery}
        onRename={() => void groupAction(() => renameSocialGroup(group.id, groupName))}
        onMemberChange={(memberId, add) => void groupAction(() => changeSocialGroupMember(group.id, memberId, add))}
        onTransfer={memberId => void groupAction(() => transferSocialGroup(group.id, memberId))}
        onLeave={() => void groupAction(() => leaveSocialGroup(group.id), true)} />}
    </>}</div>}
    {!creatingGroup && <div ref={inboxElement} hidden={Boolean(selected && !wide)} className="messages-inbox">
      <span className="messages-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {panelActive && !loading && !selected && !error && !warning ? unreadSummary : ''}
      </span>
      <div className="messages-search"><UiIcon name="search" /><input aria-label="Buscar conversas ou jogadores" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar conversas…" />
        <button type="button" className="messages-icon-button" aria-label="Filtrar conversas" aria-expanded={filtersOpen} aria-controls={`${localId}-filters`} onClick={() => setFiltersOpen(value => !value)}><UiIcon name="filter" /></button>
      </div>
      <div className="messages-filters" id={`${localId}-filters`} hidden={!filtersOpen}>
        <label>Origem<select value={filter} onChange={event => setFilter(event.target.value as typeof filter)}><option value="all">Todas as origens</option><option value="system">Sistemas</option><option value="direct">Diretas</option><option value="group">Grupos</option></select></label>
        <label className="messages-unread-filter"><input type="checkbox" checked={onlyUnread} onChange={event => setOnlyUnread(event.target.checked)} />Não lidas neste navegador</label>
      </div>
      <div className="messages-filter-actions"><button type="button" disabled={panelBusy} aria-expanded={creatingGroup} aria-controls="new-group-panel" onClick={() => { setSelected(null); setCreatingGroup(true); }}>Novo grupo</button><button type="button" disabled={panelBusy || loading} onClick={() => setReload(value => value + 1)}>Atualizar conversas</button></div>
      {warning && <p className="messages-feedback" role="status">{warning}</p>}
      {loading ? <BifrostLoading variant="panel" label="Carregando conversas…" /> : <>
        <MessageInboxList key={JSON.stringify([filter, onlyUnread, query])} draftKeys={draftKeys} selectedKey={selectedKey} entries={visibleEntries} markers={markers} onSelect={selectConversation} />
        {!error && !searching && visibleEntries.length === 0 && <p className="messages-empty">{query || onlyUnread || filter !== 'all' ? 'Nenhuma conversa encontrada.' : 'Busque um jogador para começar uma conversa.'}</p>}
      </>}
      {searching && <BifrostLoading variant="inline" label="Buscando jogadores…" />}
      {results.length > 0 && <section className="messages-player-results" aria-label="Jogadores encontrados"><h3>Jogadores</h3><ul>{results.filter(profile => !visibleEntries.some(entry => entry.type === 'direct' && entry.id === profile.user_id)).map(profile => <li key={profile.user_id}><button type="button" onClick={() => setSelected({ type: 'direct', id: profile.user_id, name: profile.display_name })}><strong>{profile.display_name}</strong><small>@{profile.username} · Conversar</small></button></li>)}</ul></section>}
    </div>}
  </section>;
}
