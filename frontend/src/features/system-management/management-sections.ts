export type ManagementCategory = 'overview' | 'people' | 'game' | 'store' | 'sheet' | 'events' | 'community' | 'settings' | 'localities';

export const managementSections: { id: ManagementCategory; label: string }[] = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'localities', label: 'Localidades' },
  { id: 'people', label: 'Pessoas' },
  { id: 'game', label: 'Jogo' },
  { id: 'store', label: 'Loja' },
  { id: 'sheet', label: 'Ficha' },
  { id: 'events', label: 'Eventos' },
  { id: 'community', label: 'Comunidade' },
  { id: 'settings', label: 'Configurações' },
];
