'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { usePathname } from 'next/navigation';
import { UiIcon } from '../shell/ui-icon';
import { MessagesPopup } from './messages-popup';
import './messages.css';

export function MessagesLauncher() {
  const pathname = usePathname();

  if (!pathname || pathname === '/') return null;

  return <FloatingMessages />;
}

function FloatingMessages() {
  const [open, setOpen] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [unread, setUnread] = useState(0);
  const descriptionId = useId();
  const count = unread === 1 ? '1 conversa não lida' : unread + ' conversas não lidas';
  const [target, setTarget] = useState<{ id: string }>();
  useEffect(() => {
    function show(event: Event) {
      const id = (event as CustomEvent).detail;
      if (typeof id !== 'string' || !id) return;
      setTarget({ id }); setInitialized(true); setOpen(true);
    }
    window.addEventListener('bifrost:open-direct', show);
    return () => window.removeEventListener('bifrost:open-direct', show);
  }, []);
  const closeMessages = useCallback(() => setOpen(false), []);

  return <>
    <button type="button" className="messages-launcher" aria-label="Abrir mensagens" aria-describedby={unread ? descriptionId : undefined} title={unread ? `Mensagens Bifrost · ${count}` : 'Mensagens Bifrost'} aria-haspopup="dialog" aria-expanded={open}
      onClick={() => { setInitialized(true); setOpen(value => !value); }}>
      <span className="messages-launcher-mark"><UiIcon name="bridge" /></span>
      {unread > 0 && <span className="messages-launcher-notice" aria-hidden="true" />}
    </button>
    {unread > 0 && <span id={descriptionId} className="messages-sr-only">{count}</span>}
    {initialized && <MessagesPopup target={target} open={open} onClose={closeMessages} onUnreadChange={setUnread} />}
  </>;
}
