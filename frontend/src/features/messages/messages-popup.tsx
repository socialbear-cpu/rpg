'use client';

import { useEffect, useId, useRef } from 'react';
import { useBifrostScreenLoading } from '../loading/bifrost-loading';
import { MessagesPanel } from './messages-panel';

export function MessagesPopup({ target, open, onClose, onUnreadChange }: { target?: { id: string }; open: boolean; onClose: () => void; onUnreadChange?: (count: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const screenLoading = useBifrostScreenLoading();
  useEffect(() => {
    const element = dialog.current;
    if (!open || !element || screenLoading) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element.show();
    element.querySelector<HTMLElement>('[data-messages-heading]')?.focus();
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Element && !element?.contains(event.target) && !event.target.closest('.messages-launcher')) onClose();
    }
    document.addEventListener('pointerdown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      const restoreFocus = element.contains(document.activeElement) || document.activeElement === document.body;
      element.close();
      if (restoreFocus && trigger?.isConnected) trigger.focus();
    };
  }, [open, onClose, screenLoading]);

  return <dialog ref={dialog} className="bifrost-modal messages-popup" aria-labelledby={titleId}
    onKeyDown={event => { if (event.key === 'Escape' && event.target instanceof Element && event.target.closest('dialog') === event.currentTarget) { event.preventDefault(); onClose(); } }}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <MessagesPanel target={target} headingId={titleId} onClose={onClose} onUnreadChange={onUnreadChange} active={open && !screenLoading} />
  </dialog>;
}
