'use client';

import { useCallback, useState } from 'react';
import { useEditorNavigation } from '../shell/use-editor-navigation';
import { useManagementDrafts } from './management-drafts-provider';
import { anchoredTopics, managementSections, managementTopics, type ManagementCategory } from './management-sections';

type ManagementLocation = { section: ManagementCategory; topic?: string };

function readSection(roomsOnly: boolean): ManagementLocation {
  const [hash, requestedTopic] = window.location.hash.slice(1).split('/');
  const section = roomsOnly ? 'localities' : managementSections.find(section => section.id === hash)?.id ?? 'overview';
  const topic = managementTopics[section]?.some(([id]) => id === requestedTopic) ? requestedTopic : undefined;
  return { section, topic };
}

function sectionHash({ section, topic }: ManagementLocation) {
  return topic ? `#${section}/${topic}` : `#${section}`;
}

export function useManagementNavigation(roomsOnly: boolean) {
  const drafts = useManagementDrafts();
  const [position, setPosition] = useState<ManagementLocation>({ section: 'overview' });
  const sync = useCallback(() => {
    const next = readSection(roomsOnly);
    if (location.hash !== sectionHash(next)) history.replaceState(history.state, '', sectionHash(next));
    setPosition(next);
  }, [roomsOnly]);
  const keepsEditor = useCallback((from: URL, url: URL) => {
    const [section, topic] = url.hash.slice(1).split('/');
    return !roomsOnly && from.origin === url.origin && from.pathname === url.pathname && from.search === url.search
      && from.hash !== url.hash && from.hash.split('/')[0] === '#' + section
      && (section === 'overview' || section === 'settings')
      && (!topic || anchoredTopics[section].some(([id]) => id === topic));
  }, [roomsOnly]);
  useEditorNavigation(drafts, sync, keepsEditor);

  function selectSection(section: ManagementCategory, topic?: string) {
    const next = roomsOnly ? { section: 'localities' } as const : { section, topic };
    if (sectionHash(next) === sectionHash(position)) return;
    const proceed = () => { history.pushState(history.state, '', sectionHash(next)); setPosition(next); };
    const staysInEditor = section === position.section && (section === 'overview' || section === 'settings');
    if (drafts && !staysInEditor) drafts.requestNavigation(proceed); else proceed();
  }
  return { ...position, selectSection };
}
