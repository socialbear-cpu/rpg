'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useManagementDraft, useManagementDrafts } from '../system-management/management-drafts-provider';

export type AutosaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'invalid' | 'error';

export function useAutosaveField<T>(initialValue: T, save: (value: T) => Promise<unknown>, isValid: (value: T) => boolean) {
  const id = useId();
  const managed = Boolean(useManagementDrafts());
  const [value, setValue] = useState(initialValue);
  const [status, setStatus] = useState<AutosaveStatus>('idle');
  const current = useRef(initialValue), saved = useRef(initialValue);
  const revision = useRef(0), savedRevision = useRef(0);
  const pending = useRef<Promise<boolean> | null>(null);
  const discarding = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef(save), validRef = useRef(isValid);
  saveRef.current = save; validRef.current = isValid;
  function cancelTimer() { if (timer.current !== null) { clearTimeout(timer.current); timer.current = null; } }
  async function flush(): Promise<boolean> {
    cancelTimer();
    while (!discarding.current && revision.current > savedRevision.current) {
      if (pending.current) {
        const running = pending.current;
        const success = await running;
        if (pending.current === running) pending.current = null;
        if (!success) return false;
        continue;
      }
      if (!validRef.current(current.current)) { setStatus('invalid'); return false; }
      const submittedRevision = revision.current, submitted = current.current;
      setStatus('saving');
      const operation = (async () => {
        try {
          await saveRef.current(submitted);
          saved.current = submitted; savedRevision.current = submittedRevision;
          if (revision.current === submittedRevision) setStatus('saved');
          return true;
        } catch { setStatus('error'); return false; }
      })();
      pending.current = operation;
      const success = await operation;
      if (pending.current === operation) pending.current = null;
      if (!success) return false;
    }
    return true;
  }
  async function discard() {
    discarding.current = true;
    cancelTimer();
    if (pending.current) await pending.current;
    revision.current++; savedRevision.current = revision.current;
    current.current = saved.current; setValue(saved.current); setStatus('idle');
    discarding.current = false;
  }
  useManagementDraft('autosave-'+id, { get dirty() { return revision.current > savedRevision.current; }, get saving() { return Boolean(pending.current); }, save: flush, discard,
    prepareDiscard: () => { discarding.current = true; cancelTimer(); return () => { discarding.current = false; }; },
  });
  useEffect(() => () => { cancelTimer(); if (!managed && revision.current > savedRevision.current) void flush(); }, [managed]);
  function onChange(next: T) {
    revision.current++; current.current = next; setValue(next); cancelTimer();
    if (!isValid(next)) { setStatus('invalid'); return; }
    setStatus('pending'); timer.current = setTimeout(() => { timer.current = null; void flush(); }, 500);
  }
  return { value, onChange, status };
}
