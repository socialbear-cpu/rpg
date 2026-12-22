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

export const managementChapters: { title: string; rune: string; sections: ManagementCategory[] }[] = [
  { title: 'Campanha', rune: 'ᚱ', sections: ['overview', 'localities', 'events', 'community'] },
  { title: 'Regras de jogo', rune: 'ᛏ', sections: ['sheet', 'game', 'store'] },
  { title: 'Gestão', rune: 'ᛟ', sections: ['people', 'settings'] },
];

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
    ['presentation', 'Apresentação', 'nome descrição capa etiquetas modo de jogo'],
    ['activity', 'Atividade do sistema', 'membros personagens próximos eventos pendências'],
  ],
  settings: settingsTopics,
} as const;

export type ManagementTopic = readonly [id: string, label: string, keywords: string, group?: string];
export const managementTopics: Partial<Record<ManagementCategory, readonly ManagementTopic[]>> = {
  ...anchoredTopics,
  game: gameTopics,
  store: storeTopics,
  community: communityTopics,
};

export function managementAnchor(section: ManagementCategory, topic: string) {
  return `management-${section}-${topic}`;
}
