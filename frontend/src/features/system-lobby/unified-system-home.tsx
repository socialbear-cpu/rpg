'use client';
import{SystemModulesProvider,ModuleGate}from'../system-management/system-modules-context';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { configureLobbyRoom, createLobbyRoom, createVoiceTable, getGameSystemCoverUrl, joinVoiceTable, sendLobbyMessage, type LobbyRoom, type LobbyRoomInput, type VoiceTable } from '../../api';
import type { CharacterHomeProps } from '../characters/character-home';
import { CharacterRecord } from '../characters/character-record';
import { SystemDescription } from '../characters/system-description';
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
import { EntityDirectory } from '../entity-library/entity-directory';
import { useSystemLobby } from './use-system-lobby';
import './unified-lobby.css';

type Tool = 'sheet' | 'inventory' | 'store';
interface UnifiedSystemHomeProps extends CharacterHomeProps { onOpenVoiceTable: (tableId: string) => void; onOpenVoiceLobby?: () => void; }

export function LobbyChatFrame({ title, subtitle, expanded, onToggle, onTool, onGeneral, children }: {
  title: string; subtitle: string; expanded: boolean;
  onToggle: () => void; onTool: (tool: Tool) => void; onGeneral?: () => void; children: ReactNode;
}) {
  return <section className="unified-conversation" aria-labelledby="unified-chat-title">
    <header className="unified-chat-header"><div><h2 id="unified-chat-title">{title}</h2><p>{subtitle}</p></div>
      <div className="unified-chat-actions">{onGeneral && <button type="button" onClick={onGeneral}>Chat geral</button>}
        <div className="unified-chat-shortcuts"><button type="button" aria-label="Abrir ficha" title="Ficha" onClick={() => onTool('sheet')}><UiIcon name="sheet" /></button><ModuleGate module="inventory"><button type="button" aria-label="Abrir inventário" title="Inventário" onClick={() => onTool('inventory')}><UiIcon name="inventory" /></button></ModuleGate><ModuleGate module="store"><button type="button" aria-label="Abrir loja" title="Loja" onClick={() => onTool('store')}><UiIcon name="package" /></button></ModuleGate></div>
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
  const voiceEnabled = system.play_mode?.includes('voice') ?? false;
  const textEnabled = system.play_mode?.includes('text') ?? !voiceEnabled;
  const lobby = useSystemLobby(system.id, character.id, voiceEnabled);
  const [selectedId, setSelectedId] = useState<string | null>(props.preferredChatId ?? null);
  const [expanded, setExpanded] = useState(false);
  const [tool, setTool] = useState<Tool | null>(null);
  const [recordTab, setRecordTab] = useState<'sheet' | 'inventory'>('sheet');
  const [draft, setDraft] = useState('');
  const draftVersion = useRef(0);
  const [editor, setEditor] = useState<{ room: LobbyRoom | null; kind: LobbyRoomInput['kind'] } | null>(null);
  const rooms = lobby.data?.rooms ?? [];
  const selected = resolveLobbyRoom(rooms, selectedId);
  const heading = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const expandTrigger = useRef<HTMLElement | null>(null);
  const cover = getGameSystemCoverUrl(system.cover_image_path ?? null);

  useEffect(() => { setSelectedId(props.preferredChatId ?? null); }, [props.preferredChatId]);
  useEffect(() => {
    if (!expanded) return;
    function close(event: KeyboardEvent) { if (event.key === 'Escape' && !document.querySelector('dialog:modal') && !document.querySelector('.messages-popup[open]')) setExpanded(false); }
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [expanded]);
  useEffect(() => { if (expanded) main.current?.scrollIntoView({ block: 'start' }); else expandTrigger.current?.focus(); }, [expanded]);

  function openTool(value: Tool) { setTool(value); if (value !== 'store') { setRecordTab(value); props.onRefreshRecord(); } }
  function openEditor(value: { room: LobbyRoom | null; kind: LobbyRoomInput['kind'] }) { lobby.clearMutationError(); setEditor(value); }
  function selectRoom(id: string) { setSelectedId(id); if (window.matchMedia('(max-width:850px)').matches) window.requestAnimationFrame(() => heading.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })); }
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
  async function saveRoom(input: LobbyRoomInput, voice: boolean) {
    const success = await lobby.mutate(() => editor?.room
      ? configureLobbyRoom(system.id, character.id, editor.room.chat.id, { kind: input.kind, featured: input.featured })
      : voice ? createVoiceTable(system.id, character.id, { name: input.name, description: input.description, max_players: input.max_players ?? 5 })
        : createLobbyRoom(system.id, character.id, input));
    if (success) setEditor(null);
  }
  const canManageText = textEnabled && Boolean(lobby.data?.can_manage);
  const canCreateTable = canManageText || Boolean(lobby.voiceData?.can_manage);

  return <main ref={main} className={`unified-system-home bifrost-workspace${expanded ? ' unified-expanded' : ''}`}>
    <AppHeader activeItem="Meus Sistemas" />
    <div className="unified-shell">
      <nav className="unified-breadcrumb" aria-label="Caminho de navegação"><Link href="/dashboard">Meus sistemas</Link><span>/</span><span>{system.name}</span><span>/ Saguão</span></nav>
      <section className="unified-system-banner" aria-label="Sistema e personagem">
        <div className="unified-system-overview">{cover && <img src={cover} alt="" style={{ objectPosition: `${system.cover_focus_x ?? 50}% ${system.cover_focus_y ?? 50}%` }} />}<div><span className="unified-eyebrow">SAGUÃO DO SISTEMA</span><h1>{system.name}</h1><SystemDescription key={system.id} description={system.description?.trim() || 'Encontre os personagens e as aventuras deste sistema.'} maxLines={4} /><div className="unified-modes">{textEnabled && <span><UiIcon name="text" />RPG de texto</span>}{voiceEnabled && <span><UiIcon name="microphone" />RPG de voz</span>}</div></div></div>
        <div className="unified-character-bar"><div className="unified-character"><span className="unified-avatar" aria-hidden="true">{character.character_name.charAt(0).toLocaleUpperCase('pt-BR')}</span><div><small>JOGANDO COMO</small><strong>{character.character_name}</strong></div></div>
          <div className="unified-character-actions">{voiceEnabled && props.onOpenVoiceLobby && <button className="shell-icon-button" type="button" aria-label="Abrir saguão de voz" title="Saguão de voz" onClick={props.onOpenVoiceLobby}><UiIcon name="microphone" /></button>}<CommunityLauncher systemId={system.id} onOpenLocality={selectRoom}/><button className="shell-icon-button" type="button" aria-label="Trocar personagem" title="Trocar personagem" onClick={props.onSwitch}><UiIcon name="users" /></button><button className="shell-icon-button" type="button" aria-label="Abrir ficha" title="Ficha" onClick={() => openTool('sheet')}><UiIcon name="sheet" /></button><ModuleGate module="inventory"><button className="shell-icon-button" type="button" aria-label="Abrir inventário" title="Inventário" onClick={() => openTool('inventory')}><UiIcon name="inventory" /></button></ModuleGate><ModuleGate module="store"><button className="shell-icon-button" type="button" aria-label="Abrir loja" title="Loja" onClick={() => openTool('store')}><UiIcon name="package" /></button></ModuleGate>{props.onDailyClaimed && <DailyLoginPopup systemId={system.id} onClaimed={props.onDailyClaimed} />}{props.isCreator && <Link className="shell-icon-button" href={`/dashboard/systems/${encodeURIComponent(system.id)}/manage#localities`} aria-label="Ajustes do sistema" title="Ajustes do sistema"><UiIcon name="settings" /></Link>}</div>
        </div>
      </section>
      {lobby.error && <p className="unified-error" role="alert">{lobby.error}<button type="button" onClick={lobby.reload}>Tentar novamente</button></p>}
      <div className="unified-grid">
        <div className="unified-world">
          {lobby.loading && <BifrostLoading variant="panel" label="Carregando o saguão…" />}
          {textEnabled && <>
            <LobbyDirectory rooms={rooms} selectedId={selected?.chat.id ?? null} onSelect={selectRoom} />
            <LocalityMapLauncher systemId={system.id} characterId={character.id} onArrival={id => { lobby.reload(); selectRoom(id); }} />
            <section className="unified-mission" aria-label="Missões diárias"><span><UiIcon name="lock" />Missões diárias</span><h2>Em preparação</h2><p>As regras das missões e suas recompensas serão disponibilizadas neste espaço.</p></section>
          </>}
          <LobbyTables rooms={textEnabled ? rooms : []} tables={lobby.voiceData?.tables ?? []} busy={lobby.busy} onSelectText={selectRoom} onSelectVoice={table => { void enterVoice(table); }} onConfigure={canManageText ? room => openEditor({ room, kind: room.kind }) : undefined} onCreate={canCreateTable ? () => openEditor({ room: null, kind: 'table' }) : undefined} />
          {lobby.voiceError && <p className="unified-error" role="alert">{lobby.voiceError}<button type="button" onClick={lobby.reload}>Atualizar mesas de voz</button></p>}
          {canManageText && <Link className="unified-manage-rooms" href={`/dashboard/systems/${encodeURIComponent(system.id)}/manage#localities`}>Gerenciar permissões e vagas das salas</Link>}
        </div>
        <div className="unified-chat-column" ref={heading}>
          <LobbyChatFrame title={selected?.chat.name ?? 'Chat geral'} subtitle={selected ? selected.kind === 'arena' ? 'Chat de combate · Jogador × jogador' : selected.kind === 'table' ? `Mesa · Texto · Mestre ${selected.host_name}` : 'Localidade · RPG de texto' : 'O ponto de encontro de todo o sistema'} expanded={expanded} onToggle={toggleExpanded} onTool={openTool} onGeneral={selected ? () => setSelectedId(null) : undefined}>
            <div className="unified-general-chat" hidden={Boolean(selected)}>
              {lobby.loading ? <BifrostLoading variant="panel" label="Carregando mensagens…" /> : <ol className="unified-general-messages" aria-label="Mensagens do sistema" aria-live="polite">{lobby.data?.messages.length === 0 && <li className="unified-empty">Nenhuma mensagem ainda. Converse com o grupo.</li>}{lobby.data?.messages.map(message => <li key={message.id}><span className="unified-avatar" aria-hidden="true">{message.character_name.charAt(0).toLocaleUpperCase('pt-BR')}</span><div><strong>{message.character_name}{message.character_id === character.id && <small> · Você</small>}</strong><p>{message.content}</p></div></li>)}</ol>}
              <form className="unified-composer" onSubmit={event => { void send(event); }}><label className="unified-sr-only" htmlFor="unified-general-draft">Mensagem para o sistema</label><textarea id="unified-general-draft" rows={2} value={draft} onChange={event => { draftVersion.current++; setDraft(event.target.value); }} maxLength={2000} placeholder="Converse com o sistema…" disabled={!lobby.data || lobby.busy} /><button type="submit" aria-label="Enviar mensagem para o sistema" disabled={!lobby.data || lobby.busy || !draft.trim()}><UiIcon name="send" /></button></form>
            </div>
            <div className="unified-room-pane" hidden={!selected}>{selected && !selected.chat.permissions.view && <p className="unified-empty">Você não tem permissão para visualizar as mensagens desta sala.{selected.chat.can_manage && <Link href={`/dashboard/systems/${encodeURIComponent(system.id)}/manage#localities`}> Configurar permissões</Link>}</p>}<div className="unified-room-access" hidden={selected?.chat.permissions.view === false}><Chats characterId={character.id} preferredChatId={selected?.chat.id ?? null} reloadToken={lobby.revision} view="compact" readingActive={Boolean(selected?.chat.permissions.view)} /></div></div>
            {selected && (selected.chat.permissions.view || selected.chat.can_manage) && <RoomEncounter key={selected.chat.id} systemId={system.id} roomId={selected.chat.id} />}
          </LobbyChatFrame>
        </div>
      </div>
      <EntityDirectory systemId={system.id} />
      <ModuleGate module="events"><div className="unified-events"><SystemEventsCard systemId={system.id} presentation="lobby" />{props.isCreator&&<Link className="button secondary" href={`/dashboard/systems/${encodeURIComponent(system.id)}/manage#events`}>Gerenciar agenda</Link>}</div></ModuleGate>
    </div>
    {tool && <Modal open title={tool === 'store' ? 'Loja do sistema' : tool === 'inventory' ? 'Inventário' : 'Ficha do personagem'} onClose={() => setTool(null)} className="unified-tool-modal">{tool === 'store' ? <SystemStore key={`${character.id}:${props.dailyRewardVersion ?? 0}`} systemId={system.id} characterId={character.id} characterName={character.character_name} /> : <CharacterRecord embedded character={character} definition={props.sheetDefinition} experience={props.experience ?? null} inventory={props.inventory} activeTab={recordTab} onTabChange={setRecordTab} loading={props.recordLoading} sheetError={props.sheetError} inventoryError={props.inventoryError} onRefresh={props.onRefreshRecord} onClose={() => setTool(null)} />}</Modal>}
    {editor && <LobbyRoomEditor key={editor.room?.chat.id ?? editor.kind} room={editor.room} initialKind={editor.kind} allowText={canManageText} allowVoice={Boolean(lobby.voiceData?.can_manage)} busy={lobby.busy} error={lobby.error} onSave={saveRoom} onClose={() => { if (!lobby.busy) setEditor(null); }} />}
  </main>;
}
