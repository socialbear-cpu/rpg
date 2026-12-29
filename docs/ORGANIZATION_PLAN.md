# Bifrost RPG • Plano de organização e melhorias

**Objetivo.** Quem entra para jogar deve chegar à aventura com o personagem certo. Quem cria o sistema deve conseguir preparar, publicar e conduzir uma sessão sem procurar uma mesma tarefa em vários menus. O primeiro resultado visível será um saguão centrado na conversa, com ferramentas de jogo acessíveis e sem formulários administrativos no fim da página.

[Organização proposta](#1-organização-proposta) · [Saguão](#2-saguão) · [Códice](#3-códice) · [Execução](#4-execução) · [Validação](#5-validação) · [Entrega](#6-entrega-e-retomada)

### Ponto de partida

A [auditoria estrutural](ORGANIZATION_AUDIT.md) da base `8e6ba81` encontrou 18 páginas, 25 áreas de interface e 29 módulos do servidor. O [plano mestre](MASTER_PLAN_STATUS.md#consolidação-da-organização) mantém o estado e as dependências dos 29 itens. Este documento explica como executar e validar cada entrega. A proposta abrange a organização do produto e do código. O desenho final depende dos testes de navegação.

| Ordem | Resultado que o usuário deve perceber | Escopo |
| --- | --- | --- |
| P0 | Entrar para jogar ou gerenciar, conversar e acessar ferramentas sem duplicação | 10 itens, incluindo a auditoria concluída |
| P1 | Encontrar cada função, retomar a aventura e agir pela ficha na sessão | 8 itens |
| P2 | Criar personagem e sistema com orientação e publicar regras com segurança | 7 itens |
| P3 | Personalizar, favoritar e acompanhar o histórico da campanha | 4 itens, incluindo uma decisão sobre áudio |

## 1. Organização proposta

### Plataforma

O cabeçalho identifica a conta e o contexto atual. Ao entrar em uma campanha, manter um caminho explícito de volta a Meus sistemas. Não usar “Jogar” para indicar a volta ao painel.

| Entrada | Conteúdo e ação principal |
| --- | --- |
| Início | Continuar a última aventura válida. Para uma conta nova, destacar entrar por convite, explorar ou criar conforme o contexto. |
| Meus sistemas | Sistemas dos quais participo e que administro. O mesmo cartão pode oferecer Jogar e Gerenciar com destinos distintos. |
| Explorar sistemas | Pesquisa e filtros, requisitos de entrada, solicitar participação ou acompanhar pedido. Respeitar visibilidade e convites. |
| Criar sistema | Começar do zero ou por modelo, retomar preparação e abrir o Códice. |
| Meus personagens | Agrupar por sistema, mostrar situação da ficha e permitir jogar, consultar ou criar conforme acesso. |
| Social e notificações | Amigos, mensagens, trocas e avisos com destino identificável. Ao abrir uma notificação, validar a participação novamente. |
| Minha conta | Perfil global, preferências, segurança e saída. Preservar acesso a termos, privacidade e perfil público. |

### Dentro da campanha

**[Abrir o estudo de navegação ORG-04](ORG-04.html)** no navegador. O protótipo funciona localmente com uma campanha fictícia. Para reduzir o efeito da ordem, alternar a versão inicial entre participantes. Cada rodada apresenta nove tarefas por versão. As três primeiras comparam loja, carteira e trocas. As demais verificam nomes e caminhos comuns da plataforma, da campanha e do Códice.

Registrar separadamente perfil de uso e dispositivo, sem identificar a pessoa. Ao final, salvar o JSON da rodada. Comparar conclusão sem ajuda e desvios nas três tarefas comerciais por largura e perfil. Observar primeiro clique, pistas e desistências em cada jornada. O teste automático de 36 percursos em 360 e 1440 px verificou o funcionamento do protótipo e a exportação. Participantes reais até esta etapa — zero. A decisão entre quatro e cinco grupos continua aberta.

| Área | Destinos principais | Atalhos permitidos |
| --- | --- | --- |
| Saguão | Conversa geral, chats de localidades, arenas e mesas | Personagem, mapa e ferramentas de sessão |
| Personagem | Ficha, atributos, habilidades, inventário, evolução, missões, conquistas, biografia, galeria e histórico individual | Carteira, loja e uso de ação |
| Mundo | Mapa, localidades, NPCs, bestiário visível e história publicada | Entrar em chat permitido, consultar agenda e abrir crônica |
| Comércio | Lojas, moedas e saldos do personagem, carteira, extrato e trocas | Abrir inventário ou consultar item sem perder a compra em andamento |
| Comunidade | Membros, perfis publicados, guildas, mural, regras de convivência, eventos, diário, crônicas, cronologia, enquetes e sugestões | Ir para a sessão de um evento ou consultar perfil publicado |
| Códice | Administração conforme capacidades da conta | Voltar ao jogo sem perder a edição em andamento |

**Decisão a testar.** O [plano de navegação](PRODUCT_NAVIGATION_PLAN.md) propõe quatro grupos de jogador. Comparar com a versão acima, em que Comércio é o quinto. Na alternativa de quatro grupos, Loja fica em Mundo, Carteira em Personagem e Trocas mantém entrada social e atalho na carteira. Testar localizar uma loja, conferir saldo e trocar um item. Adotar o quinto grupo se reduzir desvios sem prejudicar conclusão ou navegação móvel. Em caso de empate, manter quatro. Se a economia estiver desativada, ocultar destinos indisponíveis conforme os módulos efetivos.

### Padrão das páginas

- **Desktop.** Cabeçalho global, categorias na lateral, abas apenas entre assuntos da categoria, conteúdo principal com uma ação destacada. Abrir detalhes e edições rápidas em painel contextual. Manter formulários extensos em página própria e reservar modais para tarefas breves.
- **Celular.** Repetir nomes e destinos. Mostrar a ação da sessão ao alcance do polegar, recolher navegação secundária e preservar o campo de mensagem acima do teclado. Voltar fecha primeiro a ferramenta aberta.
- **Identidade.** Aplicar os [tokens e componentes existentes](DESIGN_SYSTEM.md). Usar neutros azulados na plataforma e violetas na campanha. Manter a identidade rúnica em capas e títulos, reduzir ornamentos junto de textos, dados e formulários. Conferir contraste, foco e estados com teclado.
- **Hierarquia.** Identificar sistema, personagem e sala quando relevantes. A cada tela, explicar o próximo passo nos estados vazio, indisponível, carregando, ocupado, erro e sucesso. Um módulo desativado não deve gerar um convite para uma ação impossível.

## 2. Saguão

### Distribuição proposta no computador

```text
Meus sistemas  /  Nome do sistema  /  Saguão         Navegação da campanha
Capa e descrição curta • personagem ativo • trocar personagem
Ficha       Inventário       Loja       Missões       Mapa
┌──────────────────────┬─────────────────────────────────────────────┐
│ Conversa geral       │ Nome da sala                  Ampliar      │
│ Localidades          │ Mensagens, rolagens e ações da sessão       │
│ Arenas               │ Encontro da sala, quando ativo              │
│ Mesas e vagas        │ Escrever mensagem                   Enviar │
└──────────────────────┴─────────────────────────────────────────────┘
```

O desenho indica ordem e função. Exibir somente ações habilitadas. Na tela estreita, manter o chat como área principal e abrir a lista de salas por um botão com o nome da sala atual. Na entrada sem sala selecionada, oferecer a conversa geral quando disponível.

| Conteúdo atual | Mudança e proteção contra perda de função |
| --- | --- |
| NPCs e criaturas | Abrir a biblioteca de consulta por Mundo. Editar pelo Códice. Oferecer seleção contextual ao incluir uma criatura no encontro, sem expor modelos restritos. |
| Perfis, guildas e conquistas | Levar consulta social para Comunidade e edição de biografia, galeria e conquistas próprias para Personagem, respeitando o que for editável. Preservar publicação e privacidade do perfil. |
| Missões em preparação | Abrir o mesmo painel da ficha, inclusive vazio. Remover aviso e atalho com o módulo desligado. Manter recompensa de login distinta. |
| Eventos e administração de salas | Colocar a agenda em Comunidade e edição em Campanha ou Comunicação no Códice. Manter entrada contextual para o evento e criação de mesa conforme permissão. |
| Ferramentas duplicadas | Usar um grupo rotulado no modo normal. Ao ampliar, colocar o grupo no chat e retirar os demais conteúdos da sequência de foco. Em voz, usar os controles próprios da mesa. |
| Encontro e comandos | Exibir encontro na sala correspondente. Separar leitura, execução e arbitragem. Respeitar revogação de acesso sem aguardar novo login. |

**Ordem de migração.** Disponibilizar cada destino usando os painéis existentes, testar o acesso e só então retirar o bloco antigo. Antes da decisão de ORG-04, usar atalhos locais com os nomes propostos. Evitar criar uma nova rota pública apenas para mover um painel. Ao ampliar, reduzir ou abrir ferramenta, preservar a conversa montada, o rascunho e o foco de retorno.

## 3. Códice

Organizar dez categorias em três grupos visuais. A busca deve localizar os nomes antigos e novos e filtrar resultados pelas permissões. Na primeira visita, a Visão geral indica a próxima etapa de preparação. Nas seguintes, respeitar o link direto ou o último contexto permitido.

| Grupo | Categoria | Conteúdo e operação de referência |
| --- | --- | --- |
| Preparação | Visão geral | Apresentação, capa, atividade, estatísticas e pendências. Retomar preparação ou abrir a sessão. |
| Preparação | Mundo | Mapa, hierarquia, rotas, localidades, história, NPCs e criaturas. Definir quais modelos o jogador pode consultar. |
| Preparação | Fichas | Editor, campos, atributos, fórmulas, apresentação, versões, impacto, publicação e restauração. |
| Preparação | Regras | Dados, ações, habilidades, condições, pré-requisitos, recargas, experiência e progressão. Reutilizar a definição versionada da ficha. |
| Preparação | Economia | Moedas, conversão, itens, equipamentos, categorias, estoque, ofertas, lojas, saldos e transações. |
| Sessão | Campanha | Missões, recompensas, calendário de login, eventos e preparação de encontros. Conduzir o turno na sala ativa. |
| Sessão | Comunicação | Chats, mesas, comandos, vagas e permissões de sala. Vincular localidades sem duplicar o editor de mapa. |
| Gestão | Pessoas | Membros, personagens, papéis, convites, pedidos e sanções. Aprovar ingresso e conferir o acesso resultante. |
| Gestão | Comunidade | Mural, publicações, regras sociais, diário, acontecimentos, cronologia, enquetes, sugestões e guildas. |
| Gestão | Configurações | Visibilidade, acesso, módulos, templates, exportação, auditoria e disponibilidade. Isolar transferência de propriedade e exclusão permanente. |

**Compatibilidade.** Manter o mapeamento entre os nove identificadores atuais e os novos destinos. Resolver o tópico antes da categoria quando Jogo ou Comunidade se dividir. Exemplos de busca e redirecionamento incluem Moedas → Economia, Pedidos de entrada → Pessoas e `#localities` → Comunicação, com acesso ao mapa em Mundo. Preservar a entrada antiga de Mestre para gestão de Chat sem exigir ficha e sem restaurar o modo removido. Cobrir `/rooms`, `/lobby-settings`, links de convite, busca, histórico e rascunhos antes de retirar caminhos antigos.

## 4. Execução

Cada linha corresponde a uma tarefa do plano mestre. As etapas abaixo indicam uma sequência de entrega. Atividades independentes podem avançar em paralelo quando suas dependências estiverem atendidas. O esforço é relativo ao escopo técnico conhecido. **P** indica ajuste localizado, **M** envolve vários componentes ou cenários, **G** cruza domínios, dados ou fluxos críticos. Esses tamanhos servem para dividir entregas e não representam prazos.

### P0 • Medir, limpar o saguão e separar entradas

| ID | Esforço | Trabalho e evidência de conclusão |
| --- | --- | --- |
| ORG-01 | M | Auditoria estrutural concluída. Usar o inventário de rotas, consumidores, módulos e estilos como referência inicial. |
| SAG-01 | M | Finalizar a inspeção visual em ambiente funcional. Capturar os três modos, registrar estilos computados, controles alcançáveis com Tab, conteúdo fora da grade e repetição de ferramentas. Vincular cada falha a uma captura e componente. |
| PERF-ORG-01 | M | Medir painel, saguão, ficha, mesa e Códice antes da mudança. Registrar dispositivo, dados, rede, carregamento, interação, JS e CSS para comparação. |
| ORG-02 | G | Montar a matriz de capacidades da seção 5. Automatizar duas contas, duelo, revogação, módulos desligados e acesso cruzado. Conferir interface, resposta do servidor e ausência de ação indevida. |
| SAG-02 | G | Executar a tabela de migração do saguão. Comprovar acesso a cada destino antes de remover a entrada anterior e comparar jornada de jogador e operador. |
| SAG-03 | M | Aplicar tokens e componentes de campanha aos blocos restantes. Verificar controles nativos, estados, tipografia, margens e foco sem herdar a apresentação administrativa. |
| SAG-04 | M | Unificar a origem dos atalhos e preservar os modos. Testar uma ocorrência visível por ação habilitada, Escape, retorno do foco, conteúdo digitado e sala ativa. |
| SAG-05 | M | Adaptar a grade, lista de salas, ferramentas e compositor ao celular. Repetir com zoom, teclado virtual e nomes longos. Registrar ausência de corte e sobreposição. |
| SAG-06 | M | Reexecutar as jornadas do saguão e comparar com SAG-01. Cobrir mapa, personagem, voz, chat, módulos e encontro. Encerrar quando toda função autorizada continuar acessível. |
| ORG-03 | M | Separar Jogar, Gerenciar e Continuar. Após ORG-02, validar dono sem personagem, dono que joga, jogador e administrador. Abrir a gestão não deve alterar a sessão recente. |

**Saída de P0.** O dono pode administrar sem ficha, o jogador entra no contexto certo e o saguão mostra uma única versão de cada ação aplicável. Erros que exponham dados, percam rascunhos ou impeçam entrar no jogo impedem a liberação do fluxo afetado.

### P1 • Navegar, retomar e jogar

| ID | Esforço | Trabalho e evidência de conclusão |
| --- | --- | --- |
| ORG-04 | M | Prototipar as estruturas propostas com os mesmos dados. Medir primeiro clique, desvios, conclusão e ajuda por tarefa. Registrar a decisão sobre Comércio e os nomes escolhidos. |
| ORG-05 | G | Implantar o Códice por grupo. Atualizar busca, âncoras, permissões, guia de Chat e ajuda. Demonstrar convite, aprovação, moeda, publicação de ficha e preparação de criatura pelos dois caminhos, antigo e novo. |
| ORG-06 | M | Organizar a plataforma. Testar entrada sem sistemas, convite, exploração, cadastro inicial, personagem de outro sistema, notificação, mensagens, conta e retorno. |
| ORG-07 | G | Conectar os destinos da campanha e o Códice. Garantir um ponto principal por função e atalhos justificados. Trocar de sistema sem transportar saldo, personagem ou sala. |
| ORG-08 | G | Persistir a última entrada bem-sucedida por conta. Revalidar sistema, personagem, sala, modo e mesa. Restaurar a localização permitida sem reconectar automaticamente áudio ou executar uma ação. |
| ORG-09 | G | Revisar as 18 páginas da auditoria por lotes de plataforma, campanha e gestão. Conferir navegação móvel, teclado, identidade visual, formulários e estados. Guardar comparação antes/depois por rota. |
| ORG-10 | G | Ampliar a recuperação já existente. Testar queda de rede, retorno à aba, recarga e conflito de versões em ficha, conversa e Códice. Exigir nova ação explícita para enviar, comprar ou rolar. |
| ORG-11 | G | Exibir ficha compacta com vida, atributos, ações, habilidades e inventário no Chat e na Mesa. Rolar por atributo e mostrar cartões com resultado, custo, dano e efeito permitidos. Conferir consumo único, campos privados e recarga com duas contas. |

**Como retomar.** Se a mesa acabou, abrir a lista de mesas ou o saguão do mesmo personagem e explicar a mudança. Se o personagem não puder entrar, oferecer a seleção daquele sistema. Se o sistema estiver indisponível, voltar ao painel sem revelar dados restritos. Ao sair da conta, impedir que a próxima conta veja rascunhos, favoritos ou contexto anterior.

### P2 • Orientar criação e reduzir manutenção

| ID | Esforço | Trabalho e evidência de conclusão |
| --- | --- | --- |
| ORG-12 | M | Priorizar criação, loja, gestão e missões, que concentram 108 das 161 ocorrências de select. Testar opções visíveis para escolhas curtas, busca para listas extensas e controles nativos quando adequados. Medir erros e aberturas por tarefa. |
| ORG-13 | G | Guiar identidade, escolhas, atributos, equipamento e revisão conforme a ficha publicada. Mostrar requisitos antes da escolha e validar por campo. Retomar sem perder dados nem revelar ou repetir rolagens salvas. |
| ORG-14 | G | Guiar modelo ou sistema vazio → módulos → ficha e regras → publicação → sala → convites → sessão. Distinguir bloqueios de avisos opcionais. Diagnosticar fórmulas, referências e configurações incompletas com link para corrigir. |
| ORG-15 | G | Oferecer simulação de fórmulas e habilidades com entradas controladas e prévia por papel. Comparar com regras do servidor e visibilidade real sem alterar recursos, progresso, saldo ou histórico. |
| ORG-16 | G | Duplicar item, criatura, habilidade e missão em rascunho. Gerar identificadores próprios e validar vínculos. Reaproveitar comparação, impacto e restauração das versões de ficha. Definir separadamente quais outros objetos precisam de histórico. Testar personagens de versões anteriores. |
| ORG-17 | M | Mapear consumidores, consolidar componentes equivalentes, estilos e nomes de rotas, documentar cada domínio e remover legado apenas após verificar referências. Cobrir aliases, contratos e regressões. |
| ORG-18 | M | Repetir PERF-ORG-01 nas mesmas condições. Identificar a rota de cada regressão, corrigir ou registrar pendência com impacto e verificar o orçamento de build. |

**Organização do código.** Manter as entradas de rota em `frontend/app`, UI e estado de negócio em `frontend/src/features`, clientes em `frontend/src/api`, contratos em `packages/contracts` e serviços em `backend/src/modules`. Compartilhar comportamento comprovadamente equivalente, como foco, modais, carregamento e feedback. Deixar permissões, mensagens de negócio e operações no domínio responsável. Mudanças de navegação não exigem, por si só, alteração de banco. Se houver persistência nova, definir primeiro o dono do dado, o contrato, o isolamento e a migração reversível ou estratégia de recuperação.

### P3 • Melhorias opcionais da campanha

| ID | Esforço | Trabalho e evidência de conclusão |
| --- | --- | --- |
| ORG-19 | M | Favoritar e desfavoritar sistemas, personagens e ações. Restaurar por usuário, tratar exclusão e remover a exposição de conteúdo cujo acesso foi revogado. |
| ORG-20 | G | Fixar e desafixar mensagens com permissão. Preparar resumo revisável de encontros, missões, recompensas e acontecimentos. Publicar no diário e vincular ao histórico de aventuras do personagem, sem repetir eventos ou incluir conversa privada. |
| ORG-21 | P para decisão | O áudio ocorre em aplicativo externo. Avaliar se um teste local de microfone traria benefício e se haverá integração aprovada. Se houver, planejar custo à parte e testar consentimento, recusa, ausência de dispositivo, liberação e entrada sem microfone. |
| ORG-22 | M | Disponibilizar temas por sistema com tokens controlados, prévia, contraste, foco e restauração do padrão. Alternar campanhas sem contaminar a plataforma nem outras campanhas. |

## 5. Validação

### Perfis e limites

Usar dados sintéticos com um sistema de recursos completos, outro com módulos opcionais desligados e uma sessão acessada diretamente em voz. Chat e Mesa pertencem ao mesmo sistema. Não reintroduzir a modalidade na criação. Verificar cada operação tanto pela interface quanto pelo contrato aplicável.

| Perfil ou condição | Exercício de aceitação |
| --- | --- |
| Visitante ou convidado | Abrir convite válido, expirado ou já usado. Testar pedido pendente sem exibir conteúdo privado. |
| Jogador | Entrar, abrir ficha, consultar missão, trocar de sala, rolar e retomar. Negar gestão sem autorização. |
| Operador de sala | Operar somente a sala e os comandos concedidos. Separar visualizar, escrever, criar mesa e conduzir encontro. |
| Dono com e sem personagem | Gerenciar Chat diretamente, preparar sistema e entrar como jogador usando um personagem válido. |
| Administrador da plataforma | Verificar capacidades reais sem presumir equivalência com o proprietário da campanha. |
| Duas contas e troca de contexto | Testar simultaneidade, duelo, revogação, duas campanhas, logout e troca de personagem. Nenhum dado privado, rascunho ou ação deve passar para o contexto errado. |

### Jornadas de ponta a ponta

| Jornada | Sucesso observável |
| --- | --- |
| Primeira sessão | Convite → seleção ou criação → saguão → ficha → mesa. O jogador chega sem ajuda e entende o que fazer se faltar requisito. |
| Retorno | Continuar → personagem e conversa recentes → missão → retorno. A sala e o texto em elaboração permanecem corretos. |
| Preparação | Criar por modelo → publicar ficha → criar sala → convidar → aprovar. O participante entra com as permissões previstas. |
| Encontro | Selecionar criatura permitida → iniciar → usar ação → avançar turno. Um comando gera um único efeito e cada pessoa vê apenas o permitido. |
| Economia | Criar moeda → cadastrar item → publicar oferta → comprar → conferir saldo e inventário. A queda de rede não duplica a compra. |
| Edição | Alterar ficha → navegar → voltar → simular → publicar ou restaurar. Nenhum rascunho some silenciosamente e os personagens preservam a versão vinculada. |

### Evidências mínimas por entrega

1. **Visual e acessibilidade.** Registrar telas em 360, 390, 768, 1024 e 1440 px para o saguão normal, ampliado e voz. Comparar teclado, Escape, foco, zoom, contraste, textos longos e conteúdo vazio. Em outros fluxos, repetir as larguras relevantes.
2. **Descoberta.** Anotar versão, perfil, dispositivo, participantes, primeiro clique, conclusão sem ajuda, desvios, menus abertos e pedidos de ajuda. Repetir com os mesmos cenários. Não ampliar mudança que bloqueie uma jornada antes concluída.
3. **Regressão funcional.** Começar pelos testes direcionados de painel, navegação, missões, módulos, encontros, carteira e criação da ficha. Incluir URLs antigas, Voltar e parâmetros `chatId`, `mode` e `tableId`. Conferir ações únicas e atalhos visíveis sem selecionar arbitrariamente a primeira ocorrência.
4. **Engenharia.** Seguir [TESTING](TESTING.md). Executar testes do domínio e tipos. Verificar contratos e consumidores quando mudar a API. Para persistência, incluir SQL, isolamento, concorrência, instalação limpa, atualização e recuperação. Em entrega ampla, rodar qualidade, E2E e regressões SQL pertinentes.
5. **Desempenho.** Comparar tempos de carregamento e interação por rota com dados equivalentes. Registrar a mediana de pelo menos três execuções por cenário como método proposto. Verificar os tetos agregados gzip de 500.000 bytes de JavaScript e 80.000 de CSS.

## 6. Entrega e retomada

**Primeiro lote.** Concluir SAG-01 em ambiente de teste com build funcional e portas 41900/41901 disponíveis. Em paralelo, registrar PERF-ORG-01 e preparar ORG-02. A primeira tentativa visual esbarrou na criação de uma junção pelo Turbopack e na porta ocupada. Respeitar o limite de tentativas registrado no checkpoint. A retomada dessa medição depende de evidência de mudança no ambiente. ORG-03 pode começar após a matriz de acesso. SAG-02 depende também das medições iniciais.

**Por mudança.** Registrar ID, escopo, branch, base, arquivos, testes, resultados, capturas, bloqueios e próxima dependência liberada no plano mestre. Marcar como concluído apenas o que tiver evidência. Manter uma única fonte para o estado das tarefas.

**Se houver regressão.** Interromper a expansão do fluxo afetado. Repor a entrada anterior ou o mapeamento compatível, preservar dados e rascunhos, reproduzir a falha e repetir a jornada. Para gravações novas, verificar compatibilidade antes de reverter o consumidor. Não apagar dados para desfazer uma mudança visual.

**Publicação.** Preservar as condições de VAL-02 e VAL-03. Validação remota de RLS, ensaio de restauração e publicação coordenada dependem de ambiente e autorização próprios. Quando autorizada a entrega, registrar versão, migrações aplicáveis e verificação pós-publicação de login, jogo, gestão, retomada e isolamento.
