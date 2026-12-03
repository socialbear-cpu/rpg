'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { BifrostBrand } from '../shell/bifrost-brand';
import { UiIcon } from '../shell/ui-icon';
import './character-creation.css';

export function CharacterCreationPage({ systemName, onCancel, children }: { systemName: string; onCancel: () => void; children: ReactNode }) {
  return <main className="character-entry-page character-creation-page" aria-labelledby="character-creation-title">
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
    <nav className="character-creation-navigation" aria-label="Navegação da página">
      <button type="button" className="app-header-back" onClick={onCancel}><UiIcon name="back" /> Voltar aos personagens</button>
    </nav>
    <header className="character-creation-brand-header">
      <Link className="app-header-brand" href="/dashboard" aria-label="Bifrost RPG início"><BifrostBrand /></Link>
      <p>RPG de mesa, do seu jeito.</p>
      <div className="character-creation-tabletop" aria-hidden="true">
        <span />
        <svg viewBox="0 0 48 50" fill="none"><path d="m24 3 20 11v22L24 47 4 36V14Z" stroke="currentColor" /><path d="m24 12 14 23H10Zm0-9v9M4 14l20-2 20 2M4 36l6-1 14 12 14-12 6 1" stroke="currentColor" opacity=".65" /><text x="24" y="30" fill="currentColor" textAnchor="middle">20</text></svg>
        <span />
      </div>
    </header>
    <header className="character-creation-heading">
      <p className="character-creation-system">{systemName}</p>
      <h1 id="character-creation-title">Crie seu personagem</h1>
      <p>Uma nova voz. Um novo destino.<br />Uma história que só você pode contar.</p>
    </header>
    {children}
    <footer className="character-creation-footer"><span aria-hidden="true">ᛒ &nbsp; ᛁ &nbsp; ᚠ &nbsp; ᚱ &nbsp; ᛟ &nbsp; ᛊ &nbsp; ᛏ</span><p>Uma ponte entre mestres, jogadores e histórias.</p></footer>
  </main>;
}
