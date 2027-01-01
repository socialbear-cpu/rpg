// Survives a cached page return, never a full reload or a session change.
const inMemory = new Map<string, string>();

export function readEditorDraft(key: string) {
  if (inMemory.has(key)) return inMemory.get(key)!;
  try { return sessionStorage.getItem(key); } catch { return null; }
}

export function writeEditorDraft(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
    inMemory.delete(key);
    return true;
  } catch {
    inMemory.set(key, value);
    // A quota error can leave an older revision under the same key.
    try { sessionStorage.removeItem(key); } catch { /* Storage blocked. */ }
    return false;
  }
}

export function removeEditorDraft(key: string) {
  inMemory.delete(key);
  try { sessionStorage.removeItem(key); } catch { /* Storage blocked. */ }
}

export function clearInMemoryEditorDrafts() {
  inMemory.clear();
}
