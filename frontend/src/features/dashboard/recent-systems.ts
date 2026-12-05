const limit = 20;
const storageKey = (userId: string) => `bifrost:recent-systems:v1:${userId}`;
const validId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 128 && value.trim() === value;

function normalizeIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter(validId))].slice(0, limit) : [];
}

export function readRecentSystemIds(userId?: string): string[] {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw || raw.length > 8192) return [];
    const saved: unknown = JSON.parse(raw);
    if (!saved || typeof saved !== 'object' || Array.isArray(saved) || !('version' in saved) || saved.version !== 1 || !('ids' in saved)) return [];
    return normalizeIds(saved.ids);
  } catch { return []; }
}

export function recordRecentSystem(userId: string | undefined, systemId: string, fallback: readonly string[] = []): string[] {
  if (!userId) return [];
  if (!validId(systemId)) return normalizeIds(fallback);
  const ids = normalizeIds([systemId, ...readRecentSystemIds(userId), ...fallback]);
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(storageKey(userId), JSON.stringify({ version: 1, ids }));
  } catch {
    // Failed writes leave storage stale; keep this session's opening order first.
    return normalizeIds([systemId, ...fallback, ...ids]);
  }
  return ids;
}

export function orderSystemsByRecency<T extends { id: string; is_active?: boolean }>(systems: readonly T[], ids: readonly string[]): T[] {
  if (ids.length === 0) return [...systems];
  const ranks = new Map(normalizeIds([...ids]).map((id, index) => [id, index]));
  const active = systems.filter(system => system.is_active !== false);
  active.sort((a, b) => (ranks.get(a.id) ?? limit) - (ranks.get(b.id) ?? limit));
  return [...active, ...systems.filter(system => system.is_active === false)];
}

export function findRecentActiveSystem<T extends { id: string; is_active?: boolean }>(systems: readonly T[], ids: readonly string[]): T | undefined {
  const available = new Map(systems.filter(system => system.is_active !== false).map(system => [system.id, system]));
  for (const id of normalizeIds([...ids])) {
    const system = available.get(id);
    if (system) return system;
  }
  return undefined;
}
