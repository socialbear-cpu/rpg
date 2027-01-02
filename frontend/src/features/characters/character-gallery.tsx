'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import type { CharacterSheetField, SystemCharacter } from '../../api';
import { formatCharacterSheetValue } from '../character-sheet/format-value';
import { AppHeader } from '../shell/app-header';
import { PageNavigation } from '../shell/page-navigation';
import './characters.css';

interface CharacterGalleryProps {
  systemName: string;
  fields: CharacterSheetField[];
  fieldsByCharacterId?:Record<string,CharacterSheetField[]>;
  characters: SystemCharacter[];
  selectedCharacterId?: string | null;
  experienceByCharacterId?: Record<string, number>;
  focusCreate?: boolean;
  onCreate: () => void;
  onEnter: (characterId: string) => void;
  headerAction?: ReactNode;
}

const characterRunes = ['ᚨ', 'ᛉ', 'ᚱ', 'ᚠ', 'ᛟ', 'ᛞ', 'ᛃ', 'ᛇ'] as const;

function characterRune(characterId: string) {
  const runeIndex = [...characterId].reduce((sum, character) => sum + character.charCodeAt(0), 0) % characterRunes.length;
  return characterRunes[runeIndex];
}

export function CharacterGallery({ systemName, headerAction, ...selection }: CharacterGalleryProps) {
  return (
    <main className="character-entry-page character-gallery-page">
      <AppHeader activeItem="Meus Sistemas" />
      <PageNavigation backHref="/dashboard" backLabel="Meus sistemas">{headerAction}</PageNavigation>
      <header className="character-entry-heading character-gallery-heading">
        <div><span className="character-entry-eyebrow">ᚷ &nbsp; {systemName} · O destino chama &nbsp; ᚷ</span><h1>Escolha seu aventureiro</h1><p>Quem seguirá para a próxima aventura?</p></div>
      </header>
      <CharacterSelection {...selection} />
    </main>
  );
}

function PortalIcon() {
  return <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12" /><ellipse cx="16" cy="16" rx="7" ry="10" /><path d="M16 1.5v3M16 27.5v3M1.5 16h3M27.5 16h3M2.8 5.8l2.1 2.1M27.2 5.8l-2.1 2.1M2.8 26.2l2.1-2.1M27.2 26.2l-2.1-2.1M5 16h11m0 0-3-3m3 3-3 3" /></svg>;
}

type SelectionProps = Omit<CharacterGalleryProps, 'systemName' | 'headerAction' | 'onEnter'> & (
  | { library?: never; onEnter: CharacterGalleryProps['onEnter'] }
  | { library: { names: ReadonlyMap<string, string> }; onEnter?: never }
);

export function CharacterSelection({ focusCreate = false, fields, fieldsByCharacterId, characters, selectedCharacterId = null,
  experienceByCharacterId = {}, onCreate, onEnter, library }: SelectionProps) {
  const cardFields = [...fields].filter((field) => field.show_on_card).sort((a, b) => a.position - b.position);
  const [currentPage, setCurrentPage] = useState(0);
  const pageSize = 5;
  const pageCount = Math.ceil(characters.length / pageSize);

  useEffect(() => setCurrentPage(0), [characters]);

  return (
    <>
      {characters.length === 0 ? (
        <section className="character-gallery-empty" aria-labelledby="character-gallery-empty-title">
          <span className="character-gallery-empty-symbol" aria-hidden="true">＋</span>
          <h2 id="character-gallery-empty-title">Crie seu primeiro personagem</h2>
          <p>Seu próximo aventureiro começa aqui.</p>
          <button className="character-gallery-create" type="button" onClick={onCreate}>Criar personagem</button>
        </section>
      ) : <section className="character-carousel" aria-label="Personagens">
        {currentPage > 0 && <button className="character-carousel-control character-carousel-previous" type="button" aria-label="Mostrar personagens anteriores" aria-controls="character-gallery-cards" onClick={() => setCurrentPage((page) => page - 1)}>‹</button>}
        <div className="character-grid" id="character-gallery-cards" role="group" aria-live="polite" tabIndex={characters.length > 0 ? 0 : undefined} aria-label="Seleção de personagens">
          {characters.map((character, index) => {
            const cardField = (fieldsByCharacterId?(fieldsByCharacterId[character.id]??[]).filter(f=>f.show_on_card).sort((a,b)=>a.position-b.position):cardFields).find((field) => {
              const value = formatCharacterSheetValue(field, character.attributes[field.key]);
              return value !== '—' && value.trim() !== '';
            });
            return (
              <article className={`character-card ${selectedCharacterId === character.id ? 'character-card-selected' : ''}`} data-page-hidden={index < currentPage * pageSize || index >= (currentPage + 1) * pageSize || undefined} key={character.game_system_id + ":" + character.id}>
                <span className="character-card-rune" aria-hidden="true">{characterRune(character.id)}</span>
                {library && <p className="character-card-system">{library.names.get(character.game_system_id)}</p>}
                {cardField && <p className="character-card-detail"><span className="character-card-detail-label">{cardField.label}</span><span className="character-card-detail-value">{formatCharacterSheetValue(cardField, character.attributes[cardField.key])}</span></p>}
                <h2>{character.character_name}</h2>
                {experienceByCharacterId[character.id] !== undefined && <span className="character-card-level">Nível {experienceByCharacterId[character.id]}</span>}
                {library ? (
                  <Link className="character-portal-button" aria-label={`Entrar com ${character.character_name} em ${library.names.get(character.game_system_id)}`}
                    href={`/systems/${encodeURIComponent(character.game_system_id)}/home/${encodeURIComponent(character.id)}`}>
                    <PortalIcon />
                  </Link>
                ) : (
                  <button className="character-portal-button" type="button" aria-label={`Entrar com ${character.character_name}`} onClick={() => onEnter(character.id)}>
                    <PortalIcon />
                  </button>
                )}
              </article>
            );
          })}
          {characters.length % pageSize !== 0 && (
            <article className="character-card character-card-create" data-page-hidden={currentPage !== pageCount - 1 || undefined}>
              <span className="character-card-create-symbol" aria-hidden="true">＋</span>
              <h2>Novo personagem</h2>
              <p>{library ? 'Escolha um RPG para começar.' : 'Comece outra aventura neste sistema.'}</p>
              <button className="character-gallery-create" type="button" onClick={onCreate}>Criar personagem</button>
            </article>
          )}
        </div>
        {currentPage < pageCount - 1 && <button className="character-carousel-control character-carousel-next" type="button" aria-label="Mostrar próximos personagens" aria-controls="character-gallery-cards" onClick={() => setCurrentPage((page) => page + 1)}>›</button>}
      </section>}
      {characters.length > 1 && <p className="character-carousel-hint">Deslize para o lado para ver seus {characters.length} personagens.</p>}
      <footer className="character-gallery-footer">
        <div className="character-gallery-footer-content">
          <button autoFocus={focusCreate} className="character-gallery-create" type="button" onClick={onCreate}><span aria-hidden="true">＋</span> Criar novo personagem</button>
          <p>᛫ &nbsp; Cada jornada começa com uma escolha &nbsp; ᛫</p>
        </div>
      </footer>
    </>
  );
}
