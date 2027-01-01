'use client';
import{SystemModulesProvider,ModuleGate}from'../system-management/system-modules-context';

import { useSessionDraft } from '../chats/session-draft';
import { useAdventure } from '../dashboard/adventure';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createVoiceTable, getGameSystemCoverUrl, joinVoiceTable, sendLobbyMessage, type VoiceTable } from '../../api';
import type { CharacterHomeProps } from '../characters/character-home';
import { CharacterRecord } from '../characters/character-record';
import { SystemDescription } from '../characters/system-description';
import { ChatCommands } from '../chats/chat-commands';
import { Chats } from '../chats/chats';
import { DailyLoginPopup } from '../daily-login/daily-login-popup';
import { BifrostLoading } from '../loading/bifrost-loading';
import { AppHeader } from '../shell/app-header';
import { Modal } from '../shell/modal';
import { UiIcon } from '../shell/ui-icon';
import{CommunityLauncher}from'../system-community/community-launcher';
import { LocalityMapLauncher } from './locality-map-launcher';
import { SystemStore } from '../store/store-card';
import { SystemEventsCard } from '../system-events/system-events-card';
import { canReviewVoiceTable } from '../voice-lobby/voice-lobby-panel';
import { LobbyDirectory, LobbyTables, resolveLobbyRoom } from './lobby-directory';
import { LobbyRoomEditor } from './lobby-room-editor';
import { RoomEncounter } from './room-encounter';
import { CharacterMissions } from '../missions/character-missions';
import { CampaignProfiles } from './campaign-profiles';
import { WorldDirectory } from '../entity-library/entity-directory';
import { useSystemLobby } from './use-system-lobby';
import './unified-lobby.css';

type Tool = 'sheet' | 'inventory' | 'store' | 'missions';
type Panel = 'Meu perfil' | 'Perfis e guildas' | 'Agenda';

function LobbyShortcuts({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <>
    <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      {label}<span aria-hidden="true" className="unified-caret" />
    </button>
    <div id={id} className="unified-shortcuts" hidden={!open}>{children}</div>
  </>;
}

function CharacterTools({ onTool }: { onTool: (tool: Tool) => void }) {
  return <>
    <button type="button" aria-label="Abrir ficha" onClick={() => onTool('sheet')}><UiIcon name="sheet" />Ficha</button>
    <ModuleGate module="inventory"><button type="button" aria-label="Abrir inventário" onClick={() => onTool('inventory')}><UiIcon name="inventory" />Inventário</button></ModuleGate>
    <ModuleGate module="store"><button type="button" aria-label="Abrir loja" onClick={() => onTool('store')}><UiIcon name="package" />Loja</button></ModuleGate>
    <ModuleGate module="missions"><button type="button" onClick={() => onTool('missions')}><UiIcon name="tag" />Missões</button></ModuleGate>
  </>;
}

interface UnifiedSystemHomeProps extends CharacterHomeProps { onOpenVoiceTable: (tableId: string) => void; onOpenVoiceLobby?: () => void; }

export function LobbyChatFrame({ title, subtitle, expanded, onToggle, onTool, onGeneral, onCommands, children }: {
  title: string; subtitle: string; expanded: boolean;
  onToggle: () => void; onTool: (tool: Tool) => void; onGeneral?: () => void; onCommands?: () => void; children: ReactNode;
}) {
  return <section className="unified-conversation" aria-labelledby="unified-chat-title">
    <header className="unified-chat-header"><div><h2 id="unified-chat-title">{title}</h2><p>{subtitle}</p></div>
      <div className="unified-chat-actions">{onCommands && <button type="button" onClick={onCommands}>Comandos</button>}{onGeneral && <button type="button" onClick={onGeneral}>Chat geral</button>}
        {expanded && <CharacterTools onTool={onTool} />}
        <button type="button" className="unified-expand" aria-expanded={expanded} aria-controls="unified-chat-content" onClick={onToggle}><UiIcon name={expanded ? 'back' : 'expand'} />{expanded ? 'Voltar ao saguão' : 'Ampliar'}</button>
      </div>
    </header><div id="unified-chat-content" className="unified-chat-content">{children}</div>
  </section>;
}

export function UnifiedSystemHome(props: UnifiedSystemHomeProps) {
  if (!props.character) return <main className="unified-system-home bifrost-workspace"><AppHeader /><div className="unified-shell"><h1>Personagem indisponível</h1><button type="button" onClick={props.onSwitch}>Voltar aos personagens</button></div></main>;
  return <SystemModulesProvider modules={props.system.modules}><ActiveSystemHome key={`${props.system.id}:${props.character.id}`} {...props} /></SystemModulesProvider>;
}

function ActiveSystemHome(props: UnifiedSystemHomeProps) {
  const character = props.character!;
  const { system } = props;
  const lobby = useSystemLobby(system.id, character.id);
  const [expanded, setExpanded] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [tool, setTool] = useState<Tool | null>(null);
  const [recordTab, setRecordTab] = useState<'sheet' | 'inventory'>('sheet');
  const [draft, setDraft] = useSessionDraft('general:' + character.id, Boolean(lobby.data));
  const draftVersion = useRef(0);
  const [commandsId, setCommandsId] = useState<string | null>(null);
  const [editor, setEditor] = useState(false);
  const rooms = lobby.data?.rooms ?? [];
  const selected = resolveLobbyRoom(rooms, props.preferredChatId ?? null);
  useAdventure(system.id, character.id, 'chat', selected?.chat.permissions.view ? selected.chat.id : null, Boolean(lobby.data));
  const heading = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const expandTrigger = useRef<HTMLElement | null>(null);
  const cover = getGameSystemCoverUrl(system.cover_image_path ?? null);

  useEffect(() => {
    if (!expanded) return;
    function close(event: KeyboardEvent) { if (event.key === 'Escape' && !document.querySelector('dialog:modal') && !document.querySelector('.messages-popup[open]')) setExpanded(false); }
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [expanded]);
  useEffect(() => { if (expanded) main.current?.scrollIntoView({ block: 'start' }); else expandTrigger.current?.focus(); }, [expanded]);

  function openTool(value: Tool) { setTool(value); if (value === 'sheet' || value === 'inventory') { setRecordTab(value); props.onRefreshRecord(); } }
  function selectRoom(id: string | null) {
    const url = new URL(window.location.href);
    if (url.searchParams.get('chatId') !== id) {
      if (id) url.searchParams.set('chatId', id);
      else url.searchParams.delete('chatId');
      window.history.pushState(null, '', url.href);
    }
    if (window.matchMedia('(max-width:850px)').matches) window.requestAnimationFrame(() => heading.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }));
  }
  function toggleExpanded() { if (!expanded && document.activeElement instanceof HTMLElement) expandTrigger.current = document.activeElement; setExpanded(value => !value); }
  async function send(event: FormEvent) {
    event.preventDefault(); const content = draft.trim(), version = draftVersion.current;
    if (!content) return;
    if (await lobby.mutate(() => sendLobbyMessage(system.id, character.id, content))) setDraft(current => draftVersion.current === version ? '' : current);
  }
  async function enterVoice(table: VoiceTable) {
    if (table.chat.is_member || canReviewVoiceTable(table)) { props.onOpenVoiceTable(table.chat.id); return; }
    if (await lobby.mutate(() => joinVoiceTable(system.id, character.id, table.chat.id))) props.onOpenVoiceTable(table.chat.id);
  }
  async function saveRoom(input: Parameters<typeof createVoiceTable>[2]) {
    const success = await lobby.mutate(() => createVoiceTable(system.id, character.id, input));
    if (success) setEditor(false);
    return success;
  }
  const canManageText = Boolean(props.canCreateRooms && lobby.data?.can_manage);
  const canCreateTable = Boolean(props.canCreateRooms && lobby.voiceData?.can_manage);

  return <main ref={main} className={`unified-system-home bifrost-workspace${expanded ? ' unified-expanded' : ''}`}>
    <AppHeader activeItem="Meus Sistemas" />
    <div className="unified-shell">
      <nav className="unified-breadcrumb" aria-label="Caminho de navegação"><Link href="/dashboard">Meus sistemas</Link><span>/</span><span>{system.name}</span><span>/ Saguão</span></nav>
      <section className="unified-system-banner" aria-label="Sistema e personagem">
        <div className="unified-system-overview">{cover && <img src={cover} alt="" style={{ objectPosition: `${system.cover_focus_x ?? 50}% ${system.cover_focus_y ?? 50}%` }} />}<div><span className="unified-eyebrow">SAGUÃO DO SISTEMA</span><h1>{system.name}</h1><SystemDescription key={system.id} description={system.description?.trim() || 'Encontre os personagens e as aventuras deste sistema.'} maxLines={4} /></div></div>
        <div className="unified-character-bar"><div className="unified-character"><span className="unified-avatar" aria-hidden="true">{character.character_name.charAt(0).toLocaleUpperCase('pt-BR')}</span><div><small>JOGANDO COMO</small><strong>{character.character_name}</strong></div></div>
          <div className="unified-character-actions">
            <CharacterTools onTool={openTool} />
            {props.onDailyClaimed && <DailyLoginPopup systemId={system.id} onClaimed={props.onDailyClaimed} />}
            <LobbyShortcuts label="Mais ações">
              <button type="button" onClick={() => setPanel('Meu perfil')}>Meu perfil</button>
              <button type="button" onClick={props.onSwitch}><UiIcon name="users" />Trocar personagem</button>
              {props.isCreator && <Link href={`/systems/${encodeURIComponent(system.id)}/lobby-settings`}>Ajustes do sistema</Link>}
              {props.canConfigureRooms && <Link href={`/dashboard/systems/${encodeURIComponent(system.id)}/manage#localities`}>Gerenciar Chat</Link>}
            </LobbyShortcuts>
          </div>
        </div>
      </section>
      {lobby.error && <p className="unified-error" role="alert">{lobby.error}<button type="button" onClick={lobby.reload}>Tentar novamente</button></p>}
      <div className="unified-grid">
        <div className="unified-world">
          {lobby.loading && <BifrostLoading variant="panel" label="Carregando o saguão…" />}
          <LobbyDirectory rooms={rooms} selectedId={selected?.chat.id ?? null} onSelect={selectRoom} />
          <nav className="unified-character-actions" aria-label="Mundo e comunidade">
            <LocalityMapLauncher systemId={system.id} characterId={character.id} onArrival={id => { lobby.reload(); selectRoom(id); }} />
            <LobbyShortcuts label="Explorar">
              <WorldDirectory systemId={system.id} />
              <CommunityLauncher systemId={system.id} onOpenLocality={selectRoom} />
              <ModuleGate module="community"><button type="button" onClick={() => setPanel('Perfis e guildas')}>Perfis e guildas</button></ModuleGate>
              <ModuleGate module="events"><button type="button" onClick={() => setPanel('Agenda')}><UiIcon name="clock" />Agenda</button></ModuleGate>
              {props.onOpenVoiceLobby && <button type="button" onClick={props.onOpenVoiceLobby} aria-label="Abrir saguão de voz"><UiIcon name="microphone" />Mesas de voz</button>}
            </LobbyShortcuts>
          </nav>
          <LobbyTables tables={lobby.voiceData?.tables ?? []} busy={lobby.busy} onSelectVoice={table => { void enterVoice(table); }} onCreate={canCreateTable ? () => { lobby.clearMutationError(); setEditor(true); } : undefined} />
          {lobby.voiceError && <p className="unified-error" role="alert">{lobby.voiceError}<button type="button" onClick={lobby.reload}>Atualizar mesas</button></p>}
        </div>
        <div className="unified-chat-column" ref={heading}>
          <LobbyChatFrame onCommands={canManageText && selected?.kind === 'locality' ? () => setCommandsId(selected.chat.id) : undefined} title={selected?.chat.name ?? 'Chat geral'} subtitle={selected ? selected.kind === 'arena' ? 'Chat de combate · Jogador × jogador' : 'Chat' : 'O ponto de encontro de todo o sistema'} expanded={expanded} onToggle={toggleExpanded} onTool={openTool} onGeneral={selected ? () => selectRoom(null) : undefined}>
            <div className="unified-general-chat" hidden={Boolean(selected)}>
              {lobby.loading ? <BifrostLoading variant="panel" label="Carregando mensagens…" /> : <ol className="unified-general-messages" aria-label="Mensagens do sistema" aria-live="polite">{lobby.data?.messages.length === 0 && <li className="unified-empty">Nenhuma mensagem ainda. Converse com o grupo.</li>}{lobby.data?.messages.map(message => <li key={message.id}><span className="unified-avatar" aria-hidden="true">{message.character_name.charAt(0).toLocaleUpperCase('pt-BR')}</span><div><strong>{message.character_name}{message.character_id === character.id && <small> · Você</small>}</strong><p>{message.content}</p></div></li>)}</ol>}
              <form className="unified-composer" onSubmit={event => { void send(event); }}><label className="unified-sr-only" htmlFor="unified-general-draft">Mensagem para o sistema</label><textarea id="unified-general-draft" rows={2} value={draft} onChange={event => { draftVersion.current++; setDraft(event.target.value); }} maxLength={2000} placeholder="Converse com o sistema…" disabled={!lobby.data || lobby.busy} /><button type="submit" aria-label="Enviar mensagem para o sistema" disabled={!lobby.data || lobby.busy || !draft.trim()}><UiIcon name="send" /></button></form>
            </div>
            <div className="unified-room-pane" hidden={!selected}>{selected && !selected.chat.permissions.view && <p className="unified-empty">Você não tem permissão para visualizar as mensagens desta sala.{props.canConfigureRooms && selected.chat.can_manage && <Link href={`/dashboard/systems/${encodeURIComponent(system.id)}/manage#localities`}> Configurar permissões</Link>}</p>}<div className="unified-room-access" hidden={selected?.chat.permissions.view === false}><Chats onMessageSent={message => { if (message.content.startsWith('/')) lobby.reload(); }} characterId={character.id} preferredChatId={selected?.chat.id ?? null} reloadToken={lobby.revision} view="compact" readingActive={Boolean(selected?.chat.permissions.view)} /></div></div>
            {selected && (selected.chat.permissions.view || (props.canConfigureRooms && selected.chat.can_manage)) && <RoomEncounter key={selected.chat.id} systemId={system.id} roomId={selected.chat.id} />}
          </LobbyChatFrame>
        </div>
      </div>
    </div>
    {panel && <Modal open title={panel} onClose={() => setPanel(null)}>
      {panel === 'Agenda'
        ? <ModuleGate module="events"><SystemEventsCard systemId={system.id} presentation="lobby" /></ModuleGate>
        : panel === 'Meu perfil' ? <CampaignProfiles character={character.id} editing />
        : <ModuleGate module="community"><CampaignProfiles character={character.id} editing={false} /></ModuleGate>}
    </Modal>}
    {tool === 'missions' && <ModuleGate module="missions"><Modal open title="Missões" onClose={() => setTool(null)}>
      <CharacterMissions systemId={system.id} characterId={character.id} />
    </Modal></ModuleGate>}
    {tool && tool !== 'missions' && <Modal open title={tool === 'store' ? 'Loja do sistema' : tool === 'inventory' ? 'Inventário' : 'Ficha do personagem'} onClose={() => setTool(null)} className="unified-tool-modal">{tool === 'store' ? <SystemStore key={`${character.id}:${props.dailyRewardVersion ?? 0}`} systemId={system.id} characterId={character.id} characterName={character.character_name} /> : <CharacterRecord embedded character={character} definition={props.sheetDefinition} experience={props.experience ?? null} inventory={props.inventory} activeTab={recordTab} onTabChange={setRecordTab} loading={props.recordLoading} sheetError={props.sheetError} inventoryError={props.inventoryError} onRefresh={props.onRefreshRecord} onClose={() => setTool(null)} />}</Modal>}
    {canManageText && selected && selected.chat.id === commandsId && <ChatCommands chatId={selected.chat.id} title={selected.chat.name} onClose={() => setCommandsId(null)} />}
    {canCreateTable && editor && <LobbyRoomEditor busy={lobby.busy} error={lobby.error} onSave={saveRoom} onClose={() => { if (!lobby.busy) setEditor(false); }} />}
  </main>;
}
