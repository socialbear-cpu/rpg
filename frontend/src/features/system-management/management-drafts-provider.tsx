'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal } from '../shell/modal';
import { flushSync } from 'react-dom';
import { BifrostLoading } from '../loading/bifrost-loading';

type Draft = { dirty: boolean; saving: boolean; save: () => Promise<boolean>; discard: () => void | Promise<void>; prepareDiscard?: () => (() => void); priority?: number };
type DraftRegistry = {
  register: (id: string, read: () => Draft) => () => void;
  changed: () => void;
  hasPending: boolean;
  isPending: () => boolean;
  requestNavigation: (proceed: () => void, scope?: string[]) => void;
};
const DraftsContext = createContext<DraftRegistry | null>(null);

export function useManagementDrafts() { return useContext(DraftsContext); }

/** Optional outside management: existing consumers retain their own save controls. */
export function useManagementDraft(id: string, draft: Draft) {
  const registry = useContext(DraftsContext);
  const current = useRef(draft);
  useLayoutEffect(() => { current.current = draft; registry?.changed(); });
  const register = registry?.register;
  useLayoutEffect(() => register?.(id, () => current.current), [register, id]);
}

export function ManagementDraftsProvider({ children }: { children: ReactNode }) {
  const drafts = useRef(new Map<string, () => Draft>());
  const [hasPending, setHasPending] = useState(false);
  const [destination, setDestination] = useState<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const working = useRef(false);
  const destinationRef = useRef<(() => void) | null>(null);
  const scopeRef = useRef<string[] | undefined>(undefined);
  const isPending = useCallback(() => [...drafts.current.values()].some(read => { const draft = read(); return draft.dirty || draft.saving; }), []);
  const changed = useCallback(() => setHasPending(isPending()), [isPending]);
  const register = useCallback((id: string, read: () => Draft) => {
    drafts.current.set(id, read); changed();
    return () => { if (drafts.current.get(id) === read) { drafts.current.delete(id); changed(); } };
  }, [changed]);
  const requestNavigation = useCallback((proceed: () => void, scope?: string[]) => {
    if (destinationRef.current || working.current) return;
    const pending = [...drafts.current.entries()].some(([id,read]) => (!scope || scope.includes(id)) && (read().dirty || read().saving));
    if (!pending) { proceed(); return; }
    scopeRef.current = scope;
    destinationRef.current = proceed; setDestination(() => proceed); setError('');
  }, [isPending]);
  function stay() { if (!working.current) { destinationRef.current = null; setDestination(null); setError(''); } }
  async function resolve(save: boolean) {
    if (working.current) return;
    working.current = true; setBusy(true); setError('');
    const releases: Array<() => void> = [];
    try {
      const inScope = (id: string) => !scopeRef.current || scopeRef.current.includes(id);
      const resolved = new Set<string>();
      if (!save) for (const [id,read] of drafts.current) { const draft=read(); if(inScope(id)&&(draft.dirty||draft.saving)) { const release=draft.prepareDiscard?.(); if(release)releases.push(release); } }
      for (;;) {
        const entry = [...drafts.current.entries()].filter(([id])=>inScope(id)&&!resolved.has(id)).sort((a,b)=>(a[1]().priority??0)-(b[1]().priority??0)).find(([,read]) => { const draft=read(); return draft.dirty || draft.saving; });
        if (!entry) break;
        const [id, read] = entry;
        const draft = read();
        let operation!: Promise<boolean | void>;
        flushSync(() => { operation = save ? draft.save() : Promise.resolve(draft.discard()); });
        if (save && !await operation) throw new Error('Confira os campos e tente salvar novamente. As alterações foram mantidas.');
        if (!save) await operation;
        // An inner editor can apply a draft to its parent form. Commit before
        // checking the registry again so that parent is saved in this transition.
        flushSync(changed);
        resolved.add(id);
      }
      const proceed = destinationRef.current;
      destinationRef.current = null; setDestination(null); proceed?.();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível concluir. As alterações foram mantidas.'); }
    finally { for(const release of releases)release(); working.current = false; setBusy(false); changed(); }
  }
  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => { if (isPending()) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', unload);
    return () => window.removeEventListener('beforeunload', unload);
  }, [isPending]);
  const value = useMemo(() => ({ register, changed, hasPending, isPending, requestNavigation }), [register, changed, hasPending, isPending, requestNavigation]);
  return <DraftsContext.Provider value={value}>{children}
    <Modal open={Boolean(destination)} onClose={stay} busy={busy} title="Alterações não salvas" actions={<>
      <button type="button" className="button secondary" data-modal-autofocus disabled={busy} onClick={stay}>Permanecer na página</button>
      <button type="button" className="button secondary" disabled={busy} onClick={() => void resolve(false)}>Descartar alterações</button>
      <button type="button" className="button primary" disabled={busy} onClick={() => void resolve(true)}>{busy ? <BifrostLoading variant="inline" label="Salvando…" /> : 'Salvar e continuar'}</button>
    </>}>
      <p>Há alterações pendentes nesta seção. Alterações já confirmadas pelo salvamento automático permanecem salvas.</p>
      {error && <p role="alert">{error}</p>}
    </Modal>
  </DraftsContext.Provider>;
}
