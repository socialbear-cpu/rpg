'use client';

import { Fragment, useState } from 'react';
import { UiIcon } from '../shell/ui-icon';
import { managementChapters, managementSections, type ManagementCategory, type ManagementTopic } from './management-sections';

const areaKeywords: Partial<Record<ManagementCategory, string>> = {
  localities: 'salas mapa rotas permissões jogadores vagas',
  events: 'agenda presença inscrições recompensas',
  people: 'membros personagens cargos permissões histórico',
  sheet: 'personagem fórmulas campos regras publicar versões',
};

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

export function ManagementSidebar({ name, section, topic, roomsOnly, topics, onNavigate }: {
  name: string;
  section: ManagementCategory;
  topic?: string;
  roomsOnly: boolean;
  topics: Partial<Record<ManagementCategory, readonly ManagementTopic[]>>;
  onNavigate: (section: ManagementCategory, topic?: string) => void;
}) {
  const [query, setQuery] = useState('');
  const sections = managementSections.filter(item => !roomsOnly || item.id === 'localities');
  const search = normalize(query);
  const words = search.split(/\s+/);
  const results = sections.flatMap(({ id, label }) => [
    { id, label, topic: undefined, words: `${label} ${areaKeywords[id] ?? ''}` },
    ...(topics[id] ?? []).map(([topic, title, keywords]) => ({ id, label: title, topic, words: `${title} ${keywords}` })),
  ]).filter(result => words.every(word => normalize(result.words).includes(word)));

  function openResult(result: (typeof results)[number]) {
    setQuery('');
    onNavigate(result.id, result.topic);
  }

  const activeLabel = sections.find(item => item.id === section)?.label;
  function topicLinks(className: string) {
    if (!topics[section]?.length) return null;
    return <div className={`system-management-topics ${className}`} role="group" aria-label={`Tópicos de ${activeLabel}`}>
      {topics[section]?.map(([topicId, title, , group], index, entries) => <Fragment key={topicId}>
        {group && entries[index - 1]?.[3] !== group && <span>{group}</span>}
        <button type="button" aria-current={topic === topicId ? 'location' : undefined} onClick={() => onNavigate(section, topicId)}>{title}</button>
      </Fragment>)}
    </div>;
  }

  return <aside className="system-management-sidebar">
    <div className="system-management-codex">
      <p className="system-management-codex-title"><span aria-hidden="true">ᚱ</span>Códice</p>
      <p className="system-management-codex-name">{name}</p>
    </div>
    {!roomsOnly && <form role="search" className="system-management-search" onSubmit={event => {
      event.preventDefault();
      if (search && results.length) openResult(results.find(result => normalize(result.label) === search) ?? results[0]!);
    }}>
      <UiIcon name="search" />
      <input type="search" aria-label="Buscar no Códice" placeholder="Buscar" value={query}
        onChange={event => setQuery(event.target.value)} onKeyDown={event => {
          if (event.key === 'Escape' && query) { event.preventDefault(); setQuery(''); }
        }} />
    </form>}
    {search ? <nav className="system-management-search-results" aria-label="Resultados da busca">
      <p role="status">{results.length ? `${results.length} ${results.length === 1 ? 'recurso encontrado' : 'recursos encontrados'}` : 'Nenhum recurso encontrado.'}</p>
      {results.map(result => <button key={result.topic ? `${result.id}/${result.topic}` : result.id} type="button" onClick={() => openResult(result)}>
        {result.label}{result.topic && <small>{sections.find(item => item.id === result.id)?.label}</small>}
      </button>)}
    </nav> : <><nav className="system-management-nav" aria-label="Seções de gerenciamento">
      {managementChapters.map(chapter => {
        const items = chapter.sections.flatMap(id => sections.filter(item => item.id === id));
        if (!items.length) return null;
        return <div className="system-management-nav-chapter" key={chapter.title}>
          <p className="system-management-nav-label"><span aria-hidden="true">{chapter.rune}</span>{chapter.title}</p>
          {items.map(({ id, label }) => <Fragment key={id}>
            <button className="system-management-nav-item" type="button" id={`management-tab-${id}`}
              aria-current={section === id ? 'page' : undefined} aria-pressed={section === id}
              aria-controls={section === id ? id : undefined} onClick={() => onNavigate(id)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><use href={`/images/ui-icons.svg#${id === 'localities' ? 'location' : `management-${id}`}`} /></svg>
              <span>{label}</span>
            </button>
            {section === id && topicLinks('system-management-topics-desktop')}
          </Fragment>)}
        </div>;
      })}
    </nav>{topicLinks('system-management-topics-mobile')}</>}
  </aside>;
}
