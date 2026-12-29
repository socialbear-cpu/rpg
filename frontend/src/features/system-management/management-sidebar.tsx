'use client';

import { Fragment, useState } from 'react';
import { UiIcon } from '../shell/ui-icon';
import { managementChapters, codexArea, codexSections, type ManagementCategory, type ManagementTopic } from './management-sections';

const areaKeywords: Partial<Record<ManagementCategory, string>> = {
  localities: 'salas comandos permissões jogadores vagas',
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
  const sections = codexSections(topics, roomsOnly);
  const active = codexArea({ section, topic });
  const search = normalize(query);
  const words = search.split(/\s+/);
  const results = sections.flatMap(({ section: id, topic: target, label, alias, links }) => [
    { id, topic: target, label, parent: '', words: [label, alias, target ? '' : areaKeywords[id]].join(' ') },
    ...links.filter(link => link.topic).map(link => ({
      id: link.section, topic: link.topic, label: link.label, parent: label, words: [label, link.label, link.words].join(' '),
    })),
  ]).filter(result => words.every(word => normalize(result.words).includes(word)));

  function openResult(result: (typeof results)[number]) {
    setQuery('');
    onNavigate(result.id, result.topic);
  }

  const current = sections.find(item => item.id === active);
  function topicLinks(className: string) {
    if (!current || current.links.length < 2) return null;
    return <div className={`system-management-topics ${className}`} role="group" aria-label={`Tópicos de ${current.label}`}>
      {current.links.map((link, index, entries) => <Fragment key={link.topic ?? link.section}>
        {link.group && entries[index - 1]?.group !== link.group && <span>{link.group}</span>}
        <button type="button" aria-current={link.section === section && link.topic === topic ? 'location' : undefined}
          onClick={() => onNavigate(link.section, link.topic)}>{link.label}</button>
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
      {results.map(result => <button key={!result.parent ? result.label : result.topic ? `${result.id}/${result.topic}` : result.id} type="button" onClick={() => openResult(result)}>
        {result.label}{result.parent && <small>{result.parent}</small>}
      </button>)}
    </nav> : <><nav className="system-management-nav" aria-label="Seções de gerenciamento">
      {managementChapters.map(chapter => {
        const items = chapter.sections.flatMap(id => sections.filter(item => item.id === id));
        if (!items.length) return null;
        return <div className="system-management-nav-chapter" key={chapter.title}>
          <p className="system-management-nav-label"><span aria-hidden="true">{chapter.rune}</span>{chapter.title}</p>
          {items.map(({ id, label, section: target, topic: defaultTopic }) => <Fragment key={id}>
            <button className="system-management-nav-item" type="button" id={`management-tab-${id}`}
              aria-current={active === id ? 'page' : undefined} aria-pressed={active === id}
              aria-controls={active === id ? section : undefined} onClick={() => onNavigate(target, defaultTopic)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><use href={`/images/ui-icons.svg#${id === 'world' ? 'location' : id === 'localities' ? 'message' : `management-${id}`}`} /></svg>
              <span>{label}</span>
            </button>
            {active === id && topicLinks('system-management-topics-desktop')}
          </Fragment>)}
        </div>;
      })}
    </nav>{topicLinks('system-management-topics-mobile')}</>}
  </aside>;
}
