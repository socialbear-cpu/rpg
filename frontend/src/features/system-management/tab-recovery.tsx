'use client';

import { useEffect, useRef, useState } from 'react';
import { sessionUserId } from '../../supabase-auth';

type Copy = { base: string; data: string };
function read(key: string): Copy | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (typeof value?.base === 'string' && typeof value.data === 'string') return value;
  } catch { /* Invalid or unavailable storage is not a server error. */ }
  return null;
}

// Restore only after loading the current server baseline. Never replay a mutation.
export function useTabRecovery(scope: string, base: string, data: string | null, restore: (value: unknown) => boolean) {
  const user = sessionUserId();
  const key = user && base ? 'bifrost:editor-draft:v1:' + JSON.stringify([user, scope]) : '';
  const [copy, setCopy] = useState<(Copy & { key: string }) | null>(null);
  const lastWritten = useRef('');
  const [warning, setWarning] = useState('');
  useEffect(() => {
    const saved = key && read(key);
    setCopy(saved ? { ...saved, key } : null);
    setWarning('');
  }, [key]);

  function clear() {
    if (!key) return;
    try { sessionStorage.removeItem(key); } catch { /* Storage unavailable. */ }
    lastWritten.current = '';
    setCopy(null);
    setWarning('');
  }

  useEffect(() => {
    if (!key || copy?.key === key) return;
    if (data === null) {
      if (lastWritten.current === key) clear();
      return;
    }
    try {
      sessionStorage.setItem(key, JSON.stringify({ base, data }));
      lastWritten.current = key;
      setWarning('');
    } catch {
      setWarning('Não foi possível guardar a cópia nesta aba. Salve antes de sair.');
    }
  }, [key, base, data, copy]);

  function recover() {
    if (!copy || copy.key !== key || copy.base !== base) return;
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
      {copy.base !== base && <button type="button" className="button" onClick={() => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([copy.data], { type: 'application/json' }));
        link.download = 'rascunho-bifrost.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }}>Baixar cópia para conferir</button>}
      {copy.base === base && <button type="button" className="button" onClick={recover}>Recuperar alterações</button>}
      <button type="button" className="button secondary" onClick={clear}>Descartar cópia local</button>
    </div>}
    {warning && <p role="alert">{warning}</p>}
  </>;
  return { clear, prompt, pending };
}
