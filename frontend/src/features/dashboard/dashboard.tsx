
'use client';

import { Suspense, lazy, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getGameSystems, getMySystemMemberships, type GameSystem, type SystemMemberships } from '../../api';
import { SystemsSection } from './systems-section';
import { RunicCarousel } from './runic-carousel';
import { LoginBridge } from './login-identity';
import { findRecentActiveSystem, orderSystemsByRecency, readRecentSystemIds, recordRecentSystem } from './recent-systems';
import { AppHeader } from '../shell/app-header';
import { BifrostLoading } from '../loading/bifrost-loading';
import './dashboard.css';
import './worlds-dashboard.css';

const SystemTemplateLibrary = lazy(() => import('./system-template-library').then(module => ({ default: module.SystemTemplateLibrary })));

interface DashboardProps {
  playerName?: string;
  userId?: string;
  onLogout: () => void;
  loadingProfile?: boolean;
}

export function Dashboard({ playerName, userId, onLogout, loadingProfile = false }: DashboardProps) {
  const router = useRouter();
  const [systems, setSystems] = useState<GameSystem[]>([]);
  const [systemsLoading, setSystemsLoading] = useState(true);
  const [systemsError, setSystemsError] = useState<string | null>(null);
  const [access, setAccess] = useState<SystemMemberships | null>(null);
  const [accessStatus, setAccessStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [accessAttempt, setAccessAttempt] = useState(0);
  const [loadedFor, setLoadedFor] = useState(userId);
  const [recent, setRecent] = useState<{ userId: string | undefined; ids: string[] }>({ userId: undefined, ids: [] });
  const [templatesOpen, setTemplatesOpen] = useState(false);

  useEffect(() => { setRecent({ userId, ids: readRecentSystemIds(userId) }); }, [userId]);

  useEffect(() => {
    if (loadingProfile) return;
    let active = true;
    setLoadedFor(userId);
    setSystems([]);
    setSystemsLoading(true);
    setSystemsError(null);
    setAccess(null);
    setAccessStatus('loading');
    getGameSystems({ includeArchived: true })
      .then(({ systems: loadedSystems }) => { if (active) setSystems(loadedSystems); })
      .catch(() => { if (active) setSystemsError('Não foi possível carregar seus sistemas.'); })
      .finally(() => { if (active) setSystemsLoading(false); });
    getMySystemMemberships().then(result => {
      if (active) { setAccess(result); setAccessStatus('ready'); }
    }).catch(() => { if (active) { setAccess(null); setAccessStatus('error'); } });
    return () => { active = false; };
  }, [loadingProfile, userId, accessAttempt]);

  const identityMatches = loadedFor === userId && !loadingProfile;
  const memberships = identityMatches ? access?.memberships ?? [] : [];
  const ownerSystemIds = new Set(memberships.filter(membership => membership.role === 'owner').map(membership => membership.game_system_id));
  const systemRoles = new Map(memberships.map(membership => [membership.game_system_id, membership.role]));
  const isPlatformAdmin = identityMatches && (access?.is_platform_admin ?? false);
  const recentIds = userId && recent.userId === userId ? recent.ids : [];
  const orderedSystems = orderSystemsByRecency(identityMatches ? systems : [], recentIds);
  const recentSystem = findRecentActiveSystem(orderedSystems, recentIds);

  function enterSystem(systemId: string) {
    const ids = recordRecentSystem(userId, systemId, recentIds);
    if (userId) setRecent({ userId, ids });
    router.push(`/systems/${encodeURIComponent(systemId)}/characters`);
  }

  const safePlayerName = (playerName ?? '').trim();
  const firstName = safePlayerName ? safePlayerName.split(' ')[0] : 'Jogador';

  return (
    <div className="platform worlds-dashboard" inert={loadingProfile || undefined} aria-busy={loadingProfile || undefined}>
      <LoginBridge />
      <main className="main-area">
        <AppHeader activeItem="Meus Sistemas" onLogout={onLogout} />

        <div className="worlds-content">
          <div className="worlds-welcome">
            <p className="worlds-greeting">{loadingProfile ? <BifrostLoading variant="inline" label="Carregando perfil…" /> : `Olá, ${firstName}!`}</p>
            <span className="worlds-welcome-note">RPG de mesa, do seu jeito.</span>
          </div>

          <RunicCarousel key={`highlights:${userId ?? 'anonymous'}`} recentSystem={recentSystem} recentRole={recentSystem ? systemRoles.get(recentSystem.id) : undefined} onContinue={enterSystem} />

          <div><button className="button secondary" type="button" onClick={() => setTemplatesOpen(true)}>Biblioteca de templates</button></div>
          {templatesOpen && <Suspense fallback={<BifrostLoading variant="panel" label="Carregando a biblioteca…" />}>
            <SystemTemplateLibrary key={userId} onClose={() => setTemplatesOpen(false)}
              onCloned={id => { setTemplatesOpen(false); router.push(`/dashboard/systems/${encodeURIComponent(id)}/manage`); }} />
          </Suspense>}
          <SystemsSection key={`systems:${userId ?? 'anonymous'}`} systems={orderedSystems} loading={!identityMatches || systemsLoading} error={identityMatches ? systemsError : null} ownerSystemIds={ownerSystemIds} systemRoles={systemRoles}
            rolesStatus={identityMatches ? accessStatus : 'loading'} onRetryRoles={() => setAccessAttempt(attempt => attempt + 1)}
            onCreate={() => router.push('/dashboard/systems/new')}
            isPlatformAdmin={isPlatformAdmin}
            onManage={(systemId) => router.push(`/dashboard/systems/${encodeURIComponent(systemId)}/manage`)}
            onEnter={enterSystem} />
          <p className="worlds-signoff">Uma ponte entre mestres, jogadores e histórias.</p>
        </div>
      </main>

    </div>
  );
}
