import type { GameSystem, SystemRole } from '../../api';

export interface SystemFilters {
  query: string;
  role: SystemRole | 'all';
  mode: 'text' | 'voice' | 'all';
}

const normalizeName = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();

export function filterDashboardSystems(systems: readonly GameSystem[], filters: SystemFilters, roles?: ReadonlyMap<string, SystemRole>): GameSystem[] {
  const query = normalizeName(filters.query);
  return systems.filter(system =>
    (!query || normalizeName(system.name).includes(query)) &&
    (filters.role === 'all' || roles?.get(system.id) === filters.role) &&
    (filters.mode === 'all' || system.play_mode?.includes(filters.mode)),
  );
}
