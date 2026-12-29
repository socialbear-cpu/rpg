'use client';

import { BifrostLoading } from '../loading/bifrost-loading';

import { useEffect, useState } from 'react';
import { getGameSystems, getMySystemMemberships, getSystemCharacters, type GameSystem, type SystemCharacter } from '../../api';
import { watchSystemAccess } from '../shell/watch-system-access';
import { AppHeader } from '../shell/app-header';
import { PageNavigation } from '../shell/page-navigation';
import { SettingsNav, WorkspaceHeading } from '../shell/workspace-heading';
import { LobbyCreatorTools } from './lobby-creator-tools';
import { SystemEventsCard } from '../system-events/system-events-card';
import './characters.css';
import './lobby-creator-tools.css';

type PageState = 'loading' | 'ready' | 'forbidden' | 'error';

export function LobbySettingsPage({ systemId }: { systemId: string }) {
  const [pageState, setPageState] = useState<PageState>('loading');
  const [canCreateRooms, setCanCreateRooms] = useState(false);
  const [system, setSystem] = useState<GameSystem | null>(null);
  const [characters, setCharacters] = useState<SystemCharacter[]>([]);
  const [characterLoadError, setCharacterLoadError] = useState<string | null>(null);
  const [pageError, setPageError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let generation = 0;
    setPageState('loading');
    setPageError('');

    async function load() {
      const request = ++generation;
      try {
        const [systemsResult, memberships] = await Promise.all([
          getGameSystems({ includeArchived: true }),
          getMySystemMemberships(),
        ]);
        if (request !== generation) return;
        const loadedSystem = systemsResult.systems.find((entry) => entry.id === systemId);
        setCanCreateRooms(memberships.memberships.some(member => member.game_system_id === systemId && member.role === 'owner'));
        const canManage = Boolean(memberships.is_platform_admin || memberships.memberships.some((membership) => membership.game_system_id === systemId && membership.role === 'owner'));
        if (!loadedSystem || !canManage) {
          setSystem(null);
          setCharacters([]);
          setPageState('forbidden');
          return;
        }

        const [charactersResult] = await Promise.allSettled([
          getSystemCharacters(systemId),
        ]);
        if (request !== generation) return;
        setSystem(loadedSystem);
        if (charactersResult.status === 'fulfilled') {
          setCharacters(charactersResult.value.characters);
          setCharacterLoadError(null);
        } else {
          setCharacters([]);
          setCharacterLoadError(charactersResult.reason instanceof Error ? charactersResult.reason.message : 'Não foi possível carregar os personagens do sistema.');
        }
        setPageState('ready');
      } catch (reason) {
        if (request !== generation) return;
        setPageError(reason instanceof Error ? reason.message : 'Não foi possível carregar os ajustes do sistema.');
        setPageState('error');
      }
    }

    void load();
    const stop = watchSystemAccess(load);
    return () => { generation++; stop(); };
  }, [systemId, loadAttempt]);

  const charactersHref = `/systems/${encodeURIComponent(systemId)}/characters`;
  if (pageState === 'loading') return <main className="character-entry-page bifrost-workspace"><AppHeader activeItem="Meus Sistemas" /><BifrostLoading variant="screen" label="Carregando ajustes do sistema..." /></main>;
  if (pageState === 'forbidden') return <main className="character-entry-page bifrost-workspace"><AppHeader activeItem="Meus Sistemas" /><PageNavigation backHref={charactersHref} backLabel="Voltar aos personagens" /><section className="character-unavailable"><h1>Acesso restrito</h1><p>Somente o dono do sistema ou um administrador da plataforma pode gerenciar os ajustes do sistema.</p></section></main>;
  if (pageState === 'error') return <main className="character-entry-page bifrost-workspace"><AppHeader activeItem="Meus Sistemas" /><PageNavigation backHref={charactersHref} backLabel="Voltar aos personagens" /><section className="character-unavailable"><h1>Não foi possível carregar a configuração</h1><p role="alert">{pageError}</p><button className="character-primary-button" type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Tentar novamente</button></section></main>;
  if (!system) return null;

  return <main className="character-entry-page lobby-settings-page bifrost-workspace">
    <AppHeader activeItem="Meus Sistemas" />
    <PageNavigation backHref={charactersHref} backLabel="Voltar aos personagens" />
    <WorkspaceHeading eyebrow={system.name} title="Ajustes do sistema" description="Gerencie as salas, conversas e eventos do seu grupo." />
    <div className="settings-layout">
    <SettingsNav items={[{ href: '#lobby-tools', label: 'Personagens e conversas' }, { href: '#lobby-events', label: 'Eventos da mesa' }]} />
    <div className="settings-content">
    <section id="lobby-tools" aria-label="Personagens e conversas"><LobbyCreatorTools system={system} characters={characters} characterLoadError={characterLoadError} canCreateRooms={canCreateRooms} /></section>
    <section id="lobby-events" aria-label="Eventos da mesa"><SystemEventsCard systemId={system.id} canManage /></section>
    </div>
    </div>
  </main>;
}
