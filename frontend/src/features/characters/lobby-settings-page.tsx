'use client';

import Link from 'next/link';
import { resolveManagementCapabilities } from '@rpg/contracts/http/systems';
import { BifrostLoading } from '../loading/bifrost-loading';

import { useEffect, useState } from 'react';
import { getGameSystems, getMySystemMemberships, type GameSystem } from '../../api';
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
  return <LobbySettings key={systemId} systemId={systemId} />;
}

function LobbySettings({ systemId }: { systemId: string }) {
  const [pageState, setPageState] = useState<PageState>('loading');
  const [canCreateRooms, setCanCreateRooms] = useState(false);
  const [system, setSystem] = useState<GameSystem | null>(null);
  const [canConfigureRooms, setCanConfigureRooms] = useState(false);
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
        const permissions = resolveManagementCapabilities(memberships, systemId);
        const available = loadedSystem && loadedSystem.is_active !== false;
        setCanConfigureRooms(Boolean(available && permissions.configureRooms));
        setCanCreateRooms(permissions.createRooms);
        if (!available || !permissions.manageSettings) {
          setSystem(null);
          setPageState('forbidden');
          return;
        }
        setSystem(loadedSystem);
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
  if (pageState === 'forbidden') return <main className="character-entry-page bifrost-workspace"><AppHeader activeItem="Meus Sistemas" /><PageNavigation backHref={charactersHref} backLabel="Voltar aos personagens" /><section className="character-unavailable"><h1>Acesso restrito</h1><p>Os ajustes exigem um sistema ativo e acesso de titular ou administrador da plataforma.</p>{canConfigureRooms && <Link href={`/dashboard/systems/${encodeURIComponent(systemId)}/manage#localities`}>Gerenciar salas e permissões</Link>}</section></main>;
  if (pageState === 'error') return <main className="character-entry-page bifrost-workspace"><AppHeader activeItem="Meus Sistemas" /><PageNavigation backHref={charactersHref} backLabel="Voltar aos personagens" /><section className="character-unavailable"><h1>Não foi possível carregar a configuração</h1><p role="alert">{pageError}</p><button className="character-primary-button" type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Tentar novamente</button></section></main>;
  if (!system) return null;
  const events = system.modules?.events !== false;
  const items = [
    ...(canConfigureRooms ? [{ href: '#lobby-tools', label: 'Salas e conversas' }] : []),
    ...(events ? [{ href: '#lobby-events', label: 'Eventos da mesa' }] : []),
  ];

  return <main className="character-entry-page lobby-settings-page bifrost-workspace">
    <AppHeader activeItem="Meus Sistemas" />
    <PageNavigation backHref={charactersHref} backLabel="Voltar aos personagens" />
    <WorkspaceHeading eyebrow={system.name} title="Ajustes do sistema" description="Ferramentas disponíveis para o seu papel neste sistema." />
    <div className="settings-layout">
    {items.length > 0 && <SettingsNav items={items} />}
    <div className="settings-content">
    {canConfigureRooms && <section id="lobby-tools" aria-label="Salas e conversas"><LobbyCreatorTools key={String(canCreateRooms)} system={system} canCreateRooms={canCreateRooms} /></section>}
    {!items.length && <p>Nenhuma ferramenta disponível. <Link href={`/dashboard/systems/${encodeURIComponent(systemId)}/manage`}>Abrir gestão do sistema</Link></p>}
    {events && <section id="lobby-events" aria-label="Eventos da mesa"><SystemEventsCard systemId={system.id} canManage /></section>}
    </div>
    </div>
  </main>;
}
