'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { ManagementState } from './management-state';

// Keep filters and pagination mounted while the editor occupies the list's space.
export function EditorList({ editing, children }: { editing: boolean; children: ReactNode }) {
  const trigger = useRef<HTMLElement | null>(null);
  const wasEditing = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (wasEditing.current && !editing) {
      const target = trigger.current;
      if (target?.isConnected && !target.matches(':disabled')) target.focus();
      else list.current?.querySelector<HTMLElement>('h3[tabindex], input[type=search], button:not(:disabled)')?.focus();
    }
    wasEditing.current = editing;
  }, [editing]);

  return <div ref={list} style={{ display: editing ? 'none' : 'contents' }}
    onClickCapture={event => {
      if (event.target instanceof Element) trigger.current = event.target.closest('button');
    }}>{children}</div>;
}

export function EditorLoadingPanel({ title, error, retry, onClose }: {
  title: string; error?: string | null; retry: () => void; onClose: () => void;
}) {
  return <ManagementEditorPanel title={title} error={error ?? ''} busy={false} onClose={onClose}>
    {error
      ? <button type="button" className="button secondary" onClick={retry}>Tentar novamente</button>
      : <ManagementState loading />}
  </ManagementEditorPanel>;
}

export function ManagementEditorPanel({ title, busy, onClose, error, children }: {
  title: string; busy: boolean; onClose: () => void; error: string; children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => { if (error) feedback.current?.focus(); }, [error]);

  return <section className="admin-form admin-editor" aria-label={title} aria-busy={busy}
    onKeyDown={event => {
      if (event.key !== 'Escape' || event.defaultPrevented || busy ||
          !event.currentTarget.contains(event.target as Node) ||
          (event.target as Element).closest('dialog, [role="dialog"], select')) return;
      // Escape must not also dismiss the draft confirmation opened by onClose.
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }}>
    <header className="admin-toolbar">
      <h3 ref={heading} tabIndex={-1}>{title}</h3>
      <button type="button" className="button secondary" disabled={busy} onClick={onClose}>Fechar</button>
    </header>
    {/* A retry from the drafts dialog temporarily clears the error. Keep its focus target mounted. */}
    <div className="management-feedback" hidden={!error}>
      <p ref={feedback} tabIndex={-1} role="alert">{error}</p>
    </div>
    {children}
  </section>;
}
