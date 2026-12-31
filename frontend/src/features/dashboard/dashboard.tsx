
'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { getGameSystems, getMySystemMemberships, type GameSystem, type SystemMemberships } from '../../api';
import { MyCharacters } from './my-characters';
import { SystemsSection } from './systems-section';
import { RunicCarousel } from './runic-carousel';
import { LoginBridge } from './login-identity';
import { findRecentActiveSystem, orderSystemsByRecency, readRecentSystemIds } from './recent-systems';
import { readAdventure, resolveAdventure } from './adventure';
import { AppHeader } from '../shell/app-header';
import { BifrostLoading } from '../loading/bifrost-loading';
import './dashboard.css';
import './worlds-dashboard.css';

const views = [
  ['explore', 'Explorar sistemas'], ['my-systems', 'Meus sistemas'], ['characters', 'Meus personagens'],
] as const;
type View = typeof views[number][0];

interface DashboardProps {
  playerName?: string;
  userId?: string;
  onLogout: () => void;
  loadingProfile?: boolean;
}

export function Dashboard({ playerName, userId, onLogout, loadingProfile = false }: DashboardProps) {
  const router = useRouter();
  const [view, setView] = useState<View>('explore');
  function openView(event: MouseEvent<HTMLAnchorElement>, next: View) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Keep the router state on fragment entries so Back can restore the dashboard.
    if (window.location.hash !== '#' + next) window.history.pushState(null, '', '#' + next);
    setView(next);
  }
  useEffect(() => {
    function syncView() {
      const hash = window.location.hash.slice(1);
      if (hash !== 'systems-title') setView(views.find(([id]) => id === hash)?.[0] ?? 'explore');
    }
    syncView();
    window.addEventListener('hashchange', syncView);
    window.addEventListener('popstate', syncView);
    return () => {
      window.removeEventListener('hashchange', syncView);
      window.removeEventListener('popstate', syncView);
    };
  }, []);
  const resumeRequest = useRef(0);
  const [resumeStatus, setResumeStatus] = useState('');
  useEffect(() => {
    setResumeStatus('');
    return () => { resumeRequest.current++; };
  }, [userId, loadingProfile]);
  const [systems, setSystems] = useState<GameSystem[]>([]);
  const [systemsLoading, setSystemsLoading] = useState(true);
  const [systemsError, setSystemsError] = useState<string | null>(null);
  const [access, setAccess] = useState<SystemMemberships | null>(null);
  const [accessStatus, setAccessStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [accessAttempt, setAccessAttempt] = useState(0);
  const [loadedFor, setLoadedFor] = useState(userId);
  const [recent, setRecent] = useState<{ userId: string | undefined; ids: string[] }>({ userId: undefined, ids: [] });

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
  const mine = orderedSystems.filter(system => systemRoles.has(system.id));
  const available = mine.filter(system => system.is_active !== false);
  const personal = view !== 'explore';
  const waiting = !identityMatches || systemsLoading || personal && accessStatus === 'loading';
  const recentSystem = findRecentActiveSystem(orderedSystems, recentIds);

  function enterSystem(systemId: string) {
    resumeRequest.current++;
    setResumeStatus('');
    router.push(`/systems/${encodeURIComponent(systemId)}/characters`);
  }

  async function continueAdventure(systemId: string) {
    const saved = userId && readAdventure(userId, systemId);
    if (!saved) return enterSystem(systemId);
    if (accessStatus !== 'ready') return setResumeStatus('Aguarde a confirmação do acesso ou escolha Jogar.');
    if (!systemRoles.has(systemId)) return setResumeStatus('Seu acesso mudou. Escolha outro sistema ou solicite entrada.');
    const request = ++resumeRequest.current;
    setResumeStatus('Verificando a última sessão…');
    try {
      const destination = await resolveAdventure(systemId, saved);
      if (request === resumeRequest.current) router.push(destination);
    } catch {
      if (request === resumeRequest.current) setResumeStatus('Não foi possível retomar. Tente novamente ou escolha Jogar.');
    }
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

          <RunicCarousel key={`highlights:${userId ?? 'anonymous'}`} recentSystem={recentSystem} recentRole={recentSystem ? systemRoles.get(recentSystem.id) : undefined} onContinue={continueAdventure} />
          {resumeStatus && <p role="status">{resumeStatus}</p>}

          <nav aria-label="Biblioteca" className="worlds-search-area worlds-filter-options">
            {views.map(([id, title]) => <a key={id} href={'#' + id} onClick={event => openView(event, id)} aria-current={view === id ? 'page' : undefined}
              className="worlds-filter-choice">{title}</a>)}
          </nav>
          {personal && !waiting && (systemsError || accessStatus === 'error')
            ? <div className="worlds-role-notice" role="alert">Não foi possível confirmar seus sistemas.
                <button onClick={() => setAccessAttempt(n => n + 1)}>Tentar novamente</button></div>
            : personal && !waiting && !(view === 'characters' ? available : mine).length
            ? <section className="worlds-section worlds-empty"><h1 id="systems-title">{view === 'characters' ? 'Nenhum sistema ativo' : 'Você ainda não participa de um sistema'}</h1>
                <a className="worlds-primary" href="#explore" onClick={event => openView(event, 'explore')}>Explorar sistemas</a></section>
            : view === 'characters' && !waiting
            ? <MyCharacters key={userId} systems={available} />
            : <SystemsSection personal={personal} key={`systems:${userId ?? 'anonymous'}`} systems={personal ? mine : orderedSystems} loading={waiting} error={identityMatches ? systemsError : null} ownerSystemIds={ownerSystemIds} systemRoles={systemRoles}
            rolesStatus={identityMatches ? accessStatus : 'loading'} onRetryRoles={() => setAccessAttempt(attempt => attempt + 1)}
            onCreate={() => router.push('/dashboard/systems/new')}
            isPlatformAdmin={isPlatformAdmin}
            onManage={(systemId) => router.push(`/dashboard/systems/${encodeURIComponent(systemId)}/manage`)}
            onEnter={enterSystem} />}
          <p className="worlds-signoff">Uma ponte entre mestres, jogadores e histórias.</p>
        </div>
      </main>

    </div>
  );
}
