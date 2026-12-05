import type { GameSystem } from '../../api';

export interface SystemFilters {
  query: string;
  themes: readonly string[];
  visibility: 'all' | 'public' | 'private';
  mode: 'text' | 'voice' | 'all';
}

const normalizeName = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();

export function filterDashboardSystems(systems: readonly GameSystem[], filters: SystemFilters): GameSystem[] {
  const query = normalizeName(filters.query);
  return systems.filter(system =>
    (!query || normalizeName(system.name).includes(query)) &&
    (filters.themes.length === 0 || system.tags?.some(tag => filters.themes.includes(tag.slug))) &&
    (filters.visibility === 'all' || system.is_public === (filters.visibility === 'public')) &&
    (filters.mode === 'all' || system.play_mode?.includes(filters.mode)),
  );
}
