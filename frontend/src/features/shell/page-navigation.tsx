'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { UiIcon } from './ui-icon';
import { CharacterMenu, type CharacterSheetPreview } from './character-menu';
import './page-navigation.css';

interface PageNavigationProps {
  backHref?: string;
  replaceBack?: boolean;
  backLabel?: string;
  iconOnlyBack?: boolean;
  onBack?: () => void;
  characterSheet?: CharacterSheetPreview | null;
  onOpenCharacterSheet?: () => void;
  onSwitchCharacter?: () => void;
  children?: ReactNode;
}

export function PageNavigation({ backHref, replaceBack, onBack, backLabel = 'Voltar', iconOnlyBack, characterSheet, onOpenCharacterSheet, onSwitchCharacter, children }: PageNavigationProps) {
  const characterMenu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function closeMenu(event: MouseEvent | KeyboardEvent) {
      const menu = characterMenu.current;
      if (!menu?.open) return;
      if (event instanceof KeyboardEvent && event.key === 'Escape') {
        menu.open = false;
        menu.querySelector('summary')?.focus();
      } else if (event instanceof MouseEvent && event.target instanceof Node && !menu.contains(event.target)) {
        menu.open = false;
      }
    }
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', closeMenu);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', closeMenu);
    };
  }, []);

  return <nav className="page-navigation" aria-label="Navegação da página">
    {backHref && <Link className="app-header-back" href={backHref} replace={replaceBack} data-replace-back={replaceBack || undefined}
      aria-label={iconOnlyBack ? backLabel : undefined} title={iconOnlyBack ? backLabel : undefined}
      onNavigate={onBack ? event => { event.preventDefault(); onBack(); } : undefined}>
      {iconOnlyBack ? <UiIcon name="back" /> : `← ${backLabel}`}
    </Link>}
    {characterSheet && <CharacterMenu preview={characterSheet} menuRef={characterMenu} onOpenSheet={onOpenCharacterSheet} onSwitch={onSwitchCharacter} />}
    {children && <div className="page-navigation-actions">{children}</div>}
  </nav>;
}
