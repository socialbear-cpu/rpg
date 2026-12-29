'use client';

import { useEffect, useState } from 'react';
import { Modal } from './modal';

export function useCreationExit(dirty: boolean, busy: boolean, onExit: () => void) {
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!dirty && !busy) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, busy]);

  function requestExit() {
    if (busy) return;
    if (dirty) setConfirming(true);
    else onExit();
  }
  const stay = () => setConfirming(false);
  const confirmation = confirming && <Modal open title="Descartar alterações?" onClose={stay} busy={busy}
    actions={<>
      <button type="button" className="button secondary" data-modal-autofocus onClick={stay}>Continuar editando</button>
      <button type="button" className="button primary" disabled={busy} onClick={onExit}>Descartar e sair</button>
    </>}>
    <p>Os dados ainda não salvos neste formulário serão perdidos.</p>
  </Modal>;
  return { requestExit, confirmation };
}
