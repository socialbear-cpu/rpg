'use client';

import { BifrostLoading } from '../loading/bifrost-loading';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, changeSocialGroupMember, createSocialGroup, getDirectMessages, getMyFriends, getSocialGroup, leaveSocialGroup, renameSocialGroup, searchSocialProfiles, sendDirectMessage, sendSocialGroupMessage, transferSocialGroup, type SocialGroup, type SocialGroupMember, type SocialProfile } from '../../api';
import { hasSession } from '../../supabase-auth';
import { clearChatDraftIfUnchanged, emptyChatDrafts, updateChatDraft } from '../chats/chat-state';
import { GroupCreationForm } from './group-creation-form';
import { SystemMessagesConversation } from './system-messages';
import { UiIcon } from '../shell/ui-icon';
import { MessageInboxList } from './message-inbox-list';
import { filterMessageInbox, loadMessageInbox, messageEntryKey, readMessageMarkers, saveMessageMarkers, unreadMessageEntries, updateInboxAfterSend, type MessageInboxEntry, type MessageReadMarkers } from './message-inbox';
import './messages.css';

interface AccountMessage { id: string; sender_user_id: string; content: string; created_at: string; }
type Selection = { type: 'direct' | 'group'; id: string; name: string } | { type: 'system'; id: string; name: string; systemId: string; systemName: string };
const keyOf = (selection: Selection | null) => selection ? `${selection.type}:${selection.id}` : '';

export function MessagesConversation({ title, messages, members, userId, draft, busy, onDraft, onSend }: {
  title: string; messages: AccountMessage[]; members: SocialGroupMember[]; userId: string; draft: string; busy: boolean;
  onDraft: (value: string) => void; onSend: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return <section className="messages-conversation" aria-label={`Conversa ${title}`}>
    <ol className="messages-timeline" aria-live="polite">{messages.map(message => <li key={message.id} data-own={message.sender_user_id === userId}>
      <div className="messages-message-meta"><strong>{members.find(member => member.user_id === message.sender_user_id)?.display_name ?? (message.sender_user_id === userId ? 'Você' : 'Jogador')}</strong>
      <time dateTime={message.created_at} title={new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(message.created_at))} aria-label={new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(message.created_at))}>{new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' }).format(new Date(message.created_at))}</time></div>
      <p>{message.content}</p>
    </li>)}</ol>
    {messages.length === 0 && <p>Nenhuma mensagem ainda.</p>}
    <p className="messages-sending-as">Enviando pela sua conta Bifrost</p>
    <form className="messages-composer" onSubmit={onSend}><label className="messages-sr-only" htmlFor="account-message">Mensagem para {title}</label>
      <textarea id="account-message" required maxLength={2000} rows={1} placeholder={`Mensagem para ${title}…`} value={draft} onChange={event => onDraft(event.target.value)} disabled={busy} />
      <button type="submit" className="messages-send" aria-label="Enviar mensagem" disabled={busy || !draft.trim()}>{busy ? <BifrostLoading variant="inline" label="Enviando…" /> : <UiIcon name="send" />}</button>
    </form>
  </section>;
}

export function MessagesPanel({ headingId, onClose, onUnreadChange, active: panelActive = true }: { headingId?: string; onClose?: () => void; onUnreadChange?: (count: number) => void; active?: boolean } = {}) {
  const router = useRouter();
  const localId = useId(), heading = useRef<HTMLHeadingElement>(null);
  const loadedUser = useRef('');
  const [userId, setUserId] = useState(''), [userName, setUserName] = useState('Você');
  const [entries, setEntries] = useState<MessageInboxEntry[]>([]), [markers, setMarkers] = useState<MessageReadMarkers>({});
  const [openedRooms, setOpenedRooms] = useState<Extract<MessageInboxEntry, { type: 'system' }>[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false), [filter, setFilter] = useState<'all' | MessageInboxEntry['type']>('all'), [onlyUnread, setOnlyUnread] = useState(false);
  const [warning, setWarning] = useState(''), [systemRead, setSystemRead] = useState({ key: '', at: '' });
  const [selected, setSelected] = useState<Selection | null>(null), [loadedKey, setLoadedKey] = useState('');
  const [messages, setMessages] = useState<AccountMessage[]>([]), [members, setMembers] = useState<SocialGroupMember[]>([]), [group, setGroup] = useState<SocialGroup | null>(null);
  const [query, setQuery] = useState(''), [results, setResults] = useState<SocialProfile[]>([]), [searching, setSearching] = useState(false);
  const [newName, setNewName] = useState(''), [picked, setPicked] = useState<SocialGroupMember[]>([]), [groupName, setGroupName] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false), [friends, setFriends] = useState<SocialGroupMember[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(true), [friendsError, setFriendsError] = useState(''), [friendsReload, setFriendsReload] = useState(0);
  const [drafts, setDrafts] = useState(emptyChatDrafts), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [loadingConversation, setLoadingConversation] = useState(false), [error, setError] = useState(''), [reload, setReload] = useState(0);
  const selectedKey = keyOf(selected), currentKey = useRef(selectedKey);
  currentKey.current = selectedKey;
  const ready = loadedKey === selectedKey && selectedKey !== '';
  const owner = ready && group?.owner_user_id === userId;
  const unread = unreadMessageEntries(entries, markers);
  const visibleEntries = filterMessageInbox(onlyUnread ? unread : entries, query, filter);

  useEffect(() => { onUnreadChange?.(unread.length); }, [entries, markers, onUnreadChange]);
  useEffect(() => { if (userId) saveMessageMarkers(userId, markers); }, [markers, userId]);
  useEffect(() => {
    const readAt = selected?.type === 'system' ? systemRead.key === selectedKey ? systemRead.at : '' : ready ? messages.at(-1)?.created_at : '';
    if (!panelActive || !readAt || !selectedKey || readAt <= (markers[selectedKey] ?? '')) return;
    setMarkers(current => ({ ...current, [selectedKey]: readAt }));
  }, [panelActive, ready, messages, systemRead, selectedKey, selected?.type, markers]);
  useEffect(() => { heading.current?.focus(); }, [selectedKey, creatingGroup]);

  useEffect(() => {
    if (!panelActive) return;
    if (!hasSession()) { router.replace('/'); return; }
    let mounted = true; setLoading(true); setError('');
    loadMessageInbox().then(({ profile, entries: inbox, warning: notice }) => {
      if (!mounted) return;
      const sameAccount = loadedUser.current === profile.user_id;
      if (loadedUser.current && !sameAccount) { setSelected(null); setOpenedRooms([]); setDrafts(emptyChatDrafts); }
      loadedUser.current = profile.user_id;
      const savedMarkers = readMessageMarkers(profile.user_id);
      setUserId(profile.user_id); setUserName(profile.display_name); setEntries(inbox); setWarning(notice);
      setMarkers(current => sameAccount ? { ...savedMarkers, ...current } : savedMarkers);
    }).catch(reason => { if (mounted) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar suas conversas.'); }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [router, reload, panelActive]);

  useEffect(() => {
    if (!creatingGroup) return;
    let active = true; setFriendsLoading(true); setFriendsError('');
    getMyFriends().then(value => {
      if (!active) return;
      setFriends(value.friends);
      setPicked(current => current.filter(member => value.friends.some(friend => friend.user_id === member.user_id)));
    }).catch(reason => {
      if (active) setFriendsError(reason instanceof Error ? reason.message : 'Não foi possível carregar seus amigos.');
    }).finally(() => { if (active) setFriendsLoading(false); });
    return () => { active = false; };
  }, [creatingGroup, friendsReload]);

  useEffect(() => {
    let active = true; setResults([]);
    if ((selected && !owner) || query.trim().length < 2 || (!selected && filter !== 'all' && filter !== 'direct')) { setSearching(false); return; }
    setSearching(true);
    const timeout = setTimeout(() => {
      searchSocialProfiles(query.trim()).then(value => { if (active) setResults(value.results.filter(profile => profile.user_id !== userId)); })
        .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Não foi possível buscar jogadores.'); }).finally(() => { if (active) setSearching(false); });
    }, 250);
    return () => { active = false; clearTimeout(timeout); };
  }, [query, userId, selectedKey, filter, owner]);

  useEffect(() => {
    if (!panelActive) return;
    let active = true; setMessages([]); setMembers([]); setGroup(null); setLoadedKey(''); setError('');
    if (!selected || selected.type === 'system') return;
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
          if (reason instanceof ApiError && [403, 404].includes(reason.status)) setDrafts(emptyChatDrafts);
        }
      } finally { if (active) setLoadingConversation(false); }
    }
    void load(); return () => { active = false; };
  }, [selectedKey, reload, userId, userName, panelActive]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected || selected.type === 'system' || !ready || busy) return;
    const selection = selected, key = selectedKey, content = (drafts.values[key] ?? '').trim(), version = drafts.versions[key] ?? 0;
    if (!content) return;
    setBusy(true); setError('');
    try {
      if (selection.type === 'group') {
        const value = await sendSocialGroupMessage(selection.id, content);
        if (currentKey.current === key) setMessages(current => [...current, value.message]);
      } else {
        await sendDirectMessage(selection.id, content);
        const value = await getDirectMessages(selection.id);
        if (currentKey.current === key) setMessages(value.messages);
      }
      setDrafts(current => clearChatDraftIfUnchanged(current, key, version));
      const inbox = await loadMessageInbox(); setEntries(inbox.entries); setWarning(inbox.warning);
    } catch (reason) { handleFailure(reason, key); }
    finally { setBusy(false); }
  }
  function handleFailure(reason: unknown, key: string) {
    if (currentKey.current !== key) return;
    setError(reason instanceof Error ? reason.message : 'Não foi possível concluir a ação.');
    if (reason instanceof ApiError && [403, 404].includes(reason.status)) { setMessages([]); setMembers([]); setGroup(null); setLoadedKey(''); setDrafts(emptyChatDrafts); }
  }
  async function groupAction(action: () => Promise<unknown>, leaving = false) {
    const key = selectedKey; setBusy(true); setError('');
    try {
      await action();
      if (currentKey.current === key && leaving) { setSelected(null); setMessages([]); setDrafts(emptyChatDrafts); }
      setReload(value => value + 1);
    } catch (reason) { handleFailure(reason, key); }
    finally { setBusy(false); }
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    if (busy || friendsLoading || friendsError || !newName.trim()) return;
    setBusy(true); setError('');
    try {
      const value = await createSocialGroup(newName, picked.map(member => member.user_id));
      setNewName(''); setPicked([]); setCreatingGroup(false); setSelected({ type: 'group', id: value.group.id, name: value.group.name }); setReload(value => value + 1);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível criar o grupo.'); }
    finally { setBusy(false); }
  }

  function selectConversation(entry: MessageInboxEntry) {
    if (entry.type === 'system') setOpenedRooms(current => current.some(room => room.id === entry.id) ? current : [...current, entry]);
    setSelected(entry);
  }

  return <section className="messages-panel" aria-label="Conversas e grupos">
    <header className="messages-popup-heading"><div>
      {(selected || creatingGroup) && <button type="button" className="messages-icon-button" aria-label="Voltar às conversas" onClick={() => { setSelected(null); setCreatingGroup(false); }}><UiIcon name="back" /></button>}
      <h2 id={headingId ?? localId} ref={heading} tabIndex={-1} data-messages-heading>{creatingGroup ? 'Novo grupo' : selected ? selected.type === 'group' && ready ? group?.name ?? selected.name : selected.name : 'Mensagens'}</h2>
    </div>{onClose && <button type="button" className="messages-icon-button" aria-label="Fechar" onClick={onClose}><UiIcon name="close" /></button>}</header>
    {selected && <p className="messages-origin">{selected.type === 'system' ? `Sistema · ${selected.systemName} / ${selected.name}` : selected.type === 'group' ? 'Grupo' : 'Mensagem direta'}</p>}
    {error && <p className="messages-feedback" role="alert">{error}<button type="button" onClick={() => setReload(value => value + 1)}>Tentar novamente</button></p>}
    {!selected && !creatingGroup && <div className="messages-inbox">
      <div className="messages-search"><UiIcon name="search" /><input aria-label="Buscar conversas ou jogadores" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar conversas…" />
        <button type="button" className="messages-icon-button" aria-label="Filtrar conversas" aria-expanded={filtersOpen} aria-controls={`${localId}-filters`} onClick={() => setFiltersOpen(value => !value)}><UiIcon name="filter" /></button>
      </div>
      <div className="messages-filters" id={`${localId}-filters`} hidden={!filtersOpen}>
        <label>Origem<select value={filter} onChange={event => setFilter(event.target.value as typeof filter)}><option value="all">Todas as origens</option><option value="system">Sistemas</option><option value="direct">Diretas</option><option value="group">Grupos</option></select></label>
        <label className="messages-unread-filter"><input type="checkbox" checked={onlyUnread} onChange={event => setOnlyUnread(event.target.checked)} />Não lidas neste navegador</label>
        <div className="messages-filter-actions"><button type="button" disabled={busy} aria-expanded={creatingGroup} aria-controls="new-group-panel" onClick={() => setCreatingGroup(true)}>Novo grupo</button><button type="button" disabled={busy || loading} onClick={() => setReload(value => value + 1)}>Atualizar conversas</button></div>
      </div>
      {warning && <p className="messages-feedback" role="status">{warning}</p>}
      {loading ? <BifrostLoading variant="panel" label="Carregando conversas…" /> : <>
        <MessageInboxList entries={visibleEntries} markers={markers} onSelect={selectConversation} />
        {visibleEntries.length === 0 && <p className="messages-empty">{query || onlyUnread || filter !== 'all' ? 'Nenhuma conversa encontrada.' : 'Busque um jogador para começar uma conversa.'}</p>}
      </>}
      {searching && <BifrostLoading variant="inline" label="Buscando jogadores…" />}
      {results.length > 0 && <section className="messages-player-results" aria-label="Jogadores encontrados"><h3>Jogadores</h3><ul>{results.filter(profile => !visibleEntries.some(entry => entry.type === 'direct' && entry.id === profile.user_id)).map(profile => <li key={profile.user_id}><button type="button" onClick={() => setSelected({ type: 'direct', id: profile.user_id, name: profile.display_name })}><strong>{profile.display_name}</strong><small>@{profile.username} · Conversar</small></button></li>)}</ul></section>}
    </div>}
    {creatingGroup && <div className="messages-create-group" id="new-group-panel"><GroupCreationForm name={newName} friends={friends} selectedIds={picked.map(member => member.user_id)} loading={friendsLoading} error={friendsError} busy={busy}
      onNameChange={setNewName} onToggleFriend={friend => setPicked(current => current.some(member => member.user_id === friend.user_id) ? current.filter(member => member.user_id !== friend.user_id) : [...current, friend])}
      onSubmit={event => void create(event)} onCancel={() => setCreatingGroup(false)} onRetry={() => setFriendsReload(value => value + 1)} /></div>}
    {openedRooms.map(room => <div key={room.id} hidden={selectedKey !== messageEntryKey(room)}><SystemMessagesConversation systemId={room.systemId} chatId={room.id} active={panelActive && selectedKey === messageEntryKey(room)} reloadToken={reload} onMessagesRead={at => setSystemRead({ key: messageEntryKey(room), at })} onMessageSent={message => setEntries(current => updateInboxAfterSend(current, messageEntryKey(room), message.content, message.created_at))} /></div>)}
    {selected && selected.type !== 'system' && <div className="messages-detail">{loadingConversation ? <BifrostLoading variant="panel" label="Carregando mensagens…" /> : ready && <>
      <MessagesConversation title={group?.name ?? selected.name} messages={messages} members={members} userId={userId} draft={drafts.values[selectedKey] ?? ''} busy={busy} onDraft={value => setDrafts(current => updateChatDraft(current, selectedKey, value))} onSend={event => void send(event)} />
      {group && <details className="messages-group-settings"><summary>Detalhes do grupo · {members.length} participantes</summary>
        {owner && <form onSubmit={event => { event.preventDefault(); void groupAction(() => renameSocialGroup(group.id, groupName)); }}><label>Nome do grupo<input required maxLength={80} value={groupName} onChange={event => setGroupName(event.target.value)} /></label><button disabled={busy || !groupName.trim()}>Renomear grupo</button></form>}
        <ul>{members.map(member => <li key={member.user_id}><span>{member.display_name}{member.user_id === group.owner_user_id ? ' · Criador' : ''}</span>
          {owner && member.user_id !== userId && <><button type="button" disabled={busy} onClick={() => void groupAction(() => changeSocialGroupMember(group.id, member.user_id, false))}>Remover {member.display_name}</button><button type="button" disabled={busy} onClick={() => void groupAction(() => transferSocialGroup(group.id, member.user_id))}>Transferir administração para {member.display_name}</button></>}
        </li>)}</ul>
        {owner && <div className="messages-group-invite"><label>Adicionar jogador<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nome do jogador" /></label><ul>{results.map(profile => <li key={profile.user_id}><button type="button" disabled={busy || members.some(member => member.user_id === profile.user_id)} onClick={() => void groupAction(() => changeSocialGroupMember(group.id, profile.user_id, true))}>Adicionar {profile.display_name}</button></li>)}</ul></div>}
        <button type="button" disabled={busy} onClick={() => void groupAction(() => leaveSocialGroup(group.id), true)}>Sair do grupo</button>
        {owner && members.length > 1 && <p>Transfira a administração antes de sair.</p>}
      </details>}
    </>}</div>}
  </section>;
}
