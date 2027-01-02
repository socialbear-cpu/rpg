
'use client';

import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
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
import '../shell/runic-frame.css';
import './dashboard.css';
import './worlds-dashboard.css';

const views = [
  ['explore', 'Explorar sistemas', 'Descubra mundos e escolha sua próxima aventura.'],
  ['my-systems', 'Meus sistemas', 'Jogue ou gerencie os sistemas dos quais você participa.'],
  ['characters', 'Meus personagens', 'Escolha seu aventureiro entre todos os seus RPGs.'],
] as const;
type View = typeof views[number][0];

interface DashboardProps {
  userId?: string;
  onLogout: () => void;
  loadingProfile?: boolean;
}

export function Dashboard({ userId, onLogout, loadingProfile = false }: DashboardProps) {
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
  const memberships = useMemo(() => identityMatches ? access?.memberships ?? [] : [], [identityMatches, access]);
  const ownerSystemIds = new Set(memberships.filter(membership => membership.role === 'owner').map(membership => membership.game_system_id));
  const systemRoles = useMemo(() => new Map(memberships
    .map(membership => [membership.game_system_id, membership.role])), [memberships]);
  const isPlatformAdmin = identityMatches && (access?.is_platform_admin ?? false);
  const recentIds = useMemo(() => userId && recent.userId === userId ? recent.ids : [], [userId, recent]);
  const orderedSystems = useMemo(() => orderSystemsByRecency(identityMatches ? systems : [], recentIds), [identityMatches, systems, recentIds]);
  const mine = useMemo(() => orderedSystems.filter(system => systemRoles.has(system.id)), [orderedSystems, systemRoles]);
  const available = useMemo(() => mine.filter(system => system.is_active !== false), [mine]);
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

  const [, title, description] = views.find(([id]) => id === view) ?? views[0];

  return (
    <div className="platform worlds-dashboard" inert={loadingProfile || undefined} aria-busy={loadingProfile || undefined}>
      <LoginBridge />
      <main className="main-area">
        <AppHeader activeItem="Meus Sistemas" onLogout={onLogout} />

        <div className="worlds-content">
          {loadingProfile && <BifrostLoading variant="inline" label="Carregando perfil…" />}
          <RunicCarousel key={`highlights:${userId ?? 'anonymous'}`} recentSystem={recentSystem} recentRole={recentSystem ? systemRoles.get(recentSystem.id) : undefined} onContinue={continueAdventure} />
          {resumeStatus && <p role="status">{resumeStatus}</p>}

          <div className="worlds-section-heading">
            <h1 id="systems-title">{title}</h1>
            <p>{description}</p>
          </div>
          <nav aria-label="Biblioteca" className="worlds-library">
            {views.map(([id, label]) => <a key={id} href={'#' + id} onClick={event => openView(event, id)}
              aria-current={view === id ? 'page' : undefined}>{label}</a>)}
          </nav>
          {personal && !waiting && (systemsError || accessStatus === 'error')
            ? <div className="worlds-role-notice" role="alert">Não foi possível confirmar seus sistemas.
                <button onClick={() => setAccessAttempt(n => n + 1)}>Tentar novamente</button></div>
            : personal && !waiting && !(view === 'characters' ? available : mine).length
            ? <section className="worlds-section worlds-empty"><h2>{view === 'characters' ? 'Nenhum sistema ativo' : 'Você ainda não participa de um sistema'}</h2>
                <a className="worlds-primary" href="#explore" onClick={event => openView(event, 'explore')}>Explorar sistemas</a></section>
            : view === 'characters' && waiting
            ? <BifrostLoading variant="inline" label="Buscando sistemas…" />
            : view === 'characters'
            ? <MyCharacters key={userId} systems={available} />
            : <SystemsSection key={`systems:${userId ?? 'anonymous'}`} systems={personal ? mine : orderedSystems} loading={waiting} error={identityMatches ? systemsError : null} ownerSystemIds={ownerSystemIds} systemRoles={systemRoles}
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
