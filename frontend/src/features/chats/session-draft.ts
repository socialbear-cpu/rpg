import { useEffect, useLayoutEffect, useState } from 'react';
import { sessionUserId } from '../../supabase-auth';

function key(context: string) {
  const user = sessionUserId();
  return user && 'bifrost:chat-draft:v1:' + JSON.stringify([user, context]);
}

export function readDraft(context: string) {
  try {
    const id = key(context);
    const value = id && window.sessionStorage.getItem(id);
    return value && value.length <= 2000 ? value : '';
  } catch { return ''; }
}

export function writeDraft(context: string, value: string) {
  try {
    const id = key(context);
    if (!id) return;
    if (value && value.length <= 2000) window.sessionStorage.setItem(id, value);
    else window.sessionStorage.removeItem(id);
  } catch { /* Keep the in-memory text available when storage is blocked. */ }
}

// Only mount for a keyed character/room. Do not reveal saved text before admission.
export function useSessionDraft(context: string, admitted: boolean) {
  const [text, setText] = useState('');
  const [loaded, setLoaded] = useState<string>();
  // Restore before the newly enabled composer can accept its first keystroke.
  useLayoutEffect(() => {
    if (!admitted || loaded === context) return;
    setText(readDraft(context));
    setLoaded(context);
  }, [context, admitted, loaded]);
  useEffect(() => {
    if (admitted && loaded === context) writeDraft(context, text);
  }, [admitted, loaded, context, text]);
  return [admitted && loaded === context ? text : '', setText] as const;
}
