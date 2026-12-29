'use client';

import { readDraft, writeDraft } from './session-draft';
import { listenForChat } from './live-chat';
import { UiIcon } from '../shell/ui-icon';

import { BifrostLoading } from '../loading/bifrost-loading';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ApiError, getCharacterChatMessages, getCharacterChats, joinCharacterChat, leaveCharacterChat, sendCharacterChatMessage, type Chat, type ChatMessage } from '../../api';
import { chatsForCurrentCharacter, clearChatDraftIfUnchanged, emptyChatDrafts, updateChatDraft, removeChatDraft, resolveVisibleChatId } from './chat-state';
import './chat.css';
import { InviteFriendControl } from '../social/invite-friend-control';
import { RoomSettingsEditor } from './room-settings';
import { subscribeRoomReconnect } from './room-reconnect';

import type { ChatFeed } from '@rpg/contracts/http/chats';
import { ChatSuggestions, ParticipantList } from './chat-suggestions';

interface ChatPanelProps {
  directory?: Omit<ChatFeed,'messages'>;
  chats: Chat[];
  selectedChatId: string | null;
  messages: ChatMessage[];
  characterId: string;
  content: string;
  loadingChats: boolean;
  loadingMessages: boolean;
  sending: boolean;
  blocked?: boolean;
  error: string | null;
  onSelectChat: (chatId: string) => void;
  onContentChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  view?: 'full' | 'dashboard' | 'compact';
  onOpenConversation?: (chatId: string) => void;
  onRetry?: () => void;
  onJoin?: () => void;
  onLeave?: () => void;
  onConfigure?: () => void;
}

function formatMessageTime(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

export function ChatPanel({ directory, chats, selectedChatId, messages, characterId, content, loadingChats, loadingMessages, sending, blocked = false, error, onSelectChat, onContentChange, onSubmit, view = 'full', onOpenConversation, onRetry, onJoin, onLeave, onConfigure }: ChatPanelProps) {
  const messageList = useRef<HTMLOListElement>(null);
  const compactMessageId = useId();
  const selectedChat = chats.find((chat) => chat.id === selectedChatId) ?? null;
  const [filter,setFilter] = useState({room:'',value:''});
  const search = filter.room === selectedChatId ? filter.value : '';
  const matches = search ? messages.filter(m=>[m.content,m.author_name].some(t=>t?.toLowerCase().includes(search.toLowerCase()))) : messages;
  const info = selectedChat?.permissions.view && <>
    {directory?.presentation?.notice && <p className="chat-notice">{directory.presentation.notice}</p>}
    <details><summary>Sobre o chat e histórico</summary>
      <p>{selectedChat.description}</p>
      <p>{directory?.presentation?.rules}</p>
      <input type="search" aria-label="Buscar no histórico" placeholder="Mensagem ou autor" value={search} onChange={e=>setFilter({room:selectedChat.id,value:e.target.value})}/>
    </details>
    {search && <button type="button" className="button secondary" onClick={()=>setFilter({room:'',value:''})}>{matches.length} resultados · Limpar busca</button>}
  </>;
  const canWrite = Boolean(selectedChat?.permissions.view && selectedChat.permissions.write && selectedChat.is_member);
  const suggestions = canWrite && !blocked && !sending && <ChatSuggestions directory={directory} value={content} onChange={onContentChange} characterId={characterId}/>;
  const full = Boolean(selectedChat && selectedChat.max_players !== null && selectedChat.player_count >= selectedChat.max_players && !selectedChat.has_player_seat);
  useEffect(() => { if (!search) messageList.current?.scrollTo({ top: messageList.current.scrollHeight, behavior: 'smooth' }); }, [messages.at(-1)?.id, search]);
  if (view === 'dashboard') {
    const latestMessage = selectedChat?.permissions.view ? messages.at(-1) ?? null : null;
    return <>
      <section className="chat-directory" aria-labelledby="chats-heading">
        <header className="lobby-section-heading"><h2 id="chats-heading">Salas e conversas</h2>{!loadingChats && chats.length > 0 && <span className="lobby-room-count">{chats.length} {chats.length === 1 ? 'sala' : 'salas'}</span>}</header>
        {loadingChats ? <BifrostLoading variant="panel" label="Carregando chats…" /> : chats.length === 0
          ? <p className="chat-empty">Este personagem ainda não participa de nenhum chat.</p>
          : <div className="lobby-room-list">{chats.map((item) => <button className="lobby-room-row" key={item.id} type="button" aria-label={`Abrir sala ${item.name}`} aria-pressed={selectedChatId === item.id} onClick={() => { onSelectChat(item.id); onOpenConversation?.(item.id); }}>
            <span className="lobby-room-symbol" aria-hidden="true"><UiIcon name="message" /></span><span className="lobby-room-copy"><strong>{item.name}</strong>{item.description && <small>{item.description}</small>}</span>
          </button>)}</div>}
        {error && <p className="chat-error" role="alert">{error}{onRetry && <button type="button" onClick={onRetry}>Tentar novamente</button>}</p>}
      </section>
      <section className="chat-recents" aria-labelledby="chat-recents-heading">
        <header className="lobby-section-heading"><h2 id="chat-recents-heading">Conversas recentes</h2>{selectedChat && <button className="chat-recent-open" type="button" onClick={() => onOpenConversation?.(selectedChat.id)}>Abrir chat <span aria-hidden="true">→</span></button>}</header>
        {loadingChats ? <BifrostLoading variant="panel" label="Carregando conversas…" /> : !selectedChat
          ? <p className="chat-empty">Nenhuma conversa recente.</p>
          : loadingMessages ? <BifrostLoading variant="panel" label="Carregando mensagens…" />
            : latestMessage ? <button className="chat-recent-preview" type="button" onClick={() => onOpenConversation?.(selectedChat.id)}>
              <span className="chat-recent-icon" aria-hidden="true"><UiIcon name="message" /></span><span className="chat-recent-copy"><strong>{selectedChat.name}</strong><small>{latestMessage.character_id === characterId ? 'Você' : latestMessage.author_name ?? 'Outro personagem'}: “{latestMessage.content}”</small></span>
            </button> : <div className="chat-recent-preview chat-recent-preview-empty"><span className="chat-recent-icon" aria-hidden="true"><UiIcon name="message" /></span><span className="chat-recent-copy"><strong>{selectedChat.name}</strong><small>Nenhuma mensagem ainda.</small></span></div>}
      </section>
    </>;
  }

  if (view === 'compact') return <section className="chat chat--compact" aria-label={`Sala ${selectedChat?.name ?? 'indisponível'}`}>
    {loadingChats ? <BifrostLoading variant="panel" label="Carregando sala…" /> : !selectedChat ? <p className="chat-empty">Esta sala não está disponível para este personagem.</p> : <>
      <details className="messages-room-settings"><summary>Detalhes da sala · {selectedChat.player_count} jogadores</summary>
        <ParticipantList directory={directory}/>
        {onRetry && <button type="button" disabled={sending} onClick={onRetry}>Atualizar sala</button>}
        {selectedChat.permissions.view && <InviteFriendControl chatId={selectedChat.id} />}
        {selectedChat.can_manage && <button type="button" onClick={onConfigure}>Configurar sala</button>}
        {selectedChat.is_member && <div className="room-participation"><button type="button" disabled={sending || blocked} onClick={onLeave}>Sair da sala com este personagem</button></div>}
      </details>
      {!selectedChat.permissions.view ? <p>Você não tem permissão para visualizar as mensagens.</p> : <>
        {info}{loadingMessages ? <BifrostLoading variant="panel" label="Carregando mensagens…" /> : <ol data-theme={directory?.presentation?.theme} ref={messageList} className="chat-messages" aria-label={`Mensagens do chat ${selectedChat.name}`} aria-live="polite">{matches.map(message => <li className={message.character_id === characterId ? 'chat-message-own' : undefined} key={message.id}><span>{message.character_id === characterId ? 'Você' : message.author_name ?? 'Personagem'} · {formatMessageTime(message.created_at)}</span><p>{message.content}</p></li>)}</ol>}
        {suggestions}<form className="chat-composer" onSubmit={onSubmit}><label className="messages-sr-only" htmlFor={compactMessageId}>Mensagem para {selectedChat.name}</label>
          <textarea id={compactMessageId} rows={1} disabled={!canWrite || sending || blocked} value={canWrite ? content : ''} onChange={event => onContentChange(event.target.value)} placeholder={`Mensagem para ${selectedChat.name}…`} maxLength={2000} />
          <button type="submit" aria-label="Enviar mensagem" disabled={!canWrite || sending || blocked || !content.trim()}>{sending ? <BifrostLoading variant="inline" label="Enviando…" /> : <UiIcon name="send" />}</button>
        </form>
        {!canWrite && (!selectedChat.is_member && selectedChat.permissions.enter
          ? <button type="button" className="button primary" disabled={sending || blocked || full} onClick={onJoin}>{full ? 'Sala cheia' : 'Entrar na sala'}</button>
          : <p>Somente leitura para este personagem.</p>)}
      </>}
    </>}
    {error && <p className="chat-error" role="alert">{error}{onRetry && <button type="button" onClick={onRetry}>Tentar novamente</button>}</p>}
  </section>;

  return <section className="chat" aria-labelledby="chats-heading">
    <header className="lobby-section-heading"><div><span className="character-entry-eyebrow">CHAT DA MESA</span><h2 id="chats-heading">{selectedChat?.name ?? 'Salas de RPG'}</h2></div>{onRetry && <button type="button" disabled={sending || loadingChats} onClick={onRetry}>Atualizar salas</button>}</header>
    {loadingChats ? <BifrostLoading variant="panel" label="Carregando chats…" /> : chats.length === 0
      ? <p className="chat-empty">Este personagem ainda não participa de nenhum chat.</p>
      : <div className="chat-layout">
        <nav className="chat-list" aria-label="Chats do personagem">
          {chats.map((item) => <button key={item.id} type="button" aria-pressed={selectedChatId === item.id} onClick={() => onSelectChat(item.id)}>
            <strong>{item.name}</strong>
            {item.description && <span>{item.description}</span>}
          </button>)}
        </nav>
        <div className="chat-conversation">
          {selectedChat ? <>
            <div className="chat-title-row"><h3>{selectedChat.name}</h3>{selectedChat.permissions.view && <InviteFriendControl chatId={selectedChat.id} />}{selectedChat.can_manage && <button type="button" onClick={onConfigure}>Configurar sala</button>}</div>
            <p>{selectedChat.player_count} / {selectedChat.max_players ?? 'sem limite'} jogadores</p>
            <ParticipantList directory={directory}/>
            <div className="room-participation">{selectedChat.is_member ? <button type="button" disabled={sending || blocked} onClick={onLeave}>Sair da sala com este personagem</button>
              : selectedChat.permissions.view && <button type="button" disabled={sending || blocked || full || !selectedChat.permissions.enter} onClick={onJoin}>{full ? 'Sala cheia' : selectedChat.permissions.enter ? 'Entrar na sala' : 'Entrada não permitida'}</button>}</div>
            {!selectedChat.permissions.view ? <p>Você pode configurar esta sala, mas não tem permissão para visualizar as mensagens.</p> : <>
            {info}{loadingMessages ? <BifrostLoading variant="panel" label="Carregando mensagens…" /> : <ol data-theme={directory?.presentation?.theme} ref={messageList} className="chat-messages" aria-label={`Mensagens do chat ${selectedChat.name}`} aria-live="polite">
              {matches.map((message) => <li className={message.character_id === characterId ? 'chat-message-own' : undefined} key={message.id}>
                <span>{message.character_id === characterId ? 'Você' : message.author_name ?? 'Personagem'} · {formatMessageTime(message.created_at)}</span><p>{message.content}</p>
              </li>)}
            </ol>}
            {suggestions}<form className="chat-composer" onSubmit={onSubmit}>
              <label className="sr-only" htmlFor="chat-message">Mensagem para {selectedChat.name}</label>
              <textarea id="chat-message" disabled={!canWrite || sending || blocked} value={canWrite ? content : ''} onChange={(event) => onContentChange(event.target.value)} placeholder="Escreva uma mensagem…" maxLength={2000} />
              <button type="submit" disabled={!canWrite || sending || blocked || !content.trim()}>{sending ? <BifrostLoading variant="inline" label="Enviando…" /> : 'Enviar mensagem'}</button>
            </form>
            {!canWrite && <p>{selectedChat.is_member ? 'Você não tem permissão para digitar nesta sala.' : 'Entre com seu personagem para enviar mensagens.'}</p>}
            </>}
          </> : <p>Selecione um chat para ver as mensagens.</p>}
        </div>
      </div>}
    {error && <p className="chat-error" role="alert">{error}{onRetry && <button type="button" onClick={onRetry}>Tentar novamente</button>}</p>}
  </section>;
}

export function Chats({ characterId, reloadToken = 0, preferredChatId = null, view = 'full', onOpenConversation, onMessagesRead, readingActive = true, onMessageSent }: { characterId: string; reloadToken?: number; preferredChatId?: string | null; view?: 'full' | 'dashboard' | 'compact'; onOpenConversation?: (chatId: string) => void; onMessagesRead?: (at: string) => void; readingActive?: boolean; onMessageSent?: (message: ChatMessage) => void }) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatsCharacterId, setChatsCharacterId] = useState<string | null>(null);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [directory,setDirectory] = useState<Omit<ChatFeed,'messages'>>();
  const [messagesKey, setMessagesKey] = useState<string | null>(null);
  const [configuring, setConfiguring] = useState<string | null>(null);
  const [drafts, setDrafts] = useState(emptyChatDrafts);
  const currentContext = useRef({ characterId, chatId: null as string | null });
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [inputError, setInputError] = useState<{ key: string; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const mutationPending = useRef(false);
  const visibleChats = chatsForCurrentCharacter(chats, chatsCharacterId, characterId);
  const visibleChatId = resolveVisibleChatId(chatsCharacterId, characterId, selectedChatId, view === 'compact' ? preferredChatId : undefined);
  const draftKey = visibleChatId ? `${characterId}:${visibleChatId}` : '';
  const content = draftKey ? drafts.values[draftKey] ?? '' : '';
  const selectedChat = visibleChats.find(chat => chat.id === visibleChatId);
  const draftAllowed = Boolean(draftKey && selectedChat?.permissions.view && selectedChat.permissions.write);
  const storedValue = drafts.values[draftKey];
  useEffect(() => {
    if (!draftAllowed) return;
    if (storedValue !== undefined) {
      writeDraft(draftKey, storedValue);
      return;
    }
    const restored = readDraft(draftKey);
    if (restored) setDrafts(current => current.values[draftKey] === undefined
      ? updateChatDraft(current, draftKey, restored) : current);
  }, [draftAllowed, draftKey, storedValue]);
  const visibleMessages = messagesKey === draftKey ? messages : [];
  const readCallback = useRef(onMessagesRead);
  readCallback.current = onMessagesRead;
  currentContext.current = { characterId, chatId: visibleChatId };
  useEffect(() => {
    const last = visibleMessages.at(-1);
    if (readingActive && selectedChat?.permissions.view && last) readCallback.current?.(last.created_at);
  }, [readingActive, selectedChat?.permissions.view, messagesKey, visibleMessages.at(-1)?.created_at]);

  useEffect(() => {
    if (view === 'compact' && !readingActive) return;
    let active = true;
    const previousChatId = currentContext.current.chatId;
    // Lobby revisions also refresh permissions while the player is typing.
    setLoadingChats(!previousChatId);
    setError(null);
    if (chatsCharacterId !== characterId) { setChats([]); setChatsCharacterId(null); setSelectedChatId(null); setMessages([]); }
    getCharacterChats(characterId).then(({ chats: loadedChats }) => {
      if (!active) return;
      setChats(loadedChats);
      setChatsCharacterId(characterId);
      setSelectedChatId(view === 'compact' ? loadedChats.find(chat => chat.id === preferredChatId)?.id ?? null : loadedChats.find((chat) => chat.id === (previousChatId ?? preferredChatId))?.id ?? loadedChats[0]?.id ?? null);
      setDrafts(current => {
        const allowed = new Set(loadedChats.filter(chat => chat.permissions.view && chat.permissions.write).map(chat => `${characterId}:${chat.id}`));
        return { values: Object.fromEntries(Object.entries(current.values).filter(([key]) => !key.startsWith(`${characterId}:`) || allowed.has(key))), versions: current.versions };
      });
    }).catch((reason) => {
      if (active) {
        if (chatsCharacterId !== characterId || reason instanceof ApiError && [401, 403, 404].includes(reason.status)) {
          setChats([]); setChatsCharacterId(characterId); setSelectedChatId(null); setMessages([]);
          if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) setDrafts(emptyChatDrafts);
        }
        setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os chats.');
      }
    }).finally(() => { if (active) setLoadingChats(false); });
    return () => { active = false; };
  }, [characterId, reload, reloadToken, preferredChatId, view, readingActive]);

  useEffect(() => {
    if (view === 'compact' && !readingActive) return;
    return subscribeRoomReconnect(() => setReload(value => value + 1), () => setError('Sem conexão. Seu rascunho permanece nesta tela.'));
  }, [view, readingActive]);

  useEffect(() => {
    if (view === 'compact' && !readingActive) return;
    if (!visibleChatId || !selectedChat?.permissions.view) { setMessages([]); setMessagesKey(null); setLoadingMessages(false); return; }
    let active = true;
    const changingRoom = messagesKey !== draftKey;
    setLoadingMessages(changingRoom);
    if (changingRoom) setMessages([]);
    let reading = false;
    function refresh(room: string) {
      if (reading) return;
      reading = true;
      void getCharacterChatMessages(characterId, room).then(({ messages: loadedMessages, ...people }) => {
      if (active && !mutationPending.current) setDirectory(people);
      if (active && !mutationPending.current) { setMessages(loadedMessages); setMessagesKey(`${characterId}:${visibleChatId}`); }
    }).catch((reason) => {
      if (active) {
        setError(reason instanceof Error ? reason.message : 'Não foi possível carregar as mensagens.');
        if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) {
          setMessages([]); setMessagesKey(null); setDrafts(current => reason.status === 401 ? emptyChatDrafts : removeChatDraft(current, `${characterId}:${visibleChatId}`));
          setChats(current => current.filter(chat => chat.id !== visibleChatId));
        }
      }
    }).finally(() => { reading = false; if (active) setLoadingMessages(false); });
    }
    refresh(visibleChatId);
    const stop = listenForChat('/api/v1/me/characters/'+encodeURIComponent(characterId)+'/chats/'+encodeURIComponent(visibleChatId)+'/messages',()=>refresh(visibleChatId));
    const timer = window.setInterval(() => { if (!document.hidden) refresh(visibleChatId); }, 6000);
    return () => { active = false; stop(); clearInterval(timer); };
  }, [characterId, visibleChatId, selectedChat?.permissions.view, reload, reloadToken, view, readingActive]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const chatId = visibleChatId;
    const messageContent = content.trim();
    if (mutationPending.current || loadingChats || loadingMessages || error || !chatId || !messageContent || !selectedChat?.is_member || !selectedChat.permissions.write || !selectedChat.permissions.view) return;
    mutationPending.current = true;
    const sentCharacterId = characterId;
    const key = `${sentCharacterId}:${chatId}`;
    setInputError(null);
    const version = drafts.versions[key] ?? 0;
    setSending(true); setError(null);
    try {
      const { message } = await sendCharacterChatMessage(sentCharacterId, chatId, messageContent);
      if (currentContext.current.characterId === sentCharacterId && currentContext.current.chatId === chatId) {
        setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
      }
      if (readDraft(key) === drafts.values[key]) writeDraft(key, '');
      setDrafts((current) => clearChatDraftIfUnchanged(current, key, version));
      onMessageSent?.(message);
    } catch (reason) {
      if (currentContext.current.characterId === sentCharacterId && currentContext.current.chatId === chatId) {
        if (reason instanceof ApiError && reason.status === 422) { setInputError({ key, message: reason.message }); return; }
        setError(reason instanceof Error ? reason.message : 'Não foi possível enviar a mensagem.');
        if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) { setMessages([]); setMessagesKey(null); setDrafts(current => reason.status === 401 ? emptyChatDrafts : removeChatDraft(current, key)); setReload(value => value + 1); }
      }
    } finally { mutationPending.current = false; setSending(false); }
  }

  function changeDraft(value: string) {
    setInputError(null);
    if (!draftKey) return;
    setDrafts((current) => updateChatDraft(current, draftKey, value));
  }

  function retryChats() {
    setReload((value) => value + 1);
  }

  async function participate(join: boolean) {
    if (mutationPending.current || loadingChats || loadingMessages || error || !visibleChatId) return;
    mutationPending.current = true;
    const chatId = visibleChatId, context = characterId;
    setSending(true); setError(null);
    try {
      if (join) await joinCharacterChat(context, chatId); else await leaveCharacterChat(context, chatId);
      if (currentContext.current.characterId === context && currentContext.current.chatId === chatId) { if (!join) setDrafts(current => removeChatDraft(current, `${context}:${chatId}`)); setReload(value => value + 1); }
    } catch (reason) {
      if (currentContext.current.characterId === context && currentContext.current.chatId === chatId) {
        setError(reason instanceof Error ? reason.message : 'Não foi possível alterar a participação.');
        if (reason instanceof ApiError && [401, 403, 404].includes(reason.status)) { setMessages([]); setMessagesKey(null); setDrafts(current => reason.status === 401 ? emptyChatDrafts : removeChatDraft(current, `${context}:${chatId}`)); setChats([]); }
      }
    } finally { mutationPending.current = false; setSending(false); }
  }

  return <><ChatPanel directory={messagesKey === draftKey && selectedChat?.permissions.view ? directory : undefined} chats={visibleChats} selectedChatId={visibleChatId} messages={visibleMessages} characterId={characterId} content={content} loadingChats={loadingChats} loadingMessages={loadingMessages} sending={sending} blocked={loadingChats || loadingMessages || Boolean(error)} error={error ?? (inputError?.key === draftKey ? inputError.message : null)} onSelectChat={setSelectedChatId} onContentChange={changeDraft} onSubmit={(event) => void submit(event)} view={view} onOpenConversation={onOpenConversation} onRetry={retryChats} onJoin={() => void participate(true)} onLeave={() => void participate(false)} onConfigure={() => setConfiguring(visibleChatId)} />
    {configuring && selectedChat?.can_manage && <RoomSettingsEditor key={configuring} chatId={configuring} onClose={() => setConfiguring(null)} onSaved={() => { setConfiguring(null); setReload(value => value + 1); }} />}
  </>;
}
