// Synthetic data only. No hosted identities or production campaign content.
export const dashboardCoverPath = 'd2000000-0000-4000-8000-000000000001/d2000000-0000-4000-8000-000000000010.png';

export const dashboardSystems = [
  { id: 'd2000000-0000-4000-8000-000000000001', slug: 'orbita', name: 'Órbita de Aço', description: 'Uma aventura sintética com descrição extensa para verificar o limite visual de duas linhas sem deslocar os botões dos demais cards.', play_mode: ['text', 'voice'], cover_image_path: dashboardCoverPath },
  { id: 'd2000000-0000-4000-8000-000000000002', slug: 'lunar', name: 'Lunar — A jornada dos navegantes através das constelações esquecidas', description: 'Campanha de texto.', play_mode: ['text'], is_public: false },
  { id: 'd2000000-0000-4000-8000-000000000003', slug: 'vozes', name: 'Vozes do Norte', description: null, play_mode: ['voice'], is_public: false },
  { id: 'd2000000-0000-4000-8000-000000000004', slug: 'horizonte', name: 'Horizonte sem vínculo', description: null, play_mode: ['voice'] },
  { id: 'd2000000-0000-4000-8000-000000000005', slug: 'pausa', name: 'Aventura em pausa', description: null, play_mode: ['voice'], is_active: false },
].map(system => ({ is_active: true, is_public: true, tags: system.slug === 'orbita' ? ['futurista', 'aventura'] : system.slug === 'horizonte' ? ['terror'] : ['fantasia'], cover_image_path: null, cover_focus_x: 50, cover_focus_y: 50, ...system }));

export const dashboardThemes = [
  { slug: 'futurista', label: 'Futurista' }, { slug: 'aventura', label: 'Aventura' },
  { slug: 'terror', label: 'Terror' }, { slug: 'fantasia', label: 'Fantasia' },
];

export const dashboardMemberships = {
  is_platform_admin: false,
  memberships: dashboardSystems.filter(system => system.slug !== 'horizonte').map(system => ({ game_system_id: system.id, game_system_name: system.name, role: system.slug === 'lunar' ? 'user' : system.slug === 'vozes' ? 'mod' : 'owner' })),
};
