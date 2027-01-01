'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { flushSync } from 'react-dom';
import { getValidAccessToken, hasSession, hasRecoverySession, revalidateRestoredSession, sessionRequiresMfa, subscribeSessionChanges } from '../../supabase-auth';
import { readAuthCallback } from '../../auth-state';
import { safeAuthReturnPath } from '../../auth-navigation';
import { BifrostLoading } from '../loading/bifrost-loading';

const sectionAnchor = /^#[\w-]+(?:\/[\w-]+)*$/;

export function AuthSessionBoundary({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const loginDestination = useRef<URL | null>(null);
  // A cached return can repeat the requested anchor. Normalize it before the editor reads the section.
  useLayoutEffect(() => {
    const { origin, search, hash } = window.location;
    const destination = loginDestination.current;
    loginDestination.current = null;
    if (pathname === '/' || pathname === '/security') {
      const params = new URLSearchParams(search);
      if (pathname === '/security' && params.get('manage') === '1') return;
      const target = new URL(safeAuthReturnPath(params.get('next'), origin), origin);
      if (sectionAnchor.test(target.hash)) loginDestination.current = target;
    } else if (destination && destination.pathname === pathname && destination.search === search
      && (!hash || hash === destination.hash + destination.hash)
      && hasSession() && !sessionRequiresMfa()) {
      history.replaceState(history.state, '', destination.hash);
    }
  }, [pathname]);
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ path: '', ready: false, error: false });
  const [bootstrapped, setBootstrapped] = useState(false);
  const [suspended, setSuspended] = useState(false);
  const retry = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (state.error && state.path === pathname) retry.current?.focus();
  }, [state.error, state.path, pathname]);
  const publicDocument = pathname === '/privacidade' || pathname === '/termos';

  useEffect(() => {
    if (!/^\/dashboard\/systems\/[^/]+\/manage\/?$/.test(pathname)) return;
    function hide(event: PageTransitionEvent) {
      if (!event.persisted) return;
      // Keep private editor contents out of the cached document, including pending dialogs.
      flushSync(() => {
        setSuspended(true);
        setBootstrapped(false);
        setState({ path: '', ready: false, error: false });
      });
    }
    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      revalidateRestoredSession();
      setSuspended(false);
      setAttempt(value => value + 1);
    }
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', restore);
    };
  }, [pathname]);

  useEffect(() => subscribeSessionChanges(() => {
    setState({ path: '', ready: false, error: false });
    setAttempt(value => value + 1);
  }), []);

  useEffect(() => {
    if (publicDocument || suspended) return;
    let active = true;
    const callback = readAuthCallback(window.location.hash);
    // Existing callback screens own URL cleanup and one-shot confirmation markers.
    if (callback.shouldCleanUrl) { setBootstrapped(true); setState({ path: pathname, ready: true, error: false }); return; }
    void getValidAccessToken().then(token => {
      if (!active) return;
      const protectedPage = /^\/(dashboard|systems|account-settings|security|profile|players|friends|trading|messages)(\/|$)/.test(pathname);
      // Keep navigation anchors, never forward callback parameters in the return URL.
      const { pathname: path, search, hash, origin } = window.location;
      const anchor = sectionAnchor.test(hash) ? hash : '';
      const next = safeAuthReturnPath(path + search + anchor, origin);
      if (!token && protectedPage) { router.replace(`/?next=${encodeURIComponent(next)}`); return; }
      if (token && hasRecoverySession() && pathname !== '/' && pathname !== '/security') { router.replace('/'); return; }
      if (token && protectedPage && pathname !== '/security' && sessionRequiresMfa()) {
        router.replace(`/security?next=${encodeURIComponent(next)}`); return;
      }
      setBootstrapped(true);
      setState({ path: pathname, ready: true, error: false });
    }).catch(() => { if (active) setState({ path: pathname, ready: false, error: true }); });
    return () => { active = false; };
  }, [attempt, pathname, publicDocument, router, suspended]);

  // Keep global drafts and the login/recovery screen mounted during same-session navigation.
  if (publicDocument || (bootstrapped && (hasSession() || pathname === '/')) || (state.path === pathname && state.ready)) return children;
  if (state.path === pathname && state.error) return <section className="shell" aria-label="Sessão indisponível">
    <p id="session-retry-message" role="alert">Não foi possível restaurar sua sessão. Verifique sua conexão e tente novamente.</p>
    <button ref={retry} aria-describedby="session-retry-message" className="button primary" type="button" onClick={() => { setState({ path: '', ready: false, error: false }); setAttempt(value => value + 1); }}>Tentar novamente</button>
  </section>;
  return <BifrostLoading label="Restaurando sua sessão…" variant="screen" />;
}
