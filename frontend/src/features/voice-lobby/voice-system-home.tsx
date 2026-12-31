'use client';
import{SystemModulesProvider,ModuleGate}from'../system-management/system-modules-context';

import Link from 'next/link';
import { useState } from 'react';
import { getGameSystemCoverUrl, type VoiceTable } from '../../api';
import type { CharacterHomeProps } from '../characters/character-home';
import { CharacterRecord } from '../characters/character-record';
import { LoginBridge } from '../dashboard/login-identity';
import { AppHeader } from '../shell/app-header';
import { Modal } from '../shell/modal';
import { UiIcon } from '../shell/ui-icon';
import{CommunityLauncher}from'../system-community/community-launcher';
import { SystemStore } from '../store/store-card';
import { VoiceLobby } from './voice-lobby';
import { VoiceTableView } from './voice-table-view';
import { SystemDescription } from '../characters/system-description';
import { WorldDirectory } from '../entity-library/entity-directory';
import './voice-lobby.css';

export interface VoiceSystemHomeProps extends CharacterHomeProps { tableId?: string | null; onOpenTable: (tableId: string) => void; onBackToLobby: () => void; onOpenSystemLobby?: () => void; }
function ActiveVoiceSystemHome(props: VoiceSystemHomeProps) {
  const { system, character, tableId, onOpenTable, onBackToLobby, onOpenSystemLobby } = props;
  const [tool, setTool] = useState<'sheet' | 'inventory' | 'store' | null>(null);
  const [tab, setTab] = useState<'sheet' | 'inventory'>('sheet');
  const [writableTable, setWritableTable] = useState<string | null>(null);
  const [targetTable, setTargetTable] = useState<VoiceTable | null>(null);
  if (!character) return <main className="voice-system-home bifrost-workspace"><AppHeader /><section className="voice-lobby-body"><h1>Personagem indisponível</h1><button type="button" onClick={props.onSwitch}>Voltar aos personagens</button></section></main>;
  const cover = getGameSystemCoverUrl(system.cover_image_path ?? null);
  function openTool(value: 'sheet' | 'inventory' | 'store') { setTool(value); if (value !== 'store') { setTab(value); props.onRefreshRecord(); } }
  const shortcuts = <div className="voice-character-tools">
    <CommunityLauncher systemId={system.id} onOpenLocality={id=>window.location.assign(`/systems/${encodeURIComponent(system.id)}/home/${encodeURIComponent(character.id)}?chatId=${encodeURIComponent(id)}`)}/>
    <div><span className="voice-avatar" aria-hidden="true">{character.character_name.charAt(0).toLocaleUpperCase('pt-BR')}</span><strong>{character.character_name}</strong></div>
    <div>
      <button type="button" aria-label="Abrir ficha" title="Ficha" onClick={() => openTool('sheet')}><UiIcon name="sheet" /></button>
      <ModuleGate module="inventory"><button type="button" aria-label="Abrir inventário" title="Inventário" onClick={() => openTool('inventory')}><UiIcon name="inventory" /></button></ModuleGate>
      <ModuleGate module="store"><button type="button" aria-label="Abrir loja" title="Loja" onClick={() => openTool('store')}><UiIcon name="package" /></button></ModuleGate>
    </div>
  </div>;
  return <main className="voice-system-home bifrost-workspace">
    <AppHeader activeItem="Meus Sistemas" />
    <div className={`voice-lobby-body${tableId ? ' voice-session-body' : ''}`}>
      <LoginBridge />
      {!tableId && <div className="voice-system-banner">{cover ? <img src={cover} alt={`Banner de ${system.name}`} style={{ objectPosition: `${system.cover_focus_x ?? 50}% ${system.cover_focus_y ?? 50}%` }} /> : <img src="/images/codex-landscape.png" alt="" />}</div>}
      <header className="voice-system-overview"><div><h1>{system.name}</h1>{!tableId && system.description && <SystemDescription key={system.id} description={system.description} />}</div>{shortcuts}</header>
      <nav className="voice-secondary-navigation" aria-label="Ações do sistema">{tableId ? <button type="button" onClick={onBackToLobby}>Voltar ao saguão</button> : <><button type="button" onClick={props.onSwitch}>Trocar personagem</button>{onOpenSystemLobby && <button type="button" onClick={onOpenSystemLobby}>Voltar ao sistema</button>}{props.isCreator && <Link href={`/systems/${encodeURIComponent(system.id)}/lobby-settings`}>Ajustes do sistema</Link>}</>}</nav>
      {tableId ? <VoiceTableView key={`${character.id}:${tableId}`} systemId={system.id} characterId={character.id} tableId={tableId} onBackToLobby={onBackToLobby} onWritableTableChange={setWritableTable} onTargetTableChange={setTargetTable} /> : <VoiceLobby key={character.id} canCreateRooms={Boolean(props.canCreateRooms)} systemId={system.id} characterId={character.id} onOpenTable={onOpenTable} />}
      {!tableId && <WorldDirectory systemId={system.id} />}
    </div>
    {tool && <Modal open title={tool === 'store' ? 'Loja do sistema' : tool === 'inventory' ? 'Inventário' : 'Ficha do personagem'} onClose={() => setTool(null)} className="voice-tool-modal">
      {tool === 'store' ? <SystemStore key={`${character.id}:${props.dailyRewardVersion ?? 0}`} systemId={system.id} characterId={character.id} characterName={character.character_name} /> : <CharacterRecord embedded character={character} definition={props.sheetDefinition} experience={props.experience ?? null} inventory={props.inventory} activeTab={tab} onTabChange={setTab} loading={props.recordLoading} sheetError={props.sheetError} inventoryError={props.inventoryError} onRefresh={props.onRefreshRecord} onClose={() => setTool(null)} shareTableId={tableId === writableTable ? writableTable : null} targetTable={targetTable?.chat.id === tableId ? targetTable : null} />}
    </Modal>}
  </main>;
}

export function VoiceSystemHome(props:VoiceSystemHomeProps){return <SystemModulesProvider modules={props.system.modules}><ActiveVoiceSystemHome {...props}/></SystemModulesProvider>;}
