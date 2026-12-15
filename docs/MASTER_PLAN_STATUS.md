# Bifrost RPG — estado do plano mestre

**Suspenso em 15/12/2026 após a estabilização do incremento de usos por descanso.** A branch local é `codex/bifrost-platform-evolution`. A base da avaliação foi `572503848570758b14f11e7b05232164b2e4b95a`. O último commit de funcionalidade é `727826b` e a última migration é `105_character_action_uses.sql`. Os testes deste fechamento usaram serviços locais e processos nativos no Windows, sem Docker. A publicação destes incrementos em produção segue pendente.

Este documento usa o plano original anexado, as evidências de validação já registradas e o Git. As fases abaixo são as do plano mestre. O checklist anterior de gerenciamento do sistema tem numeração própria.

## Objetivos originais

- Fazer do Bifrost uma plataforma universal para criar, gerenciar e jogar campanhas e sistemas de RPG sem programar regras específicas de cada jogo. A experiência com D&D 5e revisado serviu como referência funcional. O núcleo deve atender sistemas tradicionais, narrativos e autorais, manuais ou automatizados.
- Integrar fichas, atributos, fórmulas, recursos, ações, habilidades, dados, equipamentos, condições, progressão, combate, NPCs, missões, economia, localidades e templates. Cada sistema deve poder escolher os módulos que utiliza.
- Preservar personagens, respostas, configurações e dados existentes. Manter versionamento, compatibilidade, separação por sistema, autorização no servidor, persistência quando necessária e alterações atômicas com proteção contra duplicatas.
- Demonstrar a universalidade com fluxos jogáveis nos três perfis de sistema e fechar a entrega com verificações estáticas, testes, validação no navegador, auditoria final e documentação de retomada.

## Tarefas concluídas

| Entrega validada | Evidência no Git |
| --- | --- |
| Leitura e resgate diário no saguão, personagens elegíveis, recompensas só em moeda, validação de fórmulas e valores padrão visíveis. | `098f1c2` a `47c1bd1`, migrations `078`–`080` |
| Expressões condicionais, comparações, referências a escolhas, saldos e capacidades dos recursos e progressão. Recursos versionados com consumo, recuperação e máximos calculados. | `d1f2c0e`, `40e3a6f` a `08e23ba`, migrations `079`, `081`–`086` |
| Modificadores permanentes, condições manuais e temporizadas, gatilhos por nível, saldo, atributo base e descanso. Recuperação de recursos por descanso. | `fc65a3b` a `88bc32b`, migrations `087`–`094` |
| Ações versionadas com custo opcional, rolagem no servidor, modificador fixo e por atributo, maiores ou menores dados, repetição condicional e críticos. | `302bd99` a `e6792e0`, migrations `095`–`100` |
| Histórico privado paginado e compartilhamento manual da rolagem registrada na mesa de voz. | `24aa258`, `2b82083`, migrations `101`–`102` |
| Dificuldade inclusiva pelo total, condição de sucesso ou de falha aplicada ao executante e limite opcional de 1 a 100 usos por descanso. | `d664924`, `d09ed7b`, `727826b`, migrations `103`–`105` |

## Fases parciais e pendentes

| Fase do plano | Estado e escopo em aberto |
| --- | --- |
| 0 · Estabilidade e correções | **Parcial.** Correções de recompensas e fichas entregues. A revisão mais ampla de fichas, as falhas de base e o orçamento de JavaScript continuam abertos. |
| 1 · Motor de regras | **Parcial.** Expressões, recursos e condições já integrados. Faltam durações por turnos, rodadas e eventos de jogo, além de gatilhos ligados a ações, equipamentos e eventos personalizados. |
| 2 · Editor de fichas | **Parcial.** Rascunho, publicação, análise de impacto, histórico, restauração e configuração das regras entregues têm uma base funcional. Faltam permissões por campo no servidor, ampliação dos componentes e evolução da separação entre criação e ficha de jogo. |
| 3 · Ações, habilidades e dados | **Parcial.** Execução, rolagem, custo, condições próprias, histórico, compartilhamento e usos por descanso entregues. Faltam alvos, concessões reutilizáveis de habilidades, pré-requisitos e regras de recarga além do descanso. |
| 4 · Inventário e equipamentos | **Pendente na evolução.** Inventário, catálogo, estoque, loja e trocas são base existente. Faltam slots, equipar e desequipar com efeitos e integração de consumíveis e propriedades às regras. |
| 5 · Criação e progressão | **Parcial.** A criação por ficha e as curvas e fontes de XP versionadas já existem e alimentam fórmulas e gatilhos. Faltam escolhas e marcos com concessões de atributos, recursos e habilidades em um fluxo completo. |
| 6 · Combate | **Pendente.** Usar salas e mesas como contexto para encontros, participantes, turnos, rodadas e regras configuráveis. |
| 7 · NPCs e criaturas | **Pendente.** Criar biblioteca, instâncias, visibilidade e integração com encontros. |
| 8 · Economia e lojas | **Pendente na evolução.** Preservar carteira, moeda e histórico existentes ao acrescentar múltiplas moedas e lojas configuráveis. |
| 9 · Missões | **Pendente na evolução.** Reaproveitar eventos e recompensas para objetivos, progresso, estados e entregas de missões. |
| 10 · Localidades | **Pendente na evolução.** Reaproveitar salas, presença e permissões para vincular NPCs, lojas, encontros e missões. |
| 11 · Biblioteca e compartilhamento | **Pendente.** Criar templates, importação, exportação e remapeamento de referências com proteção dos dados de campanha. |
| 12 · Administração e módulos | **Parcial e transversal.** Flags, papéis, sanções e auditoria existentes são a base. Os próximos módulos ainda precisam de dependências, permissões administrativas e caminhos de auditoria próprios. |
| Validação final | **Pendente.** Falta validar a matriz tradicional, narrativa e autoral de ponta a ponta e concluir a auditoria final do plano. |

## Decisões técnicas

- O monorepo mantém Next.js e React no frontend, Fastify no backend, contratos compartilhados em TypeScript e Zod, e persistência PostgreSQL/Supabase. O editor usa verificações locais e o servidor reaplica as validações de publicação e execução.
- O personagem usa a versão da ficha à qual foi vinculado. Mudanças no rascunho, publicação e restauração seguem o fluxo versionado e a análise de impacto existentes.
- O servidor resolve dados, dificuldade e condições. O atributo efetivo é lido antes do débito e truncado em direção a zero. Cada dado elegível pode ser repetido uma vez. A seleção usa os substitutos, e os críticos usam os dados mantidos. A dificuldade compara o total final e aceita igualdade como sucesso.
- Ações e descansos usam identificadores de solicitação e registros persistentes. O bloqueio por personagem serializa consumo de recurso, usos e descanso. Fórmula inválida desfaz as alterações da operação. Condição ainda ativa conserva sua duração.
- A falha da rolagem é uma execução válida e consome o custo e o uso configurados. Falta de saldo, limite esgotado ou cálculo inválido rejeitam a operação. Um reenvio de descanso recupera a resposta original e preserva os usos gastos depois do descanso inicial.
- O histórico de ações é restrito ao jogador do personagem. A paginação de 20 itens usa horário e identificador da execução. O compartilhamento na mesa de voz é manual, verifica participação e permissão de escrita e usa a rolagem registrada. Há uma publicação por execução e mesa.
- Migrations são incrementais, com espelho em `supabase/migrations/` e hash em `database/migration-map.json`. Alterações de tipos HTTP exigem regenerar `packages/contracts/src/http-schemas.ts`.

## Testes realizados e resultados

### Fechamento em 15/12/2026

| Verificação | Resultado |
| --- | --- |
| Backend Vitest | **112 passaram** em `test/sheet-resources.test.ts`, `test/game-systems.routes.test.ts` e `test/sheet-effects.test.ts`. |
| Frontend Vitest | **16 passaram** em `test/professional-sheet-builder.test.tsx`, `src/features/system-creation/sheet-model.test.ts` e `test/character-home-page.test.ts`. |
| Tipos, contratos e build | TypeScript do backend, build webpack do Next.js, checagem de **210 contratos HTTP**, checagem dos imports do cliente, mapa e teste do mapa de migrations passaram. |
| Chromium local | **3 passaram** em `tests/e2e/system-management-phase3.spec.ts`. Os cenários cobriram publicação e execução de ações, consumo e recuperação de usos, repetição sem duplicatas, ativação por atributo e descanso com perda de resposta. O navegador usou o provedor sintético. |
| PostgreSQL portátil | A instalação completa e a atualização de `104` para `105` passaram. Os **5 arquivos SQL focados** foram `123`, `122`, `121`, `113` e `112` em `supabase/tests/`. A repetição após a atualização executou também a regressão `123`. |
| Concorrência | `database/tests/character-resource-concurrency.mjs` passou. Duas solicitações distintas pelo último uso produziram uma execução e uma recusa. Reenvios da mesma execução e do mesmo descanso preservaram os resultados. |

### Evidências históricas e sua validade

- A execução ampla anterior passou com 538 testes de backend e 688 de frontend, build das aplicações e 9 cenários Chromium. A etapa de orçamento de JavaScript de `npm run quality` falhou. Esses números são da rodada de estabilidade de 14/12 registrada em `docs/validation-report.md`. O fechamento atual usou a bateria focada acima.
- A suíte SQL histórica passou em 74 de 79 arquivos. Os cinco diagnósticos que também aparecem na base estão listados abaixo. Os incrementos posteriores verificaram migrations e regressões relevantes em bancos descartáveis.
- O runner nativo é `database/tests/run-portable-postgres.mjs`. Usa PostgreSQL portátil em `127.0.0.1:55439`, `RPG_TEST_PG_MODULE` apontando para o cliente `pg` local e `RPG_TEST_DATABASE` para um banco descartável. O runner Chromium local é `.test-tools/bifrost-native-e2e.mjs`, quando a instalação de ferramentas de teste da máquina já está disponível.

## Bugs conhecidos e pendências técnicas

- O orçamento anterior de JavaScript gzip estava acima de 500.000 bytes. Foram medidos 545.356 bytes na base e 545.667 bytes na entrega daquela rodada. A análise por rota e por chunk está pendente e os valores atuais ainda precisam ser medidos.
- As falhas SQL de base `006_user_hierarchy` e `018_system_store_economy` envolvem acesso direto a `store_products`. A falha `029_lobby_creator_tools_integrity` envolve atualização direta de evento. As outras duas são `053_voice_system_lobby` na criação de outra mesa por moderador e `059_system_administration` na precedência de sanção em uma compra.
- O interpretador ainda tem implementações em TypeScript e PostgreSQL. Extensões precisam de equivalência entre os dois, limites numéricos, validação de referências e cobertura de rollback.
- Na frente anterior de gerenciamento, a proteção de rascunhos sem Navigation API tem mudanças locais. O registro anterior identifica entradas por hash nativo sem índice e possíveis índices duplicados. A revisão e a validação completa dessa frente, inclusive Firefox e WebKit, continuam pendentes. A simulação em Chromium tem cobertura própria.
- A verificação de banco remoto, produção, restauração de registros reais e a validação de todos os perfis de RPG continuam pendentes. A última validação local focada passou.

## Dependências e retomada

- A definição versionada e o motor de regras sustentam fichas, ações, condições, recursos e progressão. Os módulos devem referenciar a publicação correta ao ler fichas antigas.
- Alvos e habilidades dependem da execução autorizada e do isolamento por sistema. Equipamentos, consumíveis e concessões dependem do mesmo motor de condições e recursos.
- Combate depende de ações, alvos, condições e contexto de sessão. Turnos e rodadas dão base às durações correspondentes. NPCs e criaturas dependem desse contexto para participar de encontros.
- Economia e lojas dependem dos saldos e históricos existentes. Missões dependem de eventos, progresso e recompensas. Localidades integram sessões, encontros e comerciantes. Templates dependem de contratos versionados, permissões e remapeamento de referências.
- **Próxima tarefa após autorização para retomar:** implementar a seleção de um alvo para ações na Fase 3, começando por outro personagem ativo participante da mesma mesa. Validar no servidor participação, sistema, visibilidade e elegibilidade antes de qualquer débito. Definir a identidade do alvo no registro da execução para que o reenvio preserve o alvo original. Cobrir seleção, recusa de alvo fora da sessão e concorrência com a saída da mesa. A tarefa permanece em aberto.

## Arquivos criados e modificados

O inventário de código abaixo cobre `5725038..727826b`. Inclui migrations canônicas e espelhadas, contratos gerados, backend, frontend e testes. A mudança atual mais importante está em `database/migrations/105_character_action_uses.sql`, nas rotas de ação e descanso em `backend/src/modules/character-sheets/` e na ficha e no editor em `frontend/src/features/`.

### Arquivos locais preservados fora dos commits de funcionalidade

| Situação | Caminhos |
| --- | --- |
| Modificados antes desta evolução | `backend/package.json`, `frontend/package.json`, `frontend/src/features/system-management/use-management-navigation.ts`, `frontend/test/management-navigation.test.tsx` |
| Criados localmente na frente anterior de navegação | `frontend/instrumentation-client.ts`, `frontend/src/features/system-management/management-history-guard.ts`, `tests/e2e/management-navigation-fallback.spec.ts` |
| Rascunhos locais de acompanhamento, atualizados ao longo dos incrementos | `docs/development-progress.md`, `docs/development-roadmap.md`, `docs/technical-debt.md`, `docs/validation-report.md` |
| Relatório criado no fechamento | `docs/MASTER_PLAN_STATUS.md` |

Os dois `package.json` locais limitam o Vitest a dois workers. O hook de navegação modificado importa a proteção de histórico local, então preserve esses arquivos em conjunto ao retomar aquela frente. A lista abaixo é reprodutível com `git diff --name-status 5725038..727826b`.

### Inventário dos commits de funcionalidade

104 arquivos criados e 38 modificados. A indica arquivo criado e M indica arquivo modificado.

```text
A	backend/src/modules/character-sheets/character-action.routes.ts
A	backend/src/modules/character-sheets/character-base-attributes.routes.ts
A	backend/src/modules/character-sheets/character-effects.routes.ts
A	backend/src/modules/character-sheets/character-rest.routes.ts
M	backend/src/modules/character-sheets/character-sheets.routes.ts
M	backend/src/modules/daily-login/daily-login.repository.ts
M	backend/src/modules/daily-login/daily-login.routes.ts
M	backend/src/modules/game-systems/game-systems.http-schema.ts
M	backend/src/modules/game-systems/game-systems.repository.ts
M	backend/src/modules/voice-lobby/voice-lobby.routes.ts
M	backend/test/daily-login.routes.test.ts
M	backend/test/game-systems.routes.test.ts
M	backend/test/game-systems.schema.test.ts
A	backend/test/sheet-effects.test.ts
M	backend/test/sheet-expressions.test.ts
A	backend/test/sheet-modifiers.test.ts
A	backend/test/sheet-progression-expressions.test.ts
A	backend/test/sheet-resources.test.ts
M	backend/test/voice-lobby.routes.test.ts
M	database/migration-map.json
A	database/migrations/078_sheet_formula_dependencies.sql
A	database/migrations/079_conditional_sheet_expressions.sql
A	database/migrations/080_visible_sheet_choice_defaults.sql
A	database/migrations/081_sheet_selection_expressions.sql
A	database/migrations/082_character_resources.sql
A	database/migrations/083_character_resource_capacity.sql
A	database/migrations/084_character_resource_actions.sql
A	database/migrations/085_sheet_resource_references.sql
A	database/migrations/086_sheet_progression_references.sql
A	database/migrations/087_sheet_modifiers.sql
A	database/migrations/088_sheet_manual_effects.sql
A	database/migrations/089_timed_sheet_effects.sql
A	database/migrations/090_level_up_effect_triggers.sql
A	database/migrations/091_resource_threshold_effect_triggers.sql
A	database/migrations/092_attribute_threshold_effect_triggers.sql
A	database/migrations/093_sheet_rest_triggers.sql
A	database/migrations/094_rest_resource_recovery.sql
A	database/migrations/095_character_sheet_actions.sql
A	database/migrations/096_character_action_dice.sql
A	database/migrations/097_character_action_roll_attributes.sql
A	database/migrations/098_character_action_keep_dice.sql
A	database/migrations/099_character_action_rerolls.sql
A	database/migrations/100_character_action_criticals.sql
A	database/migrations/101_character_action_history.sql
A	database/migrations/102_share_character_action_rolls.sql
A	database/migrations/103_character_action_difficulty.sql
A	database/migrations/104_character_action_outcome_effects.sql
A	database/migrations/105_character_action_uses.sql
A	database/tests/character-resource-concurrency.mjs
A	database/tests/daily-login-concurrency.mjs
M	database/tests/run-portable-postgres.mjs
A	database/tests/sheet-choice-defaults.sql
A	database/tests/sheet-conditional-expressions.sql
A	database/tests/sheet-formula-dependencies.sql
M	frontend/src/api/sheets.ts
M	frontend/src/api/voice.ts
M	frontend/src/features/character-sheet/conditions.test.ts
M	frontend/src/features/character-sheet/expressions.ts
A	frontend/src/features/characters/character-base-attribute-editor.tsx
A	frontend/src/features/characters/character-effect-panel.tsx
M	frontend/src/features/characters/character-home-page.tsx
M	frontend/src/features/characters/character-record.tsx
A	frontend/src/features/characters/character-resource-panel.tsx
A	frontend/src/features/characters/character-rest-action.tsx
A	frontend/src/features/characters/character-sheet-actions.tsx
M	frontend/src/features/daily-login/daily-login-card.tsx
M	frontend/src/features/daily-login/daily-login-popup.tsx
M	frontend/src/features/system-creation/professional-sheet-builder.tsx
A	frontend/src/features/system-creation/sheet-action-editor.tsx
A	frontend/src/features/system-creation/sheet-effect-editor.tsx
A	frontend/src/features/system-creation/sheet-formula-input.tsx
M	frontend/src/features/system-creation/sheet-model.ts
A	frontend/src/features/system-creation/sheet-modifier-editor.tsx
A	frontend/src/features/system-creation/sheet-resource-editor.tsx
M	frontend/src/features/system-management/administrative-people.tsx
M	frontend/src/features/voice-lobby/voice-system-home.tsx
M	frontend/src/features/voice-lobby/voice-table-view.tsx
M	frontend/test/daily-login-render.test.ts
M	packages/contracts/src/game-systems.ts
M	packages/contracts/src/http-schemas.ts
M	packages/contracts/src/http/characters.ts
M	packages/contracts/src/http/sheets.ts
M	packages/contracts/src/http/voice.ts
M	packages/contracts/src/sheet-expression-json-schema.ts
M	packages/contracts/src/sheet-expressions.ts
M	packages/contracts/src/voice-lobby.ts
A	supabase/migrations/20261214120000_sheet_formula_dependencies.sql
A	supabase/migrations/20261214120100_conditional_sheet_expressions.sql
A	supabase/migrations/20261214120200_visible_sheet_choice_defaults.sql
A	supabase/migrations/20261214120300_sheet_selection_expressions.sql
A	supabase/migrations/20261214120400_character_resources.sql
A	supabase/migrations/20261214120500_character_resource_capacity.sql
A	supabase/migrations/20261214120600_character_resource_actions.sql
A	supabase/migrations/20261214120700_sheet_resource_references.sql
A	supabase/migrations/20261214120800_sheet_progression_references.sql
A	supabase/migrations/20261214120900_sheet_modifiers.sql
A	supabase/migrations/20261214121000_sheet_manual_effects.sql
A	supabase/migrations/20261214121100_timed_sheet_effects.sql
A	supabase/migrations/20261214121200_level_up_effect_triggers.sql
A	supabase/migrations/20261214121300_resource_threshold_effect_triggers.sql
A	supabase/migrations/20261214121400_attribute_threshold_effect_triggers.sql
A	supabase/migrations/20261214121500_sheet_rest_triggers.sql
A	supabase/migrations/20261214121600_rest_resource_recovery.sql
A	supabase/migrations/20261215120000_character_sheet_actions.sql
A	supabase/migrations/20261215120100_character_action_dice.sql
A	supabase/migrations/20261215120200_character_action_roll_attributes.sql
A	supabase/migrations/20261215120300_character_action_keep_dice.sql
A	supabase/migrations/20261215120400_character_action_rerolls.sql
A	supabase/migrations/20261215120500_character_action_criticals.sql
A	supabase/migrations/20261215120600_character_action_history.sql
A	supabase/migrations/20261215120700_share_character_action_rolls.sql
A	supabase/migrations/20261215120800_character_action_difficulty.sql
A	supabase/migrations/20261215120900_character_action_outcome_effects.sql
A	supabase/migrations/20261215121000_character_action_uses.sql
M	supabase/tests/008_daily_login_popup.test.sql
A	supabase/tests/100_sheet_selection_expressions.test.sql
A	supabase/tests/101_character_resources.test.sql
A	supabase/tests/102_character_resource_capacity.test.sql
A	supabase/tests/103_character_resource_actions.test.sql
A	supabase/tests/104_sheet_resource_references.test.sql
A	supabase/tests/105_sheet_progression_references.test.sql
A	supabase/tests/106_sheet_modifiers.test.sql
A	supabase/tests/107_sheet_manual_effects.test.sql
A	supabase/tests/108_timed_sheet_effects.test.sql
A	supabase/tests/109_level_up_effect_triggers.test.sql
A	supabase/tests/110_resource_threshold_effect_triggers.test.sql
A	supabase/tests/111_attribute_threshold_effect_triggers.test.sql
A	supabase/tests/112_sheet_rest_triggers.test.sql
A	supabase/tests/113_rest_resource_recovery.test.sql
A	supabase/tests/114_character_sheet_actions.test.sql
A	supabase/tests/115_character_action_dice.test.sql
A	supabase/tests/116_character_action_roll_attributes.test.sql
A	supabase/tests/117_character_action_keep_dice.test.sql
A	supabase/tests/118_character_action_rerolls.test.sql
A	supabase/tests/119_character_action_criticals.test.sql
A	supabase/tests/120_character_action_history.test.sql
A	supabase/tests/121_share_character_action_rolls.test.sql
A	supabase/tests/122_character_action_outcome_effects.test.sql
A	supabase/tests/123_character_action_uses.test.sql
A	tests/e2e/daily-login.spec.ts
M	tests/e2e/provider.mjs
M	tests/e2e/system-management-phase3.spec.ts
```
