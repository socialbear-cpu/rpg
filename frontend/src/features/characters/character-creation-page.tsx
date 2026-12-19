'use client';

import type { ReactNode } from 'react';
import { AppHeader } from '../shell/app-header';
import './character-creation.css';

export function CharacterCreationPage({ systemName, children }: { systemName: string; children: ReactNode }) {
  return <main className="character-entry-page character-creation-page" aria-labelledby="character-creation-title">
    <AppHeader activeItem="Meus Sistemas" />
    <svg className="character-creation-bridge" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true"><image href="/images/bifrost-bridge.svg" width="1440" height="400" /></svg>
    <header className="character-creation-heading">
      <p className="character-creation-system">{systemName}</p>
      <h1 id="character-creation-title">Crie seu personagem</h1>
      <p>Uma nova voz. Um novo destino.<br />Uma história que só você pode contar.</p>
    </header>
    {children}
    <footer className="character-creation-footer"><span aria-hidden="true">ᛒ &nbsp; ᛁ &nbsp; ᚠ &nbsp; ᚱ &nbsp; ᛟ &nbsp; ᛊ &nbsp; ᛏ</span><p>Uma ponte entre mestres, jogadores e histórias.</p></footer>
  </main>;
}
