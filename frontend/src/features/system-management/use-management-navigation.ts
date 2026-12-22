'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useManagementDrafts } from './management-drafts-provider';
import { managementSections, managementTopics, type ManagementCategory } from './management-sections';
import { managementHistoryIndex as indexKey, registerManagementHistoryGuard } from './management-history-guard';

type NavigationEvent = Event & { navigationType: string; hashChange?: boolean; destination: { key: string; url: string; sameDocument: boolean } };
type BrowserNavigation = EventTarget & { currentEntry?: { index: number }; traverseTo: (key: string) => { finished: Promise<unknown> } };
function browserNavigation() { return (window as Window & { navigation?: BrowserNavigation }).navigation; }
function browserIndex(): number | undefined {
  return browserNavigation()?.currentEntry?.index;
}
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
  const router = useRouter();
  const drafts = useManagementDrafts();
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const [position, setPosition] = useState<ManagementLocation>({ section: 'overview' });
  const current = useRef<{ href: string; index: number; state: Record<string, unknown> | null }>({ href: '', index: 0, state: null });
  useEffect(() => {
    let restoring = false;
    let resume: (() => void) | null = null;
    let allowTraversal = false;
    const managementPath = location.pathname;
    const initialIndex = browserIndex() ?? Number(history.state?.[indexKey] ?? 0);
    history.replaceState({ ...history.state, [indexKey]: initialIndex }, '', location.href);
    function trackCurrentEntry() {
      if (location.pathname !== managementPath) return;
      current.current = {
        href: location.href,
        index: browserIndex() ?? Number(history.state?.[indexKey] ?? initialIndex),
        state: history.state,
      };
    }
    function sync() {
      if (location.pathname !== managementPath) return;
      const next = readSection(roomsOnly);
      if (location.hash !== sectionHash(next)) history.replaceState(history.state, '', sectionHash(next));
      trackCurrentEntry();
      setPosition(next);
    }
    sync();
    function pop(event: PopStateEvent) {
      if (restoring) {
        event.stopImmediatePropagation(); restoring = false;
        const next = resume; resume = null; next?.(); return;
      }
      let targetIndex = browserIndex() ?? event.state?.[indexKey];
      if (targetIndex == null) {
        const previous = new URL(current.current.href);
        if (previous.pathname === location.pathname && previous.search === location.search && previous.hash !== location.hash) {
          // Carry the router state into native fragment entries so they can be traversed without a reload.
          targetIndex = current.current.index + 1;
          history.replaceState({ ...current.current.state, ...history.state, [indexKey]: targetIndex }, '', location.href);
        }
      }
      if (!allowTraversal && draftsRef.current?.isPending()) {
        event.stopImmediatePropagation();
        if (targetIndex === undefined || targetIndex === null) {
          // Older browsers expose no traversal direction for unmarked entries.
          // Keep the editor and explicitly recreate the requested destination.
          const targetUrl = location.href;
          history.replaceState({ ...history.state, [indexKey]: current.current.index }, '', current.current.href);
          draftsRef.current.requestNavigation(() => {
            const url = new URL(targetUrl);
            if(url.pathname===managementPath){history.pushState(history.state,'',targetUrl);sync();}
            else router.push(url.pathname+url.search+url.hash);
          });
          return;
        }
        const target = Number(targetIndex);
        const delta = target - current.current.index;
        if (!delta) { history.replaceState(history.state, '', current.current.href); sync(); return; }
        restoring = true;
        resume = () => draftsRef.current?.requestNavigation(() => { allowTraversal = true; history.go(delta); });
        history.go(-delta);
        return;
      }
      allowTraversal = false; sync();
    }
    function hash() { if (!restoring && !draftsRef.current?.isPending()) sync(); }
    const navigation = browserNavigation();
    function navigate(event: Event) {
      const next = event as NavigationEvent;
      if (!next.cancelable || !next.destination.sameDocument || restoring || allowTraversal || !draftsRef.current?.isPending()) return;
      if (next.hashChange && next.navigationType === 'push') {
        next.preventDefault();
        draftsRef.current.requestNavigation(() => { history.pushState(history.state,'',next.destination.url); sync(); });
        return;
      }
      if (next.navigationType !== 'traverse') return;
      next.preventDefault();
      draftsRef.current.requestNavigation(() => {
        allowTraversal = true;
        void navigation?.traverseTo(next.destination.key).finished.catch(() => { allowTraversal = false; });
      });
    }
    function click(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href, location.href);
      if (!['http:', 'https:'].includes(url.protocol) || url.href === location.href || !draftsRef.current?.isPending()) return;
      event.preventDefault(); event.stopPropagation();
      draftsRef.current.requestNavigation(() => {
        if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) { history.pushState(history.state, '', url); sync(); }
        else if (url.origin === location.origin) router.push(url.pathname + url.search + url.hash);
        else location.assign(url.href);
      });
    }
    const unregisterHistoryGuard = registerManagementHistoryGuard({ pop, pushed: trackCurrentEntry });
    navigation?.addEventListener('navigate', navigate);
    window.addEventListener('hashchange', hash);
    document.addEventListener('click', click, true);
    return () => { unregisterHistoryGuard(); navigation?.removeEventListener('navigate', navigate); window.removeEventListener('hashchange', hash); document.removeEventListener('click', click, true); };
  }, [roomsOnly, router]);
  function selectSection(section: ManagementCategory, topic?: string) {
    const next = roomsOnly ? { section: 'localities' } as const : { section, topic };
    if (sectionHash(next) === sectionHash(position)) return;
    const proceed = () => { history.pushState(history.state, '', sectionHash(next)); setPosition(next); };
    const staysInEditor = section === position.section && (section === 'overview' || section === 'settings');
    if (drafts && !staysInEditor) drafts.requestNavigation(proceed); else proceed();
  }
  return { ...position, selectSection };
}
