'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getMyProfile, type Profile } from '../../api';
import { hasSession, sessionRequiresMfa, signOut } from '../../supabase-auth';
import { BifrostBrand } from './bifrost-brand';
import { NotificationCenter } from '../notifications/notification-center';
import { LegalLinks } from '../legal/legal-links';
import './app-header.css';

interface AppHeaderProps {
  directNavigation?: boolean;
  activeItem?: string;
  onLogout?: (proceed: () => void) => void;
}

const socialItems = [
  { label: 'Amigos', href: '/friends' },
  { label: 'Trocas', href: '/trading' },
];

export function AppHeader({ directNavigation = false, activeItem = 'Meus Sistemas', onLogout }: AppHeaderProps) {
  const router = useRouter();
  const header = useRef<HTMLElement>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (hasSession() && sessionRequiresMfa()) {
      router.replace(`/security?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    getMyProfile().then(result => {
      if (cancelled) return;
      setProfile(result);
      if (!result.username) router.replace('/dashboard');
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [router]);

  useEffect(() => {
    function closeMenu(event: MouseEvent | KeyboardEvent) {
      const openMenus = Array.from(header.current?.querySelectorAll<HTMLDetailsElement>('details[open][data-menu]') ?? []);
      if (event instanceof KeyboardEvent && event.key === 'Escape') {
        const activeMenu = openMenus.find(menu => menu.contains(document.activeElement)) ?? openMenus[openMenus.length - 1];
        for (const menu of openMenus) menu.open = false;
        activeMenu?.querySelector('summary')?.focus();
        return;
      }
      for (const menu of openMenus) {
        if (event instanceof MouseEvent && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
      }
    }
    const controller = new AbortController();
    document.addEventListener('pointerdown', closeMenu, controller);
    document.addEventListener('keydown', closeMenu, controller);
    return () => controller.abort();
  }, []);

  async function logout() {
    await signOut();
    router.replace('/');
  }

  const profileName = profile?.username ? `@${profile.username}` : profile?.display_name || 'Jogador';
  const avatarInitial = (profile?.username || profileName).charAt(0).toUpperCase();
  const normalizedActiveItem = activeItem.trim().toUpperCase();
  const socialActive = socialItems.some(item => item.label.toUpperCase() === normalizedActiveItem);
  const socialLinks = (className: string) => socialItems.map(item =>
    <Link key={item.href} className={className} href={item.href} aria-current={normalizedActiveItem === item.label.toUpperCase() ? 'page' : undefined}>{item.label}</Link>);
  const playActive = normalizedActiveItem === 'MEUS SISTEMAS' || normalizedActiveItem === 'CRIAR SISTEMA';

  return (
    <><header className="app-header" ref={header}>
      <div className="app-header-leading">
        <Link className="app-header-brand" href="/dashboard" aria-label="Bifrost RPG início"><BifrostBrand /></Link>
      </div>
      <nav className="app-header-nav" aria-label="Navegação principal">
        <Link className={directNavigation ? 'app-header-nav-link' : 'app-header-nav-link bifrost-tab'} href="/dashboard" aria-current={playActive ? 'page' : undefined}>Início</Link>
        {directNavigation ? socialLinks('app-header-nav-link') : <details className="app-header-social" data-menu>
          <summary className="app-header-nav-link bifrost-tab" data-active={socialActive || undefined}>Social <span aria-hidden="true">⌄</span></summary>
          <nav className="app-header-social-popover" aria-label="Social" onClick={event => event.currentTarget.closest('details')?.removeAttribute('open')}>
            {socialLinks('app-header-social-link')}
          </nav>
        </details>}
      </nav>
      {!directNavigation && <details className="app-header-mobile-menu" data-menu>
        <summary aria-label="Abrir navegação"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 6h14M5 12h14M5 18h14" /></svg></summary>
        <nav aria-label="Navegação principal" onClick={event => event.currentTarget.closest('details')?.removeAttribute('open')}>
          <Link className="bifrost-tab" href="/dashboard" aria-current={playActive ? 'page' : undefined}>Início</Link>
          <span className="app-header-mobile-label">Social</span>
          {socialLinks('bifrost-tab')}
        </nav>
      </details>}
      <div className="app-header-actions">
        <NotificationCenter compact />
        <details className="app-header-profile" data-menu>
          <summary className="app-header-profile-trigger" aria-label="Abrir conta" title="Conta">
            <span className="app-header-account-avatar">{profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : avatarInitial}</span>
            {!directNavigation && <span className="app-header-account-label">Conta</span>}
          </summary>
          <section className="app-header-profile-popover" aria-label="Conta">
            <div className="app-header-profile-identity">
              <div className="app-header-profile-avatar">{profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : avatarInitial}</div>
              <div><strong>{profileName}</strong><span>Conta Bifrost</span></div>
            </div>
            <nav className="app-header-profile-options" aria-label="Opções da conta">
              <Link href="/profile">Meu perfil <span aria-hidden="true">↗</span></Link>
              <Link href="/account-settings">Configurações <span aria-hidden="true">↗</span></Link>
              <LegalLinks />
              <button type="button" className="app-header-logout" onClick={() => onLogout ? onLogout(logout) : void logout()}>Sair da conta</button>
            </nav>
          </section>
        </details>
      </div>
    </header>
    </>
  );
}
