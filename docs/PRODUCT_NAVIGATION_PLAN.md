# Navegação e descoberta no Bifrost RPG

O objetivo é permitir que uma pessoa encontre as ferramentas do Bifrost a partir do que quer fazer, com clareza sobre o sistema, o personagem e a mesa ativos. A proposta parte das rotas e dos componentes locais. Os nomes e a organização abaixo são hipóteses para prototipar e validar com jogadores e mestres.

**Primeiro piloto recomendado — saguão e ficha.** Mostrar Ficha, Inventário e Loja com rótulos, eliminar a segunda fileira de ações na visão normal e trocar o aviso de missões em preparação por acesso ao painel existente. O piloto testa os três objetivos em uma única jornada. Preservar o chat ampliado e a versão de voz, em que a barra do saguão unificado fica ausente.

**Estado da proposta.** Diagnóstico por leitura do código local. As prioridades indicam a ordem sugerida de trabalho. A aparência em execução, a frequência de uso e a compreensão dos rótulos ainda precisam de validação. Esta revisão mantém os módulos, as regras de acesso e a identidade visual existentes.

## Estrutura proposta

| Contexto | Destinos e ações | Base existente |
| --- | --- | --- |
| Plataforma | Encontrar um sistema, aceitar um convite, retomar uma aventura, criar um sistema, acessar amigos e mensagens. | Dashboard, biblioteca de templates, navegação global e comunidade. |
| Sistema | Entrar no saguão, abrir o mapa, encontrar mesas e localidades, ver a agenda, acessar loja e comunidade. | Saguão unificado, diretório de salas, mapa de localidades, eventos e comunidade. |
| Personagem | Abrir a ficha, usar habilidades, acompanhar evolução, consultar inventário, carteira e missões. | Ficha e seus modos, inventário, progressão e módulos de economia e missões. |
| Sessão | Voltar à mesa, rolar dados, consultar a ficha, ver o encontro ativo e acompanhar a conversa. | Mesa de voz, salas de texto, rolagens, chat e encontros. |
| Gestão | Configurar e publicar ficha, convidar pessoas, organizar localidades e mesas, preparar encontros com NPCs, configurar progressão e módulos. | Códice, convites, editor de ficha, biblioteca de entidades e gestão de localidades. |

No Dashboard, dar destaque a **Continuar**, **Explorar sistemas**, **Criar sistema** e **Gerenciar** conforme o contexto. Dentro do sistema, testar quatro grupos no conteúdo existente. **Saguão** reúne as mesas e a conversa, **Personagem** reúne a ficha e seus recursos, **Mundo** reúne mapa, localidades e agenda, e **Comunidade** reúne as publicações e interações do grupo. Reservar **Jogar** no cabeçalho para o retorno ao Dashboard, evitando que a mesma palavra indique também o saguão. **Gerenciar** abre o Códice para quem tem acesso. O celular mantém os mesmos nomes e destinos.

Cada módulo precisa de um ponto de entrada principal e pode ter atalhos onde a ação ocorre. Por exemplo, **Missões** fica em **Personagem**, com acesso contextual no saguão quando habilitado. **Encontro** aparece na mesa. **Iniciar encontro** e **Adicionar criatura** aparecem para quem pode operar o encontro. Links diretos e permissões existentes orientam a integração das entradas.

## Inventário inicial e decisões propostas

### 1. Saguão, ficha e entrada do jogador · NAV-02

| Evidência atual | Mudança proposta | Como conferir |
| --- | --- | --- |
| O [saguão unificado](../frontend/src/features/system-lobby/unified-system-home.tsx) repete Ficha, Inventário e Loja na barra do personagem e no chat. O [modo ampliado](../frontend/src/features/system-lobby/unified-lobby.css) oculta a primeira barra. | Manter um grupo com ícones e texto junto ao personagem. Exibir o grupo no chat só quando ampliado. Aplicar as mesmas condições de acesso nos dois lugares. | Em cada modo, cada ação habilitada aparece uma vez. Abrir e fechar a ferramenta mantém personagem, sala e rascunho. Ao reduzir o chat, o foco volta a um controle visível. |
| O saguão do sistema anuncia “Missões diárias — Em preparação”. A [ficha](../frontend/src/features/characters/character-record.tsx) abre [Missões](../frontend/src/features/missions/character-missions.tsx), inclusive as diárias. | Substituir o cartão por **Missões**, levando ao painel da ficha. Respeitar o módulo `missions`. Manter Carteira e Evolução junto à ficha. Distinguir missões de recompensas de login. | Com o módulo ligado, abrir a mesma lista pela ficha e pelo saguão, inclusive quando vazia. Desligado, sumir com os dois acessos e com o aviso. |
| O [Dashboard](../frontend/src/features/dashboard/dashboard.tsx) já oferece retomada e templates. O [carrossel](../frontend/src/features/dashboard/runic-carousel.tsx) diz “Forjar um sistema” e a [lista](../frontend/src/features/dashboard/systems-section.tsx) usa variantes de “Criar sistema” e uma engrenagem para gestão. | Preservar **Continuar aventura** quando houver sistema recente. Usar **Criar sistema** como ação estável, com as opções de começar do zero ou por template. Tornar **Gerenciar** legível no cartão autorizado. | Com e sem recentes, criar e explorar sem depender de trocar o slide. Manter a ação de criação no estado vazio. Conferir o papel antes de mostrar a gestão. |
| A [entrada de personagem](../frontend/src/features/characters/character-entry.tsx) usa “Voltar aos sistemas” e “Voltar ao dashboard” para o mesmo destino. O acesso varia por convite, senha ou aprovação. | Uniformizar em **Voltar aos sistemas**. Deixar explícito quando aceitar convite, pedir acesso, selecionar ou criar personagem. | Entrar em sistema aberto e protegido. Verificar convite inválido, aprovação pendente, seleção e limite de personagens. Nenhum caminho ignora a autorização. |

### 2. Ajustes e preparação do mestre · NAV-03

O atalho **Ajustes do sistema** abre Localidades no saguão unificado e uma [página separada](../frontend/src/features/characters/lobby-settings-page.tsx) no [saguão de voz](../frontend/src/features/voice-lobby/voice-system-home.tsx). Priorizar o [Códice](../frontend/src/features/system-management/system-management-page.tsx) como destino de gestão. Usar o nome da tarefa quando o link abrir uma seção específica.

| Tarefa | Destino proposto | Condição para consolidar |
| --- | --- | --- |
| Criar sala e configurar vagas e permissões | **Gerenciar salas** → Localidades | Comparar [Criar chat](../frontend/src/features/characters/lobby-creator-tools.tsx) com o [editor de localidades](../frontend/src/features/system-management/system-localities.tsx). Conferir tipo de sala, visibilidade, permissões iniciais e acesso após salvar. Manter a operação antiga se faltar equivalência. |
| Administrar agenda | **Gerenciar agenda** → Eventos | Comparar criação, edição, início e exclusão na [tela atual](../frontend/src/features/system-events/system-events-card.tsx) e na [agenda do Códice](../frontend/src/features/system-events/events-agenda.tsx). Preservar consulta e participação no saguão. |
| Preparar uma sessão | **Visão geral** → Ficha, Configurações → Convites, Localidades | Usar links para os [tópicos existentes](../frontend/src/features/system-management/management-sections.ts). Conferir publicação, convites, módulos e busca por termos usados pelos mestres. Quem só gerencia salas continua restrito a Localidades. |

Após confirmar equivalência por operação e por papel, substituir as entradas antigas e preservar os favoritos de `/systems/[systemId]/lobby-settings`, inclusive `#lobby-tools` e `#lobby-events`. Testar também o [redirecionamento existente de salas](../frontend/src/features/chats/system-rooms-page.tsx). Só retirar a tela antiga depois que os links diretos e o retorno ao sistema passarem nos testes.

### 3. Mesa e comunicação · NAV-04 e NAV-05

- **Texto e voz.** A [entrada da sessão](../frontend/src/features/characters/character-home-page.tsx) abre o saguão com Chat e Mesa e preserva links diretos para mesas. A voz já abre a ficha. Dar rótulos a seus atalhos e manter o vínculo com a mesa ao compartilhar uma ação. Padronizar **Voltar ao saguão** e preservar **Sair desta mesa**, que encerra a participação. Na [mesa indisponível](../frontend/src/features/voice-lobby/voice-table-view.tsx), deixar um único retorno e a opção de tentar novamente.
- **Encontro.** Trazer o acesso ao [painel existente](../frontend/src/features/system-lobby/room-encounter.tsx) para perto da conversa ou dos dados. O painel consulta o estado ao abrir. Exibir **Encontro** até haver dados para afirmar que está ativo. Manter controles de mestre sob autorização e conferir abertura, inclusão de NPC e avanço de turno.
- **Mensagens e conta.** Identificar o [botão de mensagens](../frontend/src/features/messages/messages-launcher.tsx) com texto e preservar o indicador de não lidas. A [rota de mensagens](../frontend/app/messages/page.tsx) redireciona ao Dashboard. Reutilizar o painel existente. Conferir no [cabeçalho](../frontend/src/features/shell/app-header.tsx) se Amigos, Trocas, perfil, configurações e notificações continuam acessíveis nas duas larguras de navegação.
- **Telas restantes.** Em NAV-01, completar o inventário das [rotas](../frontend/app/) e dos painéis internos, incluindo entrada, cadastro de sistema, perfis, segurança e páginas legais. Registrar por tela o caminho de entrada, papel, módulo, destino, captura e decisão de manter, corrigir ou consolidar. Confirmar uso em execução antes de classificar um componente como tela antiga.

## Padrão visual para todas as entregas

Seguir o [design system](DESIGN_SYSTEM.md). Manter neutros azulados na plataforma, violetas nas áreas de jogo, acentos lilás, Outfit nos títulos e DM Sans no corpo. Preservar a paleta específica do Códice dentro da gestão. Usar os tokens existentes para altura, espaçamento, borda, foco e movimento.

- Reutilizar `AppHeader`, `PageNavigation`, `WorkspaceHeading` e `UiIcon`. Usar ícone com texto nas ações frequentes. Em espaço reduzido, testar quebra de linha e agrupamento por tarefa antes de recolher ações secundárias.
- Usar `Modal` para diálogos, `BifrostLoading` ou `ContentSkeleton` durante a espera e `StatusNotice` para avisos. Diferenciar lista vazia, recurso desligado, acesso restrito e falha de carregamento. Só oferecer nova tentativa para uma falha recuperável.
- Comparar capturas antes e depois com os mesmos dados em 360, 768 e 1440 px. Conferir textos longos, contraste, foco visível, uso por toque, ausência de sobreposição e rolagem horizontal indevida. Testar Tab, Enter, Escape, retorno de foco e Voltar do navegador.

### Reduzir menus suspensos e seletores

**Regra para todas as fases.** Manter visíveis as ações frequentes e as escolhas curtas que a pessoa precisa comparar. Reservar menus para ações secundárias e seletores compactos para listas em que abrir as opções ajuda a economizar espaço.

O levantamento inicial encontrou 159 ocorrências de `<select` nos arquivos TSX de `frontend/src/features`, incluindo 51 em criação de sistemas, 27 em loja, 18 em gestão e 13 em missões. A contagem inclui campos condicionais, múltiplos e reutilizados. Em NAV-01, medir separadamente os controles exibidos em cada tela e quantos menus a pessoa precisa abrir para concluir a tarefa.

| Situação | Padrão a testar | Aplicação no Bifrost |
| --- | --- | --- |
| Ação ou destino frequente | Botão ou link com texto. Usar abas somente para alternar painéis da mesma tela. | Manter Ficha, Inventário e Loja à vista. Testar Amigos e Trocas diretamente no cabeçalho amplo. Preservar a navegação móvel compacta, sem submenus encadeados. |
| Duas ou três opções exclusivas e curtas | Mostrar as alternativas lado a lado ou empilhadas, com botões de opção e título do grupo, como nos filtros do Dashboard. | [Recarga](../frontend/src/features/system-creation/sheet-action-editor.tsx) por descanso ou tempo, [participação na missão](../frontend/src/features/missions/mission-administration.tsx) individual ou coletiva e [tipo da oferta](../frontend/src/features/store/storefront-administration.tsx) como item ou serviço. |
| Opções independentes ou escolha múltipla | Usar caixas de seleção. Para listas extensas, permitir filtrar e conferir as escolhas já feitas. | Missões exigidas como pré-requisito. Preservar seleções ao filtrar. |
| Lista variável de personagens, itens ou localidades | Manter o seletor nativo quando prático. Testar busca quando localizar uma opção exigir percorrer muitos nomes. | Conservar a seleção atual ao editar, inclusive a referência a um item arquivado. |
| Mudança com efeito imediato | Mostrar o estado atual. Exigir uma ação deliberada para aplicar a mudança. | Na mesa de voz, evitar que navegar com as setas encerre a sessão ou substitua a imagem de cenário. |

**Piloto de formulários em NAV-03.** Começar por Participação e Visibilidade no editor de missões. Exibir as duas opções de cada campo diretamente, com os mesmos valores iniciais e salvos. A meta é passar de duas aberturas de lista para zero ao alterar ambos. Conferir criação, edição e reabertura por teclado e toque. Em 360 px, empilhar rótulos longos sem cortes. Aplicar o padrão a Recarga e Tipo da oferta depois de validar o piloto.

**Aceite em NAV-05.** Comparar a quantidade de aberturas por tarefa antes e depois, mantendo os mesmos dados e permissões. Conferir que as ações principais continuam acessíveis sem menus extras, que o foco e a seleção são perceptíveis e que nenhum campo perde valor ou validação. Registrar por que cada menu restante ajuda naquela tela.

### Configuração de fichas sem código · NAV-03

**FICHA-UX-02.** Em Regras de criação e Marcos de evolução, o mestre configura a ficha por nomes, quantidades e escolhas. A validação, o salvamento de rascunho e a publicação continuam no fluxo do Códice. O [guia da ficha](../frontend/public/ajuda/regras-da-ficha.html) descreve os passos.

| Tarefa | Dependência que precisa ficar clara | Aceite |
| --- | --- | --- |
| Distribuir pontos | Atributo numérico editável na criação, sem fórmula nem rolagem. | Configurar limites e custos, salvar, reabrir e conferir o saldo na criação de um personagem. |
| Limitar escolhas | Lista com seleção múltipla habilitada. | Configurar a quantidade permitida e corrigir limites incompatíveis antes de salvar. |
| Preparar modelos e recompensas | Campos, itens, ações, condições e habilidades da ficha ou do catálogo. | Usar os nomes disponíveis. Verificar os valores carregados e a aprovação do mestre. |
| Criar marcos | Escolha anterior para ramificações. Atributos ajustáveis precisam da permissão “Jogador ao evoluir”. | Liberar uma escolha por nível, registrar a decisão e conferir a abertura do marco seguinte. |
| Criar ações, habilidades e efeitos | Uma habilidade exige uma ação. Custos e gatilhos dependem do tipo e das permissões do recurso ou campo. | Explicar o que falta no ponto de uso e identificar os vínculos em “Usos deste campo”. |

### NPCs, criaturas e itens sem código · NAV-03 e NAV-04

**FICHA-UX-03.** Em Jogo → NPCs e criaturas, o mestre usa a ficha publicada para definir atributos, recursos, habilidades e condições. Inventário e recompensas usam o catálogo. O mesmo [editor de ficha](../frontend/src/features/entity-library/entity-profile-editor.tsx) fica disponível ao editar uma instância no encontro. Alterar uma cópia preserva as demais e o modelo de origem.

Quando a versão do modelo difere da publicação atual, manter os vínculos existentes e informar a diferença. A ficha atual não fornece a definição histórica para recriar todos os controles antigos. Preservar as notas privadas e as regras de visibilidade.

Em Loja → Catálogo → Propriedades do item, usar [nome, tipo e valor](../frontend/src/features/store/custom-item-properties.tsx). Aceitar texto, número ou sim/não. Conferir nomes duplicados após normalização, até 20 propriedades e exibição dos valores no inventário. A estrutura de armazenamento existente usa nomes sem acentos, em minúsculas e com sublinhados no lugar dos espaços.

## Entregas e aceite

| ID | Entrega | Aceite |
| --- | --- | --- |
| NAV-01 | Inventário de funções e protótipo da estrutura. Mapear ponto de entrada atual, papel, módulo, destino e dependências. Cobrir Dashboard, saguão, ficha, mesa e Códice com o mesmo conjunto de dados de exemplo. | Jogador e mestre conseguem indicar onde começariam as jornadas prioritárias no protótipo desktop e móvel. Registrar primeiro clique, erros de interpretação e tarefas que precisaram de ajuda. |
| NAV-02 | Jornada do jogador. Integrar Dashboard, entrada por convite, seleção de personagem, saguão e acesso à ficha, ao mapa e à mesa. | Jogador convidado chega à primeira sessão e encontra ficha, inventário, missões e evolução quando disponíveis. Jogador recorrente retoma pelo Dashboard. Links diretos, botão Voltar e troca de personagem mantêm o contexto correto. |
| NAV-03 | Jornada de preparação do mestre. Conectar criação por template, edição e publicação da ficha, convites e preparação da mesa à visão geral do Códice. | Mestre abre um sistema, encontra cada uma dessas etapas e chega à mesa com participantes aptos a entrar. Os acessos refletem o papel e o estado de publicação do sistema. |
| NAV-04 | Jornada durante a sessão. Aproximar ficha em jogo, dados, conversa e encontro. Dar acesso à biblioteca de NPCs no momento de adicionar uma criatura. | Jogador abre a ficha, rola e acompanha o encontro na sessão. Mestre inicia, adiciona uma criatura e avança um turno. O fluxo cobre os modos de texto e voz e respeita as configurações de cada um. |
| NAV-05 | Consistência de descoberta. Revisar busca do Códice, rótulos, acessos repetidos, estados vazios, módulos desativados e navegação móvel. | Verificação com teclado, links diretos e telas estreitas. Conferir fluxos com permissões distintas e módulos ligados ou desligados. Repetir as jornadas do protótipo e comparar conclusão, primeiro clique e pedidos de ajuda. |

## Primeiras jornadas para o protótipo

| Papel | Tarefa | Percurso esperado |
| --- | --- | --- |
| Jogador convidado | Entrar na primeira sessão e abrir a ficha. | Convite → sistema → personagem → mesa → ficha. |
| Jogador recorrente | Retomar a aventura e consultar uma missão. | Dashboard → sistema recente → personagem → missões. |
| Mestre preparando sessão | Criar a partir de um template e reunir o grupo. | Dashboard → template → publicar ficha no Códice → convidar → preparar mesa. |
| Mestre em sessão | Começar um encontro e incluir uma criatura. | Mesa → encontro → biblioteca de NPCs → turno. |

NAV-01 define os destinos antes das mudanças no shell e deve fechar os rótulos com base nos resultados do protótipo. NAV-02 e NAV-03 entregam jornadas completas sobre essa base. NAV-04 cobre a continuidade entre preparação e jogo. Os critérios de NAV-05 são aplicados a cada entrega e verificados de ponta a ponta no fechamento.

## Como validar e decidir se a mudança fica

1. **Medir antes de alterar.** Repetir as quatro tarefas na versão atual e no protótipo, sem revelar o percurso esperado. Registrar por tarefa e dispositivo o primeiro clique, conclusão sem ajuda, desvios e pedidos de ajuda. Anotar o número de participantes. Se uma jornada antes concluída ficar bloqueada ou o novo nome induzir a erro, ajustar e repetir antes de ampliar a mudança.
2. **Testar o piloto.** Usar um sistema misto com personagem e missões, outro com módulos desligados e um apenas de voz. Conferir o acesso como jogador, responsável, administrador e pessoa com permissão restrita a salas. No modo normal e no ampliado, verificar a contagem de controles visíveis e o destino de cada um. Em [mission-progress.spec.ts](../tests/e2e/mission-progress.spec.ts), substituir a escolha do primeiro botão de ficha por uma verificação explícita de unicidade no contexto testado.
3. **Verificar cada entrega.** Ampliar os cenários de [Dashboard](../tests/e2e/dashboard.spec.ts), [módulos](../tests/e2e/gameplay-modules.spec.ts), [navegação do Códice](../tests/e2e/management-navigation-fallback.spec.ts) e [encontro](../tests/e2e/room-encounter.spec.ts) conforme o fluxo alterado. Cobrir os links antigos, a manutenção de `chatId`, `mode` e `tableId` quando aplicáveis e a troca de personagem sem dados residuais.
4. **Fechar a revisão.** Anexar as capturas e os resultados por jornada. Toda ação habilitada deve ter um caminho visível e testado. Registrar o motivo de cada atalho repetido que permanecer. Nenhum fluxo pode exigir permissão adicional, expor ação restrita ou perder a função anterior. Seguir os [testes do projeto](TESTING.md), incluindo a verificação do orçamento de CSS e JavaScript.
