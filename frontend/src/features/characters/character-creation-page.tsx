'use client';

import type { ReactNode } from 'react';
import { AppHeader } from '../shell/app-header';
import './character-creation.css';

export function CharacterCreationPage({ systemName, children }: { systemName: string; children: ReactNode }) {
  return <main className="character-entry-page character-creation-page" aria-labelledby="character-creation-title">
    <AppHeader activeItem="Meus Sistemas" />
    <svg className="character-creation-bridge" viewBox="0 0 1440 400" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="character-creation-spectrum"><stop stopColor="#72cbd4" /><stop offset=".35" stopColor="#9aabed" /><stop offset=".6" stopColor="#c3a4dc" /><stop offset=".8" stopColor="#dc9eae" /><stop offset="1" stopColor="#d7bc8f" /></linearGradient>
        <linearGradient id="character-creation-fade" x2="0" y2="1"><stop stopColor="white" stopOpacity="0" /><stop offset=".35" stopColor="white" stopOpacity=".4" /><stop offset="1" stopColor="white" /></linearGradient>
        <mask id="character-creation-bridge-mask"><path fill="url(#character-creation-fade)" d="M0 0h1440v400H0z" /></mask>
      </defs>
      <g stroke="url(#character-creation-spectrum)" mask="url(#character-creation-bridge-mask)">
        <path d="M670 0 270 400M695 0 495 400M720 0v400M745 0l200 400M770 0l400 400" />
        <path d="M670 0h100l400 400H270Z" fill="url(#character-creation-spectrum)" fillOpacity=".025" />
      </g>
    </svg>
    <header className="character-creation-heading">
      <p className="character-creation-system">{systemName}</p>
      <h1 id="character-creation-title">Crie seu personagem</h1>
      <p>Uma nova voz. Um novo destino.<br />Uma história que só você pode contar.</p>
    </header>
    {children}
    <footer className="character-creation-footer"><span aria-hidden="true">ᛒ &nbsp; ᛁ &nbsp; ᚠ &nbsp; ᚱ &nbsp; ᛟ &nbsp; ᛊ &nbsp; ᛏ</span><p>Uma ponte entre mestres, jogadores e histórias.</p></footer>
  </main>;
}
