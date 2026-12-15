# Bifrost RPG — estado do plano mestre

## Checkpoint vigente

- **Suspenso desde 15/12/2026.** [F03-04, seleção de alvo para ações](#preparação-de-f03-04), é o piloto de retomada. O estado da tarefa é pendente.
- **Base de retomada.** Branch `codex/bifrost-platform-evolution`, base da avaliação `5725038`, último commit funcional `727826b` e migration `105_character_action_uses.sql`. A publicação continua pendente. Confira `git status --short --branch` e preserve a [árvore local](#evidências-e-trabalho-local-preservado).
- **Primeira leitura.** Use `rg -n 'F03-04|F03-03|F03-01' docs/MASTER_PLAN_STATUS.md` para localizar o aceite e as dependências. Abra a preparação e as seções relevantes dos guias nela indicados. As evidências históricas e fases independentes ficam disponíveis por demanda.

Este índice é a referência vigente de estado, escopo e retomada. O [anexo original](plano-mestre-original.md) foi recuperado e confrontado com as fases 0–12 e os 47 IDs. A [correspondência com o anexo](development-roadmap.md#correspondência-com-o-anexo-original) indexa os requisitos por fase, indica lacunas na descrição dos IDs e complementa o aceite de cada fase. Consulte só a seção pertinente. O [checklist de gerenciamento](system-management-checklist.md) tem numeração própria.

## Objetivo e critérios transversais

- Criar, gerenciar e jogar campanhas e sistemas de RPG sem programar regras específicas de cada jogo. D&D 5e revisado é a referência funcional inicial. A plataforma deve atender RPGs tradicionais, narrativos e autorais, manuais ou automatizados.
- Integrar fichas, atributos, fórmulas, recursos, ações, habilidades, dados, equipamentos, progressão, condições, combate, NPCs, missões, economia, localidades e templates. Cada sistema escolhe seus módulos.
- Preservar personagens, respostas, configurações e dados existentes. Manter versionamento, compatibilidade, isolamento por sistema, autorização no servidor, persistência quando necessária, atomicidade e proteção contra duplicatas.
- Demonstrar os três perfis em fluxos jogáveis de criação e jogo. Fechar com verificações estáticas, testes, navegador, auditoria e documentação de retomada.

## Entregas validadas localmente

**P0** indica estabilidade, integridade ou fechamento de entrega. **P1** indica núcleo jogável. **P2** indica expansão modular. As prioridades foram atribuídas na reorganização. A sequência começa pela tarefa do checkpoint. As pendências P0 bloqueiam o aceite dos fluxos em que interferem ou o fechamento correspondente. Um pré-requisito explícito precisa estar atendido para aceitar a tarefa.

| ID | Pri. | Módulo | Depende de | Estado | Aceite entregue | Evidência e testes |
| --- | --- | --- | --- | --- | --- | --- |
| F00-01 | P0 | Saguão e resgate diário | Carteiras e personagens existentes | Concluído | Listar personagens elegíveis e resgatar recompensas apenas em moeda, com deduplicação. | `098f1c2` a `47c1bd1`. API, SQL, concorrência e Chromium. |
| F00-02 | P0 | Publicação de fichas | Editor versionado | Concluído | Validar dependências, ciclos, constantes e padrões configurados. Só usar escolhas padrão visíveis. | Migrations `078`, `080`. Vitest, SQL e publicação no Chromium. |
| F01-01 | P1 | Expressões, recursos e progressão | F00-02 | Concluído | Comparações, condicionais, escolhas, saldos, capacidades e progressão funcionam nas fórmulas. Recursos versionados têm consumo, recuperação e máximos calculados. | `d1f2c0e`, `40e3a6f` a `08e23ba`, migrations `079`, `081`–`086`. Paridade TS/SQL e rollback. |
| F01-02 | P1 | Modificadores, condições e descanso | F01-01 | Concluído | Modificadores permanentes, efeitos manuais e em minutos, gatilhos por nível, saldo, atributo base e descanso, e recuperação de recursos ao descansar. | `fc65a3b` a `88bc32b`, migrations `087`–`094`. Vitest, SQL, concorrência e Chromium. |
| F03-01 | P1 | Ações, habilidades e dados | F01-01 | Concluído | Publicar ações versionadas com custo opcional. Resolver no servidor dados, modificadores fixos e por atributo, seleção, repetição e críticos. | `302bd99` a `e6792e0`, migrations `095`–`100`. API, SQL e Chromium. |
| F03-02 | P1 | Histórico e mesa de voz | F03-01 | Concluído | Histórico privado do jogador, páginas de 20 por horário e ID. Compartilhamento manual do resultado registrado, com participação e direito de escrita, uma vez por execução e mesa. | `24aa258`, `2b82083`, migrations `101`–`102`. SQL de privacidade, paginação e reenvio, API e Chromium. |
| F03-03 | P1 | Dificuldade, efeitos e usos | F03-01, F01-02 | Concluído | Dificuldade inclusiva pelo total. Condição de sucesso ou falha no executante e limite opcional de 1 a 100 usos por descanso. | `d664924`, `d09ed7b`, `727826b`, migrations `103`–`105`. SQL, API, editor, Chromium e concorrência. |

Na rolagem, o atributo efetivo é lido antes do débito e truncado em direção a zero. Cada dado elegível é repetido no máximo uma vez. A seleção usa os substitutos e os críticos usam os dados mantidos. Falhar na rolagem gasta o custo e o uso configurados. Saldo insuficiente, limite esgotado ou cálculo inválido rejeitam a operação. Fórmula inválida reverte as alterações. Condição ainda ativa conserva a duração. Reenvios repetem o resultado gravado, inclusive quando já houve novos gastos após o descanso inicial.

## Tarefas em aberto

Cada linha delimita um resultado verificável. **Parcial** indica base existente a preservar ou trabalho iniciado. **Pendente** indica entrega em aberto. Se um aceite exigir vários fluxos, trabalhe um fluxo por vez e registre os aceites parciais sob o mesmo ID. Bases descritas sem ID apontam para capacidades existentes a confirmar no módulo durante a preparação.

| ID | Pri. | Módulo | Depende de | Estado | Critério de aceite | Testes necessários |
| --- | --- | --- | --- | --- | --- | --- |
| F00-03 | P0 | Fichas e estabilidade | F00-02 | Pendente | Verificar criação, abertura de ficha vinculada, edição de respostas, publicação e restauração. Registrar lacunas por fluxo e corrigir os defeitos reproduzidos que ameacem uso ou preservação dos dados. | Regressões focadas e fluxo de ficha antiga no navegador. |
| F00-04 | P0 | Permissões SQL de loja | Base de loja e papéis | Pendente | Resolver o acesso a `store_products` nos casos `006_user_hierarchy` e `018_system_store_economy`, mantendo as fronteiras de autorização. | pgTAP dos dois arquivos e acessos permitidos/negados. |
| F00-05 | P0 | Eventos | Base de eventos | Pendente | Reconciliar a transição de evento em `029_lobby_creator_tools_integrity` com o fluxo autorizado. | pgTAP da transição e recusa de escrita indevida. |
| F00-06 | P0 | Mesa de voz | Base de voz e papéis | Pendente | Resolver o caso de criação de segunda mesa por moderador em `053_voice_system_lobby`. | pgTAP para moderador e papéis sem permissão. |
| F00-07 | P0 | Sanções e compras | Base de loja e sanções | Pendente | Resolver a precedência da sanção na compra de `059_system_administration`. | pgTAP com compra bloqueada e saldos preservados. |
| F00-08 | P0 | Orçamento de JavaScript | Build reproduzível | Pendente | Medir por rota e chunk e voltar ao teto agregado do gate. Medição histórica da base/entrega: 545.356/545.667 bytes gzip, teto de 500.000. | Build e orçamento comparáveis, regressão nas rotas afetadas. |
| F00-09 | P0 | Navegação de gerenciamento | Alterações locais de navegação | Parcial | Preservar rascunhos com e sem Navigation API. Cobrir hash sem índice, entradas duplicadas, voltar/avançar, saída de rota, permanecer, descarte e falha ao salvar. | Regressão de fallback e verificação em Chromium, Firefox e WebKit. |
| F01-03 | P1 | Gatilhos de ações | F01-02, F03-01 | Pendente | Resolver gatilhos configuráveis de ações pelas regras publicadas. | Paridade TS/SQL, rollback e deduplicação. |
| F01-04 | P1 | Eventos de regras | F01-02 | Pendente | Registrar eventos personalizados e resolver gatilhos e durações por eventos de jogo. | Contrato, SQL de disparo/expiração e reenvio. |
| F01-05 | P1 | Duração de condições | F01-02, F06-02 | Pendente | Expirar condições no turno ou rodada configurados. | SQL e E2E de avanço, expiração e reenvio. |
| F01-06 | P1 | Gatilhos de equipamentos | F01-02, F04-02 | Pendente | Integrar eventos de equipamento aos gatilhos configuráveis de condições. | Paridade TS/SQL, rollback e reenvio. |
| F02-01 | P1 | Permissões de ficha por campo | F00-02 | Pendente | Aplicar regras de leitura e escrita por campo no servidor para a versão vinculada ao personagem. | API/SQL com papéis, versões legadas e acesso negado. |
| F02-02 | P1 | Componentes do editor | F01-01, F02-01 | Pendente | Ampliar os componentes na definição versionada, com análise de impacto, publicação, histórico e restauração. | Vitest do editor, contratos e E2E de publicação/restauração. |
| F02-03 | P1 | Criação e ficha de jogo | F02-01 | Pendente | Separar apresentação e edição da criação e da ficha em jogo, preservando respostas e composições. | E2E com criação nova e ficha vinculada a versão antiga. |
| F03-04 | P1 | Alvos em ações | F03-01, F03-03, participação em mesa de voz | Pendente | Selecionar outro personagem ativo da mesma mesa. Validar participação, sistema, visibilidade e elegibilidade no servidor antes de qualquer débito. Gravar a identidade do alvo e preservá-la no reenvio. | UI/API/SQL para seleção e recusa fora da sessão, reenvio e concorrência com saída da mesa. |
| F03-05 | P1 | Concessões de habilidades | F03-01, F02-01 | Pendente | Definir habilidades reutilizáveis e conceder acesso a ações na versão correta, dentro do sistema. | API/SQL de concessão, revogação e isolamento. |
| F03-06 | P1 | Pré-requisitos de ações e habilidades | F03-03, F03-05 | Pendente | Verificar pré-requisitos antes de executar e debitar uma ação. | SQL e API de elegibilidade e ausência de débito na recusa. |
| F03-07 | P1 | Recargas de ações | F03-03 | Pendente | Executar recargas configuradas além do descanso. | SQL e API de recarga, reenvio e concorrência. |
| F04-01 | P1 | Slots de equipamento | Inventário, catálogo, estoque, loja e trocas existentes | Pendente | Configurar slots e validar compatibilidade dos itens com o inventário existente. | Contrato, SQL de elegibilidade e interface. |
| F04-02 | P1 | Equipar e desequipar | F04-01, F01-02 | Pendente | Atualizar ocupação e efeitos de equipamento atomicamente. | SQL de rollback e concorrência, E2E de equipar/desequipar. |
| F04-03 | P1 | Consumíveis e propriedades | F04-02, F03-01 | Pendente | Aplicar propriedades e consumíveis pelo motor de regras, com débito único. | SQL/API de efeitos, saldo, reenvio e rollback. |
| F05-01 | P1 | Escolhas de criação | F02-02, F02-03, F01-01 | Pendente | Integrar escolhas à ficha publicada e persistir respostas válidas sem alterar fichas existentes. | E2E de criação, API/SQL de compatibilidade e opções inválidas. |
| F05-02 | P1 | Marcos e concessões de progressão | F05-01, F03-05, F04-02 nos fluxos com equipamento | Pendente | Usar curvas e fontes de XP versionadas para marcos e escolhas, concedendo atributos, recursos e habilidades sem duplicatas. | E2E de progressão, SQL de integridade e reenvio. |
| F06-01 | P1 | Encontros e participantes | F03-04, F01-04, F01-02, salas e mesas existentes | Pendente | Criar encontros em salas ou mesas existentes, com participação autorizada e estado transacional. | API/SQL de isolamento e alterações concorrentes. |
| F06-02 | P1 | Combate, turnos e rodadas | F06-01 | Pendente | Avançar turnos e rodadas em regras configuráveis, integrados a ações e condições. | SQL de ordem e concorrência, E2E de rodada. |
| F07-01 | P2 | Biblioteca de NPCs e criaturas | F01-01 | Pendente | Definir NPCs e criaturas reutilizáveis por sistema, com visibilidade configurada. | API/SQL de acesso e isolamento. |
| F07-02 | P2 | Instâncias em encontros | F07-01, F06-01 | Pendente | Instanciar NPCs e criaturas em encontros, preservando a definição e a visibilidade. | E2E de encontro e SQL de independência da instância. |
| F08-01 | P2 | Carteiras e múltiplas moedas | Carteiras, moeda e histórico existentes | Pendente | Configurar moedas por sistema e preservar saldos e históricos anteriores. | Instalação e atualização, SQL de saldo, isolamento e concorrência. |
| F08-02 | P2 | Lojas configuráveis | F08-01, F00-04, F00-07 | Pendente | Configurar lojas com catálogo, estoque, moeda e compra coerentes com a contabilidade do sistema. | SQL de compra/sanção/rollback e E2E de loja. |
| F09-01 | P2 | Objetivos e progresso de missões | F01-04, F03-04, base de eventos | Pendente | Configurar objetivos, estados e permissões, com progresso a partir de ações e eventos elegíveis. | API/SQL de transições, isolamento e deduplicação, E2E. |
| F09-02 | P2 | Recompensas de missões | F09-01, planos de recompensas existentes | Pendente | Entregar recompensas ao concluir a missão aproveitando os planos existentes e creditando uma vez. | Concorrência SQL, rollback e histórico. |
| F10-01 | P2 | Salas e localidades | Salas, presença e permissões existentes | Parcial | Preservar administração, arquivo e restauração da base e oferecer vínculos com regras de visibilidade. | API/SQL de vínculos, acesso, arquivo e restauração. |
| F10-02 | P2 | Conteúdo de localidades | F10-01, F07-02, F08-02, F09-02, F06-01 | Pendente | Vincular NPCs, lojas, encontros e missões a localidades e sessões do mesmo sistema. Aplicar o vínculo de localidade aos objetivos, progresso e recompensas das missões quando configurado. | E2E de localidade com missão e SQL de elegibilidade e isolamento. |
| F11-01 | P2 | Templates e exportação | Definições versionadas dos módulos exportados | Pendente | Publicar templates e exportar definições versionadas com permissão e proteção dos dados de campanha. | Contratos, autorização e inspeção do conteúdo exportado. |
| F11-02 | P2 | Importação e referências | F11-01 | Pendente | Importar templates compatíveis e remapear referências de forma atômica. | Round-trip, referência ausente, compatibilidade e rollback. |
| F12-01 | P0 | Flags e dependências de módulos | Flags e papéis existentes, módulo da entrega | Parcial | Declarar e aplicar dependências e limites de cada módulo novo quando ativado ou desativado. | API/SQL da matriz de flags e módulos incompatíveis. |
| F12-02 | P0 | Administração e auditoria | Papéis, sanções e auditoria existentes, módulo da entrega | Parcial | Aplicar permissões administrativas, isolamento e trilha de auditoria a cada módulo novo. | SQL de papéis, sanções e auditoria. |
| VAL-01 | P0 | Validação da plataforma | Fluxos completos das fases 0–12 | Pendente | Jogar de ponta a ponta nos perfis tradicional, narrativo e autoral e concluir verificações estáticas, testes, navegador e auditoria. | Matriz dos três perfis, builds, gates, SQL e E2E. |
| VAL-02 | P0 | Banco remoto e restauração | Validação local dos fluxos, ambiente autorizado | Pendente | Confirmar políticas e execução em ambiente remoto e demonstrar restauração de registros. | Validação de RLS com identidades descartáveis e ensaio de recuperação autorizado. |
| VAL-03 | P0 | Continuidade e publicação | VAL-01, VAL-02, autorização de publicação | Pendente | Consolidar auditoria, evidências e documentação de retomada. Registrar verificação dos incrementos em produção quando publicados. | Revisão de rastreabilidade e verificação pós-publicação. |

As tarefas F12-01 e F12-02 são critérios de entrega por módulo, em paralelo à implementação de cada módulo novo.

## Preparação de F03-04

**Escopo.** Primeiro recorte com um alvo por execução e participação em uma mesa existente. Preserve ações sem alvo e dados legados. Aplicar efeitos no alvo, selecionar múltiplos alvos, criar encontros e ampliar a publicação no chat ficam fora deste recorte.

**Leitura mínima.** Use as linhas F03-04, F03-01 e F03-03, este checkpoint e os trechos de [testes](TESTING.md) sobre SQL, API e navegador. Consulte [arquitetura](ARCHITECTURE.md#mapa-por-domínio) para fronteiras e [design system](DESIGN_SYSTEM.md#peças-reutilizáveis) para o controle de seleção. No frontend, siga o [AGENTS local](../frontend/AGENTS.md).

**Condições para iniciar o piloto.** Após autorização de retomada, confirme a base funcional `727826b` e a migration `105`. Prepare PostgreSQL local descartável com pgTAP e duas conexões, sem Docker. Preserve as mudanças locais de navegação. Registre a janela inicial de [tokens](TESTING.md#registro-de-tokens). Use uma mesa permitida com dois personagens ativos e valide a presença e a saída pelo fluxo existente.

**Falhas de base.** Reaproveite os diagnósticos de F00-04 a F00-07. F00-06 (`053_voice_system_lobby`, segunda mesa por moderador) é o caso adjacente. Isole o piloto em uma mesa permitida. Se a falha impedir montar o cenário ou comprometer a autorização de entrada ou saída, reproduza apenas o caso relevante na base e registre o bloqueio. Qualquer falha nova ou agravada na execução, participação ou autorização impede o aceite do piloto. Consulte apenas as linhas de diagnóstico pelo nome do teste no [relatório de validação](validation-report.md).

| Camada | Arquivos e trechos |
| --- | --- |
| Ficha | [`character-sheet-actions.tsx`](../frontend/src/features/characters/character-sheet-actions.tsx) na execução, histórico e ID de reenvio. [`sheets.ts`](../frontend/src/api/sheets.ts) e [`voice.ts`](../frontend/src/api/voice.ts) nos clientes. Confira o contexto da mesa em [`voice-table-view.tsx`](../frontend/src/features/voice-lobby/voice-table-view.tsx). |
| API e contratos | [Rotas de ação](../backend/src/modules/character-sheets/character-action.routes.ts), [rotas de voz](../backend/src/modules/voice-lobby/voice-lobby.routes.ts), [tipos HTTP de fichas](../packages/contracts/src/http/sheets.ts) e [schemas de sistemas](../packages/contracts/src/game-systems.ts). O schema atual de solicitação também atende ao compartilhamento da rolagem. |
| Dados | [Migration 105](../database/migrations/105_character_action_uses.sql) na execução, deduplicação e bloqueio do personagem. [Migration 102](../database/migrations/102_share_character_action_rolls.sql) para a checagem de mesa e o bloqueio da sala. Siga a operação `leave` do [repositório de voz](../backend/src/modules/voice-lobby/voice-lobby.repository.ts) até o ramo vigente de `room_operation`. Consulte o [mapa](../database/migration-map.json) para migration canônica e espelho. |
| Evidência | [Testes de rotas de ficha](../backend/test/game-systems.routes.test.ts) e [voz](../backend/test/voice-lobby.routes.test.ts), [SQL dos usos](../supabase/tests/123_character_action_uses.test.sql) e [concorrência](../database/tests/character-resource-concurrency.mjs). Abra o primeiro cenário de [Playwright](../tests/e2e/system-management-phase3.spec.ts) e apenas os RPCs pertinentes do [provedor sintético](../tests/e2e/provider.mjs). |

**Decisões a verificar na implementação.** Confirme a fonte de presença e visibilidade da mesa e a ordem de bloqueio entre sala e personagem. Use participação e elegibilidade no momento da primeira execução. A autorização atual do executante continua obrigatória. O reenvio autorizado deve recuperar o alvo gravado mesmo após a saída dele, sem nova execução ou débito. Preserve o contrato de compartilhamento.

**Aceite verificável.** API e navegador cobrem seleção, ausência de candidatos e recusa por mesa, sistema, visibilidade ou personagem inelegível. SQL cobre versão legada, ação sem alvo e reenvio após a saída do alvo. Com duas conexões, force as duas ordens da corrida. Se a saída vencer, recuse sem débito, uso ou registro de execução. Se a execução vencer, comprove alvo gravado, débito único e saída concluída. Exercite reenvio concorrente e o último uso, com prazo de teste que acuse bloqueio sem resolução. Verifique atualização e instalação limpa, regenere contratos se os tipos HTTP mudarem e use apenas os testes pertinentes. O navegador sintético verifica a interface. A autorização transacional requer evidência SQL.

## Evidências e trabalho local preservado

- **Fechamento em 15/12.** 112 testes backend, 16 frontend e 3 cenários Chromium com provedor sintético passaram. Também passaram tipos do backend, build Next.js, 210 contratos HTTP, fronteira de imports, mapa de migrations e teste do mapa. PostgreSQL portátil validou a instalação completa, a atualização `104`→`105`, os arquivos SQL `123`, `122`, `121`, `113`, `112`, repetição de `123` após a atualização e o teste de concorrência de recursos.
- **Rodada ampla de 14/12.** 538 testes backend, 688 frontend, builds e 9 cenários Chromium passaram. O orçamento JS falhou e 74 de 79 arquivos SQL passaram. As cinco falhas SQL reproduzidas também na base estão em F00-04 a F00-07. Consulte [validação](validation-report.md), [progresso](development-progress.md) e [dívida técnica](technical-debt.md) para os detalhes históricos.
- **Árvore local.** Manifestos `backend/package.json` e `frontend/package.json` limitam o Vitest a dois workers. A frente de navegação inclui `use-management-navigation.ts`, `management-history-guard.ts`, `instrumentation-client.ts`, `management-navigation.test.tsx` e `management-navigation-fallback.spec.ts`. Preserve essas alterações ao retomar.
- **Inventário histórico.** Use `git diff --name-status 5725038..727826b` para listar o incremento e `git show 23a43da:docs/MASTER_PLAN_STATUS.md` para recuperar a evidência completa do fechamento.
- **Validação operacional em 15/12.** Com Vitest por arquivo, passaram 112 testes de backend (`sheet-resources`, `game-systems.routes`, `voice-lobby.routes`) e 10 de frontend (`sheet-model`). O comando de Playwright em [testes](TESTING.md), com `--list`, selecionou um cenário. Passaram o verificador e o teste do mapa de migrations. A conferência documental verificou links, IDs e ciclos explícitos. Os ajustes finais recuperaram o anexo, indexaram os aceites e prepararam o piloto com as evidências existentes. F03-04 segue pendente.
