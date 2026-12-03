import type { Metadata } from 'next';
import './globals.css';
import '../src/features/shell/workspace.css';
import '../src/features/shell/overlays.css';
import '../src/features/loading/bifrost-loading.css';
import { BifrostLoadingProvider } from '../src/features/loading/bifrost-loading';
import { MessagesLauncher } from '../src/features/messages/messages-launcher';

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'Bifrost RPG · Sua próxima aventura',
  description: 'Crie sistemas de RPG, personalize fichas e reúna seu grupo.',
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body><BifrostLoadingProvider>{children}<MessagesLauncher /></BifrostLoadingProvider></body>
    </html>
  );
}
