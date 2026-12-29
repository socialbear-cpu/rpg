export type ManagementCategory = 'overview' | 'people' | 'game' | 'store' | 'sheet' | 'events' | 'community' | 'settings' | 'localities';

export const managementSections: { id: ManagementCategory; label: string }[] = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'localities', label: 'Chat' },
  { id: 'people', label: 'Pessoas' },
  { id: 'game', label: 'Jogo' },
  { id: 'store', label: 'Loja' },
  { id: 'sheet', label: 'Ficha' },
  { id: 'events', label: 'Eventos' },
  { id: 'community', label: 'Comunidade' },
  { id: 'settings', label: 'Configurações' },
];

export const managementChapters = [
  { title: 'Preparação', rune: 'ᛏ', sections: ['overview', 'world', 'sheet', 'game', 'store'] },
  { title: 'Sessão', rune: 'ᚱ', sections: ['events', 'localities'] },
  { title: 'Gestão', rune: 'ᛟ', sections: ['people', 'community', 'settings'] },
] as const;

export const gameTopics = [
  ['progression', 'Progressão', 'nível curva simular marcos'],
  ['experience', 'Experiência', 'XP fontes créditos concessão'],
  ['rewards', 'Recompensas diárias', 'calendário dias login'],
  ['entities', 'NPCs e criaturas', 'biblioteca modelos encontros'],
  ['currencies', 'Moedas', 'taxa conversão'],
  ['missions', 'Missões', 'etapas objetivos recompensas participantes'],
] as const;
export type GameTopic = (typeof gameTopics)[number][0];

export const storeTopics = [
  ['catalog', 'Catálogo', 'itens categorias raridades equipamentos'],
  ['offers', 'Ofertas', 'preço estoque'],
  ['economy', 'Economia', 'saldo extrato transações'],
  ['storefronts', 'Lojas da campanha', 'estoque próprio serviços promoções'],
] as const;
export type StoreTopic = (typeof storeTopics)[number][0];

export const communityTopics = [
  ['mural', 'Mural', 'publicar avisos'],
  ['rules', 'Regras', 'publicações'],
  ['journal', 'Diário', 'registros'],
  ['chronicle', 'Acontecimentos', 'crônicas histórias capítulos'],
  ['timeline', 'Linha cronológica', 'linha do tempo cronologia'],
  ['polls', 'Enquetes', 'votação'],
  ['suggestions', 'Sugestões', 'participação'],
  ['requests', 'Pedidos de entrada', 'admissão aprovar recusar'],
] as const;
export type CommunityTopic = (typeof communityTopics)[number][0];

export const settingsTopics = [
  ['access', 'Acesso ao sistema', 'visibilidade público privado senha aprovação', 'Entrada'],
  ['invites', 'Convites', 'convidar validade revogar', 'Entrada'],
  ['modules', 'Módulos', 'dependências recursos', 'Estrutura'],
  ['templates', 'Templates e exportação', 'publicar exportar JSON template de origem', 'Estrutura'],
  ['audit', 'Auditoria', 'alterações registro histórico', 'Controle'],
  ['transfer', 'Transferir propriedade', 'titular proprietário', 'Controle'],
  ['availability', 'Disponibilidade', 'desativar reativar sistema', 'Controle'],
  ['deletion', 'Exclusão permanente', 'excluir apagar dados', 'Controle'],
] as const;

export const anchoredTopics = {
  overview: [
    ['presentation', 'Apresentação', 'nome descrição capa etiquetas'],
    ['activity', 'Atividade do sistema', 'membros personagens próximos eventos pendências'],
  ],
  settings: settingsTopics,
} as const;

export type ManagementTopic = readonly [id: string, label: string, keywords: string, group?: string];
export const managementTopics: Partial<Record<ManagementCategory, readonly ManagementTopic[]>> = {
  ...anchoredTopics,
  localities: [['chat', 'Chat', 'salas comandos vagas'], ['map', 'Mapa e rotas', 'localidades conexões caminhos']],
  game: gameTopics,
  store: storeTopics,
  community: communityTopics,
};

export function managementAnchor(section: ManagementCategory, topic: string) {
  return `management-${section}-${topic}`;
}

type Destination = { section: ManagementCategory; topic?: string };
type Area = ManagementCategory | 'world';
type Entry = Destination & { label: string; words: string; group?: string };
const areas: Partial<Record<Area, string>> = {
  world: 'Mundo', game: 'Regras', store: 'Economia', events: 'Campanha', localities: 'Comunicação', sheet: 'Fichas',
};

// Keep the existing URL and permission-filtered topic as the source of each destination.
export function codexArea({ section, topic }: Destination): Area {
  if (section === 'localities' && topic === 'map') return 'world';
  if (section === 'game') {
    if (topic === 'entities') return 'world';
    if (topic === 'currencies') return 'store';
    if (topic === 'missions' || topic === 'rewards') return 'events';
  }
  if ((section === 'settings' && topic === 'invites') || (section === 'community' && topic === 'requests')) return 'people';
  return section;
}

export function codexSections(topics: typeof managementTopics, roomsOnly: boolean) {
  const links = new Map<Area, Entry[]>();
  const sections = managementSections.filter(({ id }) => !roomsOnly || id === 'localities');
  for (const { id: section, label } of sections) {
    if (section === 'people' || section === 'events') {
      links.set(section, [{ section, label: section === 'people' ? 'Membros e permissões' : label, words: label }]);
    }
  }
  for (const { id: section, label } of sections) {
    for (const [topic, title, keywords, group] of topics[section] ?? []) {
      const area = codexArea({ section, topic });
      const list = links.get(area) ?? [];
      const name = section === 'store' && topic === 'economy' ? 'Saldos e transações' : title;
      list.push({ section, topic, label: name, words: [label, title, keywords].join(' '),
        group: area === section ? group : undefined });
      links.set(area, list);
    }
  }
  const items = sections.map(({ id: section, label }) => ({
    id: section as Area, section, topic: undefined as string | undefined, label: roomsOnly ? label : areas[section] ?? label,
    alias: label, links: links.get(section) ?? [],
  }));
  const world = links.get('world');
  if (world?.length && !roomsOnly) {
    const first = world.find(item => item.topic === 'entities') ?? world[0]!;
    items.push({ id: 'world', section: first.section, topic: first.topic, label: 'Mundo', alias: '', links: world });
  }
  return items;
}
