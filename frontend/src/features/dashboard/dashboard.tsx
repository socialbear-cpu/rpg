
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getGameSystems, getMySystemMemberships, type GameSystem, type SystemMemberships } from '../../api';
import { SystemsSection } from './systems-section';
import { RunicCarousel } from './runic-carousel';
import { LoginBridge } from './login-identity';
import { orderSystemsByRecency, readRecentSystemIds, recordRecentSystem } from './recent-systems';
import { AppHeader } from '../shell/app-header';
import { BifrostLoading } from '../loading/bifrost-loading';
import './dashboard.css';
import './worlds-dashboard.css';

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
  const [recent, setRecent] = useState<{ userId: string | undefined; ids: string[] }>({ userId: undefined, ids: [] });

  useEffect(() => { setRecent({ userId, ids: readRecentSystemIds(userId) }); }, [userId]);

  useEffect(() => {
    if (loadingProfile) return;
    let active = true;
    setAccess(null);
    getGameSystems({ includeArchived: true })
      .then(({ systems: loadedSystems }) => setSystems(loadedSystems))
      .catch(() => setSystemsError('Não foi possível carregar seus sistemas.'))
      .finally(() => setSystemsLoading(false));
    getMySystemMemberships().then(result => {
      if (active) setAccess(result);
    }).catch(() => { if (active) setAccess(null); });
    return () => { active = false; };
  }, [loadingProfile]);

  const memberships = access?.memberships ?? [];
  const ownerSystemIds = new Set(memberships.filter(membership => membership.role === 'owner').map(membership => membership.game_system_id));
  const systemRoles = new Map(memberships.map(membership => [membership.game_system_id, membership.role]));
  const isPlatformAdmin = access?.is_platform_admin ?? false;
  const recentIds = userId && recent.userId === userId ? recent.ids : [];
  const orderedSystems = orderSystemsByRecency(systems, recentIds);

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

          <RunicCarousel />

          <SystemsSection systems={orderedSystems} loading={systemsLoading} error={systemsError} ownerSystemIds={ownerSystemIds} systemRoles={systemRoles}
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
