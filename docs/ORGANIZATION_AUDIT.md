# Auditoria da organização do Bifrost RPG

**ORG-01 · 28/12/2026 · base `8e6ba81`** — [Fila de execução no plano mestre](MASTER_PLAN_STATUS.md#consolidação-da-organização). O inventário cobre as 18 páginas do App Router, os 25 diretórios de interface, as fronteiras dos 29 módulos de servidor e os pontos de entrada do Códice. A análise de comportamento é estática, com leitura dirigida dos fluxos críticos. A renderização atual, a experiência com usuários, a autorização em produção e o desempenho permanecem sem medição nesta rodada.

## Decisão de organização

A entrada principal acompanha a intenção. Um jogador consulta o bestiário em Mundo. Um criador edita a criatura no Códice. Durante um encontro, quem tiver permissão pode escolher a criatura ali mesmo. Os três acessos usam os mesmos identificadores e respeitam a visibilidade da campanha. Aplicar o mesmo princípio aos demais atalhos. Os nomes a seguir representam destinos de navegação propostos e podem reutilizar painéis, abas e URLs existentes.

## Evidências e riscos

| Evidência na base | Consequência e encaminhamento |
| --- | --- |
| [Painel](../frontend/src/features/dashboard/dashboard.tsx) usa `enterSystem` para Jogar e Continuar. Grava o ID recente antes da navegação. O dono segue para `manage#localities`. [Cartões](../frontend/src/features/dashboard/systems-section.tsx) já oferecem Gerenciar. | Abrir a gestão pode substituir a aventura recente. Separar intenção e só registrar a sessão após entrada efetiva. Preservar administração sem ficha. ORG-03 e ORG-08. |
| [Saguão](../frontend/src/features/system-lobby/unified-system-home.tsx) monta EntityDirectory e CampaignProfiles após a grade. [Bestiário](../frontend/src/features/entity-library/entity-directory.tsx) e [perfis](../frontend/src/features/system-lobby/campaign-profiles.tsx) abrem em details sem classe no contêiner, com estilos admin-list e admin-panel no conteúdo. | Há mistura de interfaces de jogo e gestão. O relato de aparência sem estilo é compatível com essa composição. Confirmar a cascata no navegador antes de alterar CSS. SAG-01 a SAG-03. |
| O [CSS do saguão](../frontend/src/features/system-lobby/unified-lobby.css) oculta trilha, banner, coluna do mundo e eventos ao ampliar. Os dois detalhes são irmãos da grade fora desses grupos. Há dois conjuntos de botões de ficha, loja e inventário no JSX. | Risco de elementos externos alcançáveis por Tab e atalhos repetidos. Conferir visibilidade real, ordem de foco e rolagem nos dois modos. SAG-04 e SAG-05. |
| Há um cartão fixo “Missões diárias — Em preparação”. A [ficha](../frontend/src/features/characters/character-record.tsx) já abre CharacterMissions com o módulo missions. | O aviso pode contradizer o recurso disponível. Usar o mesmo painel, verificar módulo desligado e preservar resgate diário separado. SAG-02. |
| [Seções](../frontend/src/features/system-management/management-sections.ts) distribuem 9 seções por 3 capítulos. Jogo reúne progressão, XP, login diário, entidades, moedas e missões. Pedidos ficam em Comunidade, convites em Configurações e economia em Loja. | A tarefa de admitir alguém ou organizar moedas atravessa menus. Reagrupar mantendo busca, âncoras e histórico. ORG-05. |
| A [gestão](../frontend/src/features/system-management/system-management-page.tsx) filtra tópicos por isOwner, canEditOwnerSettings e módulos. O saguão distingue isCreator, can_manage de chat e de mesa. O [encontro](../backend/src/modules/system-lobby/encounter.routes.ts) traz capacidade própria. | Reutilizar a decisão específica de cada operação. Não inferir acesso pela categoria, nem equiparar dono, operador e administrador da plataforma. ORG-02. |
| [Guia anterior](unified-system-lobby.md) ainda menciona Localidades e personagem exigido para gerir. CHAT-159 e RPG-160 permitem iniciar a gestão de Chat sem personagem. O [plano de navegação](PRODUCT_NAVIGATION_PLAN.md) propõe quatro grupos e põe loja no sistema. | Atualizar ajuda e exemplos na entrega. Testar Comércio como quinto grupo, preservando atalho na ficha. Confirmar se a separação melhora a localização antes de fixar o menu. ORG-04. |
| [Reconexão](../frontend/src/features/chats/room-reconnect.ts) já observa rede e visibilidade. [Mesa](../frontend/src/features/voice-lobby/voice-table-view.tsx) já oferece dados e estado da conexão. [Sessão](room-session-validation.md) e [guia de voz](voice-system-lobby.md) documentam o fluxo. | Testar retomada sem repetir mutações. Áudio externo limita o diagnóstico de microfone. Tratar integração de mídia como decisão separada. ORG-10 e ORG-21. |

## Mapa das 18 páginas

`S` representa `/systems/[systemId]`. A coluna da direita é o destino proposto. Conferir acesso direto e Voltar em cada linha. Preservar a identidade de sistema e personagem quando aplicável.

| Rotas atuais | Público e destino |
| --- | --- |
| `/`, `/termos`, `/privacidade` | Visitante e conta. Entrada, consentimento e documentos legais continuam acessíveis fora da campanha. |
| `/dashboard`, `/dashboard/systems/new` | Conta. Início, Meus sistemas, Explorar, Criar, Meus personagens e favoritos. Preservar criação por template, cadastro inicial e convites. |
| `/profile`, `/players/[username]`, `/account-settings`, `/security` | Minha conta, perfil público, preferências e segurança. Separar perfil global da biografia de personagem. Respeitar visibilidade. |
| `/friends`, `/messages`, `/trading` | Social global. Amigos, mensagens e trocas. Hoje /messages redireciona ao painel. Validar que o usuário encontra a conversa no retorno. Notificações permanecem acessíveis pelo cabeçalho. Trocas de campanha abrem com contexto explícito. |
| `S/characters`, `S/home/[characterId]` | Participante. Seleção, criação e sessão. Manter deep link de voz com mode e tableId. Validar troca de personagem, convite expirado e retorno de mesa encerrada. |
| `S/rooms`, `S/lobby-settings` | Conferir consumidores antes de consolidar ajustes de salas e gestão de comunicação. Manter navegação compatível e permissões por operação. |
| `S/master`, `/dashboard/systems/[systemId]/manage` | Preservar redirecionamento legado para Chat, acesso administrativo sem ficha e proteção de rascunhos do Códice. O modo Mestre removido continua fora do escopo. |

### Experiência dentro da campanha

| Destino | Conteúdo e limite |
| --- | --- |
| Saguão | Banner e personagem ativo, conversa geral, salas, localidades como entradas de chat, arenas e mesas. Criar mesa e operar encontro apenas no contexto permitido. Atalhos rotulados para ficha, inventário, loja, missões e mapa. |
| Personagem | Ficha, habilidades, inventário, evolução, missões, conquistas, biografia, galeria e histórico individual. Carteira pode abrir por atalho. |
| Mundo | Mapa, navegação, localidades detalhadas, NPCs, bestiário visível e história. Agenda contextual aponta para Eventos. |
| Comércio | Lojas, carteira e trocas do sistema. Preservar escopo de saldo, catálogo e transações. |
| Comunidade | Membros, perfis publicados, guildas, mural, diário, crônicas, linha do tempo, enquetes, sugestões e eventos. História de Mundo referencia os registros publicados. |
| Códice | Acesso conforme permissão. Separar consulta e edição mesmo quando a mesma conta puder executar ambas. |

### Correspondência do Códice

| Destino proposto | Origem e responsabilidade |
| --- | --- |
| Visão geral | overview, apresentação, atividade, estatísticas, pendências e preparação inicial. |
| Mundo | Mapa e hierarquia de localidades hoje em Chat, biblioteca de NPCs e criaturas de Jogo, história vinculada a publicações. |
| Fichas | sheet, campos, atributos, fórmulas, versões, análise de impacto e publicação. |
| Regras | Definições de dados, ações, habilidades e condições da ficha, progressão e experiência de Jogo. Preservar vínculo com a definição publicada. |
| Campanha | Missões e recompensas de Jogo, eventos, preparação de encontros. Resgate de login separado das missões. |
| Economia | Moedas de Jogo, catálogo, equipamentos, lojas, ofertas, estoque, saldos e transações de Loja. |
| Comunicação | Chat, salas, comandos, mesas, vagas e permissões. Preservar #localities e os links de ajustes. |
| Pessoas | Pessoas, papéis, personagens, sanções, pedidos de entrada de Comunidade e convites de Configurações. |
| Comunidade | Mural, regras de convivência, diário, acontecimentos, cronologia, enquetes, guildas e sugestões. |
| Configurações | Acesso, módulos, templates, exportação, auditoria, disponibilidade, transferência e exclusão. Distinguir ações irreversíveis. |

## Inventário técnico

Contagem por diretório em `frontend/src/features`, excluindo caminhos com `.test.`. Colunas de controles contam ocorrências literais de abertura JSX em TSX, inclusive condicionais. Um controle pode ser reutilizado em várias telas. CSS zero pode indicar herança legítima. O número de controles ajuda a escolher amostras e não mede defeitos.

| Área | TSX | CSS | select | details | Modal |
| --- | ---: | ---: | ---: | ---: | ---: |
| account | 5 | 2 | 2 | 1 | 0 |
| character-sheet | 1 | 1 | 1 | 0 | 0 |
| characters | 25 | 4 | 4 | 3 | 2 |
| chats | 8 | 1 | 5 | 4 | 1 |
| daily-login | 3 | 2 | 5 | 0 | 1 |
| dashboard | 7 | 2 | 1 | 0 | 1 |
| entity-library | 3 | 1 | 3 | 1 | 0 |
| experience | 4 | 0 | 5 | 1 | 0 |
| legal | 2 | 1 | 0 | 0 | 0 |
| loading | 2 | 1 | 0 | 0 | 0 |
| messages | 7 | 1 | 2 | 1 | 0 |
| missions | 4 | 0 | 13 | 1 | 1 |
| notifications | 1 | 1 | 1 | 0 | 0 |
| profile | 4 | 2 | 1 | 0 | 1 |
| shell | 10 | 5 | 0 | 4 | 0 |
| social | 3 | 2 | 1 | 1 | 0 |
| store | 16 | 1 | 28 | 3 | 9 |
| system-community | 8 | 2 | 3 | 0 | 14 |
| system-creation | 24 | 2 | 49 | 9 | 4 |
| system-events | 7 | 2 | 7 | 2 | 9 |
| system-lobby | 10 | 3 | 6 | 6 | 3 |
| system-management | 24 | 5 | 18 | 2 | 13 |
| system-membership | 1 | 0 | 1 | 0 | 0 |
| trading | 2 | 1 | 3 | 0 | 0 |
| voice-lobby | 5 | 1 | 2 | 2 | 2 |
| Total | 186 | 43 | 161 | 41 | 61 |

Criação, loja, gestão e missões concentram 108 dos 161 seletores. Começar pelos fluxos frequentes dessas áreas. Para duas ou três opções curtas, testar escolhas visíveis. Para catálogos longos, oferecer busca. Preservar seletores nativos adequados e rótulos acessíveis. Conferir os 14 usos de Modal de Comunidade e os 13 de gestão antes de transformar formulários extensos em páginas. O inventário anterior de 159 usava outro recorte.

### Fronteiras do servidor

Há 48 arquivos terminados em `routes.ts` em [modules](../backend/src/modules/), 36 arquivos TS em [api](../frontend/src/api/) e 39 em [contracts/src/http](../packages/contracts/src/http/). Os totais não pressupõem correspondência individual. Manter a [arquitetura](ARCHITECTURE.md) e validar apenas os contratos afetados a cada entrega.

| Domínio | Módulos atuais do servidor | Verificação prioritária |
| --- | --- | --- |
| Conta e plataforma | account, profile, social, social-groups, notifications, direct-messages, health | Perfil público, eventos privados, destinatários e retorno de links. Health fica fora da navegação. |
| Sistemas e gestão | game-systems, system-administration, system-membership, system-settings, system-modules, system-owner-transfer, system-templates, system-audit | Admissão, módulos, papéis e ações exclusivas do proprietário. |
| Sessão | chats, system-lobby, voice-lobby, lobby-presence, lobby-settings | Presença, leitura, escrita, vagas e operação de encontro verificadas separadamente. |
| Personagem e mundo | character-sheets, entity-library, missions, experience, daily-login | Versão publicada, visibilidade de criatura, progresso e concessão única. |
| Comércio e grupo | store, trading, system-events, system-community | Estoque, saldo, escopo da troca, agenda e audiência de publicações. |

## Validação e limitações

- Há 26 arquivos `*.spec.ts` em [E2E](../tests/e2e/) e 134 `*.test.sql` em [testes SQL](../supabase/tests/). A contagem registra material disponível. Nenhuma suíte ampla foi executada. Para regressão, partir de dashboard, locality-navigation, management-navigation-fallback, gameplay-modules, room-encounter, entity-library, character-creation-rolls, mission-progress e currency-wallet.
- A tentativa local derivada de locality-navigation para 1366 e 390 px não chegou às asserções. O build encontrou acesso negado na junção do Turbopack. O provedor sintético ocupou a porta 41901 nas repetições. O processo identificado foi encerrado. Capturas anteriores à base foram descartadas como evidência atual.
- Em SAG-01, registrar imagens e árvore de acessibilidade em 360, 390, 768, 1024 e 1440 px. Comparar sessão normal, ampliada e voz com dados vazios, nomes longos, conteúdo carregado e falha de rede. Medir rolagem lateral, foco, duplicidade de ações e elementos externos. Usar o [design system](DESIGN_SYSTEM.md).
- Em ORG-02, combinar visitante, convidado, jogador, operador autorizado, dono com e sem personagem e administrador da plataforma. Para duas contas em sistemas diferentes, testar URL direta, troca de personagem, módulo desligado e revogação durante a sessão. Verificar UI e resposta da API, inclusive ausência de dados restritos. Reservar RLS remota para VAL-02.
- Em ORG-04, comparar primeiro clique, conclusão sem ajuda, retornos e aberturas de menus nas [quatro jornadas NAV](PRODUCT_NAVIGATION_PLAN.md#primeiras-jornadas-para-o-protótipo), mais localizar moedas, admitir membro e preparar criatura. Registrar resultados por perfil e largura. Manter a opção com menos erros sem piorar conclusão.
