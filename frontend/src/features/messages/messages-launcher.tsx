'use client';

import { useCallback, useState } from 'react';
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
  const closeMessages = useCallback(() => setOpen(false), []);

  return <>
    <button type="button" className="messages-launcher" aria-label="Abrir mensagens" title={unread ? `Mensagens Bifrost · ${unread} conversas não lidas` : 'Mensagens Bifrost'} aria-haspopup="dialog" aria-expanded={open}
      onClick={() => { setInitialized(true); setOpen(value => !value); }}>
      <span className="messages-launcher-mark"><UiIcon name="bridge" /></span>
      {unread > 0 && <span className="messages-launcher-notice" role="img" aria-label={`${unread} conversas não lidas`} />}
    </button>
    {initialized && <MessagesPopup open={open} onClose={closeMessages} onUnreadChange={setUnread} />}
  </>;
}
