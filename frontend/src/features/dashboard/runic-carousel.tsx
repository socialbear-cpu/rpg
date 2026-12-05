'use client';

import { useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { LoginTabletopMark } from './login-identity';
import type { GameSystem, SystemRole } from '../../api';

const highlights = [
  { title: 'A mesa está pronta.', description: 'Suas fichas, seus personagens e seus sistemas de RPG em um só lugar.', action: 'Escolher aventura', href: '#systems-title' },
  { title: 'Comece uma nova história.', description: 'Crie seu sistema, prepare as fichas e reúna seu grupo.', action: 'Forjar um sistema', href: '/dashboard/systems/new' },
  { title: 'Boas histórias pedem companhia.', description: 'Encontre seus amigos e prepare o próximo encontro do seu grupo.', action: 'Encontrar amigos', href: '/friends' },
];

interface RunicCarouselProps {
  recentSystem?: GameSystem;
  recentRole?: SystemRole;
  onContinue?: (systemId: string) => void;
}

export function RunicCarousel({ recentSystem, recentRole, onContinue }: RunicCarouselProps = {}) {
  const [activeSlide, setActiveSlide] = useState(0);
  const isRecent = activeSlide === 0 && recentSystem && onContinue;
  const slide = isRecent ? { ...highlights[0], title: recentSystem.name, description: recentSystem.description || 'Retome sua história e descubra o próximo capítulo.', action: 'Continuar aventura' } : highlights[activeSlide];

  function navigateControls(event: KeyboardEvent<HTMLDivElement>) {
    if (!(event.target instanceof HTMLButtonElement) || event.altKey || event.ctrlKey || event.metaKey) return;

    switch (event.key) {
      case 'ArrowLeft':
        setActiveSlide(current => (current + highlights.length - 1) % highlights.length);
        break;
      case 'ArrowRight':
        setActiveSlide(current => (current + 1) % highlights.length);
        break;
      case 'Home':
        setActiveSlide(0);
        break;
      case 'End':
        setActiveSlide(highlights.length - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <section className="runic-carousel" aria-label="Destaques do Bifrost" aria-roledescription="carrossel">
      <LoginTabletopMark />
      <div className="runic-carousel-copy" role="group" aria-roledescription="slide" aria-label={`Destaque ${activeSlide + 1} de ${highlights.length}`}>
        <div aria-live="polite" aria-atomic="true">
          {isRecent && <p className="runic-recent-label">Última aventura acessada</p>}
          <p className="runic-title">{slide.title}</p>
          <p className="runic-description">{slide.description}</p>
          {isRecent && <p className="runic-recent-details">
            {recentRole && <span>Seu papel: {({ owner: 'Mestre', mod: 'Moderador', user: 'Jogador' })[recentRole]}</span>}
            {recentSystem.play_mode?.length ? <span>{recentSystem.play_mode.map(mode => mode === 'voice' ? 'Voz' : 'Texto').join(' · ')}</span> : null}
          </p>}
        </div>
        {isRecent ? <button type="button" className="runic-hero-action" aria-label={`Continuar aventura em ${recentSystem.name}`} onClick={() => onContinue(recentSystem.id)}>{slide.action}<span aria-hidden="true">↗</span></button>
          : <Link className="runic-hero-action" href={slide.href}>{slide.action}<span aria-hidden="true">↗</span></Link>}
      </div>
      <div className="runic-carousel-controls" aria-label="Navegação dos destaques" onKeyDown={navigateControls}>
        <button type="button" className="runic-arrow" aria-label="Destaque anterior" onClick={() => setActiveSlide((current) => (current + highlights.length - 1) % highlights.length)}>←</button>
        <div>{highlights.map((highlight, index) => <button key={highlight.href} className="runic-pagination" type="button" aria-label={`Mostrar destaque ${index + 1}`} aria-pressed={index === activeSlide} onClick={() => setActiveSlide(index)}><span /></button>)}</div>
        <span className="runic-slide-count" aria-hidden="true">0{activeSlide + 1} / 0{highlights.length}</span>
        <button type="button" className="runic-arrow" aria-label="Próximo destaque" onClick={() => setActiveSlide((current) => (current + 1) % highlights.length)}>→</button>
      </div>
    </section>
  );
}
