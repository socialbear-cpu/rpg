'use client';

import { usePathname } from 'next/navigation';
import { LegalLinks } from '../legal/legal-links';

export function AppFooter() {
  const pathname = usePathname();

  if (!pathname || pathname === '/') return null;
  if (/^\/systems\/[^/]+\/home\/[^/]+\/?$/.test(pathname)) return null;

  return <footer className="app-footer">
    <div className="app-footer-inner">
      <div className="app-footer-copy">
        <span className="app-footer-brand">Bifrost RPG <span>© {new Date().getFullYear()}</span></span>
        <p>Uma ponte entre mestres, jogadores e histórias.</p>
      </div>
      <nav className="legal-links" aria-label="Informações legais"><LegalLinks /></nav>
    </div>
  </footer>;
}
