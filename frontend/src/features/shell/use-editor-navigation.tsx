'use client';

import { useEffect, useRef, useState } from 'react';
import { Modal } from './modal';
import { useRouter } from 'next/navigation';
import { managementHistoryIndex as indexKey, registerManagementHistoryGuard } from '../system-management/management-history-guard';

type NavigationEvent = Event & { navigationType: string; hashChange?: boolean; destination: { key: string; url: string; sameDocument: boolean } };
type BrowserNavigation = EventTarget & { currentEntry?: { index: number }; traverseTo: (key: string) => { finished: Promise<unknown> } };


type Guard = { isPending: () => boolean; requestNavigation: (proceed: () => void) => void };

export function useEditorNavigation(
  drafts: Guard | null,
  onLocation?: () => void,
  keep?: (from: URL, url: URL) => boolean,
) {
  const router = useRouter();
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  useEffect(() => {
    const navigation = (window as Window & { navigation?: BrowserNavigation }).navigation;
    const index = () => navigation?.currentEntry?.index ?? history.state?.[indexKey];
    const pending = () => draftsRef.current?.isPending();
    const request = (proceed: () => void) => draftsRef.current?.requestNavigation(proceed);
    let current = entry();
    let resume: (() => void) | null = null;
    let allowTraversal = false;
    const editorPath = location.pathname;
    function keepsEditor(url: URL) {
      return keep?.(new URL(current.href), url) ?? false;
    }
    history.replaceState({ ...history.state, [indexKey]: current.index }, '', location.href);
    function entry() {
      return { href: location.href, index: index() ?? 0, state: history.state };
    }
    function trackCurrentEntry() {
      if (location.pathname === editorPath) current = entry();
    }
    function sync() {
      if (location.pathname !== editorPath) return;
      onLocation?.();
      trackCurrentEntry();
    }
    sync();
    function open(url: URL, replace = false) {
      if (url.origin !== location.origin) location.assign(url.href);
      else if (url.pathname === editorPath && url.search === location.search) {
        history.pushState(history.state, '', url);
        sync();
      } else {
        const href = url.pathname + url.search + url.hash;
        if (replace) router.replace(href); else router.push(href);
      }
    }
    function pop(event: PopStateEvent) {
      if (resume) {
        event.stopImmediatePropagation();
        const next = resume; resume = null; next(); return;
      }
      let targetIndex = navigation?.currentEntry?.index ?? event.state?.[indexKey];
      if (targetIndex == null) {
        const previous = new URL(current.href);
        if (previous.pathname === location.pathname && previous.search === location.search && previous.hash !== location.hash) {
          // Carry the router state into native fragment entries so they can be traversed without a reload.
          targetIndex = current.index + 1;
          history.replaceState({ ...current.state, ...history.state, [indexKey]: targetIndex }, '', location.href);
        }
      }
      if (!allowTraversal && pending() && !keepsEditor(new URL(location.href))) {
        event.stopImmediatePropagation();
        if (targetIndex == null) {
          // Older browsers expose no traversal direction for unmarked entries.
          // Keep the editor and explicitly recreate the requested destination.
          const targetUrl = location.href;
          history.replaceState({ ...history.state, [indexKey]: current.index }, '', current.href);
          request(() => open(new URL(targetUrl)));
          return;
        }
        const delta = targetIndex - current.index;
        if (!delta) { history.replaceState(history.state, '', current.href); sync(); return; }
        resume = () => request(() => { allowTraversal = true; history.go(delta); });
        history.go(-delta);
        return;
      }
      allowTraversal = false; sync();
    }
    function hash() { if (!resume && !pending()) sync(); }
    function navigate(event: Event) {
      const next = event as NavigationEvent;
      const url = new URL(next.destination.url);
      if (!next.cancelable || !next.destination.sameDocument || resume || allowTraversal || !pending()) return;
      if (keepsEditor(url)) return;
      if (next.hashChange && next.navigationType === 'push') {
        next.preventDefault();
        request(() => open(url));
        return;
      }
      if (next.navigationType !== 'traverse') return;
      next.preventDefault();
      request(() => {
        allowTraversal = true;
        void navigation?.traverseTo(next.destination.key).finished.catch(() => { allowTraversal = false; });
      });
    }
    function click(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href, location.href);
      if (!['http:', 'https:'].includes(url.protocol) || url.href === location.href || !pending()) return;
      event.preventDefault(); event.stopPropagation();
      const replace = link.hasAttribute('data-replace-back');
      if (keepsEditor(url)) open(url); else request(() => open(url, replace));
    }
    const unregisterHistoryGuard = registerManagementHistoryGuard({ pop, pushed: trackCurrentEntry });
    const controller = new AbortController();
    navigation?.addEventListener('navigate', navigate, controller);
    window.addEventListener('hashchange', hash, controller);
    document.addEventListener('click', click, { capture: true, signal: controller.signal });
    return () => { unregisterHistoryGuard(); controller.abort(); };
  }, [onLocation, keep, router]);
}

export function useBeforeUnload(pending: boolean | (() => boolean)) {
  useEffect(() => {
    if (!pending) return;
    function warn(event: BeforeUnloadEvent) {
      if (typeof pending === 'function' && !pending()) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);
}

export function useCreationExit(dirty: boolean, busy: boolean, onExit: () => void) {
  const [destination, setDestination] = useState<(() => void) | null>(null);
  useBeforeUnload(dirty || busy);

  function requestNavigation(proceed: () => void) {
    if (busy) return;
    if (dirty) setDestination(() => proceed);
    else proceed();
  }
  const stay = () => setDestination(null);
  const confirmation = destination && <Modal open title="Descartar alterações?" onClose={stay} busy={busy}
    actions={<>
      <button type="button" className="button secondary" data-modal-autofocus onClick={stay}>Continuar editando</button>
      <button type="button" className="button primary" disabled={busy} onClick={() => { stay(); destination(); }}>Descartar e sair</button>
    </>}>
    <p>Os dados ainda não salvos neste formulário serão perdidos.</p>
  </Modal>;
  return { requestExit: () => requestNavigation(onExit), confirmation, requestNavigation, isPending: () => dirty || busy };
}
