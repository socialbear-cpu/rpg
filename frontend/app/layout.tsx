import { OfflineSupport } from './offline-support';
import type { Metadata } from 'next';
import './globals.css';
import '../src/features/shell/workspace.css';
import '../src/features/shell/overlays.css';
import '../src/features/loading/bifrost-loading.css';
import '../src/features/shell/app-footer.css';
import { BifrostLoadingProvider } from '../src/features/loading/bifrost-loading';
import { MessagesLauncher } from '../src/features/messages/messages-launcher';
import { AppFooter } from '../src/features/shell/app-footer';
import { AuthSessionBoundary } from '../src/features/account/auth-session-boundary';

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  manifest: '/manifest.webmanifest',
  title: 'Bifrost RPG · Sua próxima aventura',
  description: 'Crie sistemas de RPG, personalize fichas e reúna seu grupo.',
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body><OfflineSupport/><BifrostLoadingProvider><AuthSessionBoundary><div className="app-frame"><div className="app-page-content">{children}</div><AppFooter /></div><MessagesLauncher /></AuthSessionBoundary></BifrostLoadingProvider></body>
    </html>
  );
}
