# Dashboard Meus sistemas — diagnóstico da seção 5.1

> Registro do diagnóstico inicial. Os recortes aprovados foram implementados depois desta avaliação; consultar [a revisão consolidada da seção 5.1](dashboard-section-review.md) para o estado atual e a pendência condicional de busca/filtros. As propostas abaixo descrevem o estado à época, não tarefas ainda abertas por padrão.

Data: 2026-12-04. Continuação autorizada do plano, com diagnóstico antes de implementação. A Astra permanece explicitamente adiada; o SVG atual do estado vazio será preservado.

## Estado observado

O dashboard já usa navegação horizontal, fundo de ponte e paleta Bifrost. `RunicCarousel` apresenta três destaques com botões anterior/próximo, paginação e links. Não há autoplay. `SystemsSection` oferece capa, modalidade, tags, entrada direta nos sistemas ativos, gestão quando permitida e criação de sistema, além de estados de loading/erro/vazio.

O diagnóstico não presume substituir esses elementos por um layout novo. O primeiro recorte recomendado melhora o carrossel existente e reduz seus espaços introdutórios, sem mudar cards, dados ou ordenação nesta rodada.

## Requisitos do plano e evidências

| Requisito | Situação observada e encaminhamento |
| --- | --- |
| Navegação horizontal | `AppHeader` já fornece o padrão; preservar composição e rotas |
| Fundo atual | `LoginBridge`, cores e arte existentes; preservar integralmente |
| Carrossel | Três destaques manuais, com links e `aria-live`; setas medem 36×36 px e paginação 32×36 px; não há tratamento de setas/Home/End nos controles |
| Altura introdutória | Espaços de boas-vindas, ornamento, carrossel e controles se somam antes de “Meus sistemas”; propor redução de margens/paddings, sem retirar conteúdo ou cortar descrições |
| Sistemas recentes | A lista atual não fornece último acesso; o repository ordena ativos por nome e acrescenta arquivados acessíveis. Não tratar ordem alfabética ou criação como histórico de uso |
| Capas | Área atual de 88 px, com imagem e foco preservado; fallback rúnico já existe. Avaliar destaque adicional após o primeiro recorte |
| Cards e papéis | Gestão disponível para owners/admin; o dashboard retém IDs de owners e flag de admin, mas não apresenta o papel de participação no card |
| Busca e filtros | Não há nesta tela. Necessidade depende de cenários com mais sistemas; não adicionar controles por antecipação neste piloto |
| Ações principais | Jogar, gerenciar e criar já existem; preservar caminhos, callbacks e regras de exposição |
| Contadores | Não acrescentar métricas. O indicador do carrossel representa apenas a posição real dos três destaques e já existe |

## Restrições de dados para etapas posteriores

`GameSystem` no cliente não expõe último acesso, nem data de criação usada como recência. `getGameSystems` retorna sistemas visíveis segundo o backend, não uma prova de que o usuário participa de cada um deles. A avaliação não auditou todas as políticas do banco e não executou consulta remota.

`getMySystemMemberships` possui papéis `owner`, `mod` e `user`. Uma apresentação futura de mestre/jogador deve usar essa informação explicitamente e distinguir ausência, carregamento ou falha. Não inferir “Jogador” simplesmente porque o ID não está no conjunto de owners: isso pode incluir visitantes, administradores ou acesso ainda não resolvido.

Priorizar recentes exigirá definir a origem do último acesso e seu contrato de persistência antes de implementar. Este primeiro recorte não cria histórico fictício, storage novo ou mudança de API. Ordenação, identificação de papéis e melhoria das capas/cards continuam pendências da seção 5.1.

## Primeiro recorte recomendado

### Carrossel manual com controles mais confortáveis

Manter os três títulos, descrições, destinos, ordem, links, paginação, contagem e ausência de autoplay. Ampliar as áreas de setas e paginação para pelo menos 44×44 px, mantendo os traços e indicadores visuais existentes.

Adicionar navegação por ArrowLeft/ArrowRight/Home/End **somente quando um botão dentro do grupo de controles estiver focado**. As setas avançam/retrocedem com wrap; Home/End selecionam o primeiro/último. Preservar foco no botão acionado e os comportamentos nativos de Tab, Enter e Espaço. Não interceptar teclas dos links do destaque ou de fora do grupo, nem atalhos com Alt/Ctrl/Meta.

A troca mantém `aria-pressed`, o rótulo da posição do slide e o texto anunciado existentes. Não criar temporizador, movimento automático ou nova animação. Os testes atuais são de renderização; acrescentar cobertura montada das interações.

### Compactação sem alterar a identidade

Valores propostos em `worlds-dashboard.css`:

| Regra | Valor atual | Proposta |
| --- | --- | --- |
| Margem inferior de boas-vindas | 22 px; 20 px no mobile | 16 px; 12 px no mobile |
| Margem inferior do ornamento do carrossel | 16 px; 14 px no mobile | 8 px nos dois contextos |
| Padding inferior do carrossel | 18 px; 14 px no mobile | 12 px; 10 px no mobile |
| Margem inferior do carrossel | 24 px; 22 px no mobile | 16 px nos dois contextos |
| Margem superior dos controles | 6 px | 4 px |

Não diminuir fontes, dimensões da marca ou áreas de foco para compensar o aumento dos botões. Preservar a reserva de altura da descrição, que ajuda a evitar deslocamentos entre slides. A redução líquida da área introdutória precisa ser medida com o CSS completo antes/depois, não deduzida apenas pela soma das declarações.

A intenção é aproximar a lista de sistemas do topo, mantendo texto completo e controles sem transbordamento em 320 px. O recorte modifica a geometria de propósito; não deve ser validado como equivalência pixel a pixel com a versão anterior.

## Alternativas e limites

Manter o carrossel atual evita edição, mas conserva os alvos e espaços atuais. Remover o carrossel ou trocar sua identidade não segue o plano de preservá-lo e melhorá-lo. Alterar simultaneamente histórico, filtros, cards e capas aumentaria escopo e esconderia a origem de regressões; esses itens terão propostas próprias quando houver contrato e evidência suficientes.

Esta é uma recomendação baseada no código e nas declarações atuais, não uma auditoria visual completa do dashboard em produção. Não houve navegação autenticada ou medição atual de posição no viewport nesta avaliação.

## Proposta para aprovação

| Item exigido pelo plano | Proposta concreta |
| --- | --- |
| Problema | Controles pequenos e espaços introdutórios sucessivos antes da lista de sistemas; falta de atalhos do carrossel dentro dos controles |
| Evidência | Dimensões 32/36 px e margens/paddings rastreados no CSS; controles implementam clique, sem key handler específico |
| Arquivos | `dashboard/runic-carousel.tsx`, `dashboard/worlds-dashboard.css`, testes de carrossel e relatório; `dashboard.tsx` e `systems-section.tsx` preservados |
| Causa | Implementação inicial priorizou apresentação manual, com espaçamento distribuído em várias regras |
| Solução | Melhorar o componente atual: áreas de 44×44 px, teclado limitado ao grupo de botões e compactação das margens/paddings listados |
| Alternativas | Preservar tudo; ajustar só CSS. Não remover carrossel nem redesenhar cards neste recorte |
| Riscos | Interceptar atalhos fora do grupo, mover foco indevidamente, aumentar a área apesar da compactação, cortar texto ou quebrar layout em mobile |
| Dependências | React/CSS/Next e testes existentes; sem nova biblioteca, backend, banco, armazenamento ou Astra |
| Verificação | Testes primeiro para clique, wrap, paginação, teclado e limites de escopo; regressões do dashboard; typecheck/build; baseline e fixture local com componentes reais em 320/390/650/651/1440 px |
| Aceite | Conteúdos e destinos preservados; controles ≥44×44 px, teclado scoped, foco estável; introdução medida mais curta e sistemas mais próximos do topo sem overflow nos casos verificados |

## Verificação desta avaliação

Comando executado:

```text
npm test --workspace @rpg/frontend -- test/dashboard-worlds-render.test.ts test/dashboard-carousel-render.test.ts test/app-header-render.test.ts test/ui-render.test.ts
```

Resultado: **4 arquivos e 28 testes aprovados**, saída 0. Não equivalem a testes montados dos novos atalhos ou a validação visual da proposta ainda não implementada. Não houve build ou navegador nesta avaliação.

Hashes e decisão de adiar a Astra estão em `docs/superpowers/dashboard-assessment-2026-12-04/`, área ignorada. `git diff --check` e `git diff --cached --check` aprovados. Código, CSS, APIs, assets e referência da mascote mantiveram seus hashes; somente este relatório e o registro documental do adiamento foram produzidos. Os demais trabalhos anteriores e as 111 remoções staged permanecem.

Sem nova dependência, Auth, banco, infraestrutura, Docker, serviço hospedado, deploy, commit ou push. O inventário privado não foi lido.

Reversão desta avaliação: remover o relatório e artefatos locais correspondentes, se desejado; preservar o registro de que a Astra foi adiada. A implementação deste primeiro recorte depende de aprovação conforme o plano mestre e não encerra a seção 5.1.
