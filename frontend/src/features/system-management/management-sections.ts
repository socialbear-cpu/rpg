export type ManagementCategory = 'overview' | 'people' | 'game' | 'store' | 'sheet' | 'events' | 'community' | 'settings' | 'localities';

export const managementSections: { id: ManagementCategory; label: string; icon: string }[] = [
  { id: 'overview', label: 'Visão geral', icon: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z' },
  { id: 'localities', label: 'Localidades', icon: 'M12 22s8-8 8-14a8 8 0 0 0-16 0c0 6 8 14 8 14 M12 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6' },
  { id: 'people', label: 'Pessoas', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 4a4 4 0 0 1 0 7 M22 21v-2a4 4 0 0 0-3-3.87' },
  { id: 'game', label: 'Jogo', icon: 'M12 3 3 8v9l9 5 9-5V8z M3 8l9 5 9-5 M12 13v9 M7.5 5.5l9 5' },
  { id: 'store', label: 'Loja', icon: 'M3 3h2l3 13h11l3-9H6 M10 21h.01 M18 21h.01' },
  { id: 'sheet', label: 'Ficha', icon: 'M14 2H6v20h12V6z M14 2v5h5 M9 12h6 M9 16h6' },
  { id: 'events', label: 'Eventos', icon: 'M3 5h18v16H3z M16 3v4 M8 3v4 M3 11h18 M8 15h2 M14 15h2' },
  { id: 'community', label: 'Comunidade', icon: 'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H3l2-5a8.5 8.5 0 1 1 16-3.5 M8 11h8 M8 15h5' },
  { id: 'settings', label: 'Configurações', icon: 'M4 7h16 M4 17h16 M8 4v6 M16 14v6' },
];
