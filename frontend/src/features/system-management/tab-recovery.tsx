'use client';

import { useEffect, useRef, useState } from 'react';
import { downloadJson } from '../../api/client';
import { sessionUserId } from '../../supabase-auth';
import { readEditorDraft, removeEditorDraft, writeEditorDraft } from '../../editor-draft-storage';

type Copy = { base: string; data: string };
function read(key: string): Copy | null {
  try {
    const value = JSON.parse(readEditorDraft(key) ?? 'null');
    if (typeof value?.base === 'string' && typeof value.data === 'string') return value;
  } catch { /* Invalid or unavailable storage is not a server error. */ }
  return null;
}

// Restore only after loading the current server baseline. Never replay a mutation.
export function useTabRecovery(scope: string, base: string, data: string | null, restore: (value: unknown) => boolean,
  guard?: { busy: boolean; check: (action: 'recover' | 'download') => Promise<boolean> }) {
  const [user] = useState(() => sessionUserId());
  const active = sessionUserId();
  // A guarded read can renew an expired token. Never change the owner of this editor.
  const key = user && base && (user === active || (!active && guard))
    ? 'bifrost:editor-draft:v1:' + JSON.stringify([user, scope]) : '';
  const [copy, setCopy] = useState<(Copy & { key: string }) | null>(null);
  const lastWritten = useRef('');
  const [warning, setWarning] = useState('');
  useEffect(() => {
    const saved = key && read(key);
    setCopy(saved ? { ...saved, key } : null);
    setWarning('');
  }, [key]);

  function clear() {
    if (!key || sessionUserId() !== user) return;
    removeEditorDraft(key);
    lastWritten.current = '';
    setCopy(null);
    setWarning('');
  }

  useEffect(() => {
    if (!key || copy?.key === key || sessionUserId() !== user) return;
    if (data === null) {
      if (lastWritten.current === key) clear();
      return;
    }
    const stored = writeEditorDraft(key, JSON.stringify({ base, data }));
    lastWritten.current = key;
    setWarning(stored ? '' : 'A cópia está apenas na memória desta página. Salve antes de sair ou recarregar.');
  }, [key, base, data, copy, user]);

  async function readCopy(action: 'recover' | 'download') {
    if (!copy || copy.key !== key || guard?.busy) return;
    if (action === 'recover' && copy.base !== base) return;
    if (guard && !await guard.check(action)) return;
    if (sessionUserId() !== user) return;
    if (action === 'download') return downloadJson(copy.data, 'rascunho-bifrost.json');
    try {
      if (restore(JSON.parse(copy.data))) {
        setCopy(null);
        setWarning('');
        return;
      }
    } catch { /* Keep the editor on the server version. */ }
    setWarning('A cópia local é inválida. A versão do servidor foi mantida.');
  }

  const pending = copy?.key === key && copy !== null;
  const prompt = <>
    {pending && <div role="status">
      <p>{copy.base !== base ? 'A versão do servidor mudou. A cópia anterior foi preservada sem substituir a versão atual.'
        : 'Há alterações não salvas nesta aba.'}</p>
      {copy.base !== base && <button type="button" className="button" disabled={guard?.busy} onClick={() => void readCopy('download')}>Baixar cópia para conferir</button>}
      {copy.base === base && <button type="button" className="button" disabled={guard?.busy} onClick={() => void readCopy('recover')}>Recuperar alterações</button>}
      <button type="button" className="button secondary" disabled={guard?.busy} onClick={clear}>Descartar cópia local</button>
    </div>}
    {warning && <p role="alert">{warning}</p>}
  </>;
  return { clear, prompt, pending };
}
