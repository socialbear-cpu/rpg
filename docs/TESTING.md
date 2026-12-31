# Validação do Bifrost RPG

Execute da raiz com Node.js 24+, dependências do workspace disponíveis e ferramentas locais já preparadas. Comece pelo arquivo que cobre o comportamento alterado. Amplie para tipos, contratos, banco ou navegador conforme as fronteiras da tarefa.

| Escopo | Comando |
| --- | --- |
| Backend, rotas de ficha | `npm test -w @rpg/backend -- test/game-systems.routes.test.ts` |
| Frontend, modelo da ficha | `npm test -w @rpg/frontend -- src/features/system-creation/sheet-model.test.ts` |
| Tipos por workspace | `npm run typecheck -w @rpg/backend` ou `npm run typecheck -w @rpg/frontend` |
| Contratos HTTP e imports | `npm run contracts:generate` quando os tipos HTTP mudarem. Confira com `npm run contracts:check` e `node scripts/quality/check-client-contracts.mjs`. |
| Mapa de migrations | `node database/verify-migrations.mjs` e `node --test database/tests/migration-map.test.mjs` |
| SQL focado | `node database/tests/run-portable-postgres.mjs supabase/tests/123_character_action_uses.test.sql` |
| Concorrência de ações e descanso | `node database/tests/character-resource-concurrency.mjs` em banco local descartável preparado para o teste. |
| Chromium, cenário de ações | `npm run test:e2e -- tests/e2e/system-management-phase3.spec.ts -g "publishes character actions"` |
| Chromium, [matriz das rotas da P1](P1_COVERAGE.md) | `npm run test:e2e -- tests/e2e/p1-continuity.spec.ts -g "P1 rotas"`. Com dados sintéticos, use `P1_CAPTURE=1` no ambiente do teste para gravar capturas em `.test-tools/p1-coverage-final/` e linhas `P1_ROUTE` no log. |
| Chromium, equivalência do Códice | `npm run test:e2e -- tests/e2e/codex-paths.spec.ts` cobre os cinco pares de caminhos da ORG-05, busca, papéis e rascunhos. |
| Chromium, primeira campanha | `npm run test:e2e -- tests/e2e/first-campaign.spec.ts` cobre cadastro sintético, notificações, perfil de terceiro e links legais. |
| Chromium, saguão e teclado | `npm run test:e2e -- tests/e2e/p1-continuity.spec.ts -g "ORG-09"`. Defina `ORG09_CAPTURE` com o nome da pasta dentro de `.test-tools` para gravar o painel e o saguão normal, ampliado e em voz nas cinco larguras. |
| Chromium, módulos | `npm run test:e2e -- tests/e2e/gameplay-modules.spec.ts tests/e2e/system-management-phase5.spec.ts`. Regras locais em `frontend/test/system-modules.test.tsx`, rotas em `backend/test/system-modules.routes.test.ts`. |
| Chromium, navegação e rascunhos de gestão | `npm run test:e2e -- tests/e2e/system-management.spec.ts -g "ORG-09 management anchors"` cobre histórico e formulários. `npm run test:e2e -- tests/e2e/management-navigation-fallback.spec.ts tests/e2e/system-templates.spec.ts` cobre saída, recuperação e conflito de revisões. |
| Chromium, publicação e uso de fichas | `npm run test:e2e -- tests/e2e/system-management-phase3.spec.ts -g "publishes a modifier formula"` compara a prévia inicial, o rascunho reaberto e a ficha após publicação local. Para repetir os 15 cenários, use `npm run test:e2e -- -g "ORG-09 protects private\|publishes field permissions\|applies a published maximum formula\|publishes resource threshold\|builds and publishes a formula\|previews a conditional formula\|publishes a modifier formula\|publishes character actions\|edits a character on its linked sheet\|publishes composed sheet controls\|uses published sheet views\|removing a used field\|P1 isolation\|applies a creation template\|guides missing sheet dependencies"`. |
| Chromium, opções e regras de criação | `npm run test:e2e -- tests/e2e/system-management-phase3.spec.ts -g "guides missing sheet dependencies"` para o fluxo móvel. Filtros adicionais em `options-mobile.log`. Testes unitários em `sheet-option-commands.test.ts` e `sheet-rules.test.ts`. |
| Chromium, painel e editor de fichas | `npm run test:e2e -- tests/e2e/dashboard.spec.ts tests/e2e/system-management-phase3.spec.ts -g "ORG-09"`. Defina `ORG09_NATIVE_ZOOM=1` para o painel. Testes do editor em 360 px. |
| Chromium, Termos e Privacidade | `npm run test:e2e -- tests/e2e/legal-navigation.spec.ts`. Use `ORG09_NATIVE_ZOOM=1` para zoom nativo. Cada linha `ORG09_LEGAL` informa rota, largura, fator de zoom e número de destinos. |
| Chromium, conversas e zoom | `npm run test:e2e -- tests/e2e/p1-continuity.spec.ts -g "ORG-09 conversas"` ou use o filtro `"ORG-09 painéis"`. Com `ORG09_NATIVE_ZOOM=1`, o Chromium completo aplica zoom de 200% e 400% em perfil temporário com extensão local. Por padrão usa área equivalente. `ORG09_ICON` registra o contraste estimado dos ícones em 100%. |
| Chromium, ficha, inventário e loja | `npm run test:e2e -- tests/e2e/p1-continuity.spec.ts -g "ORG-09 painéis"`. Use `ORG09_CAPTURE` para as capturas. As linhas `ORG09_CONTRAST` registram o cenário, a quantidade de amostras, a menor razão e eventuais falhas. `ORG09_FOCUS` mede o contorno no centro de cada lado (topo, direita, base e esquerda), contra o espaço entre o controle e o contorno. Mínimo de 3:1 em cada ponto. `ORG09_ICON` inclui atualização em erro e abas focadas a 100%. |
| Chromium, continuidade da P1 | `npm run test:e2e -- tests/e2e/p1-continuity.spec.ts` |
| Chromium, encontro com duas contas | `npm run test:e2e -- tests/e2e/p1-continuity.spec.ts -g "ORG-11 encontro"` em Chat e Mesa. O provedor local simula um minuto de recarga em seis segundos. |
| Build, orçamento e entrega ampla | `npm run build` e `npm run perf:build`. Para mudanças amplas ou entrega, `npm run quality` agrega contratos, tipos, Vitest, mapa, build e orçamento. E2E e regressões SQL são executados separadamente. |
| Documentação | `git diff --check` para arquivos rastreados, com revisão de links, caminhos, comandos e espaços também nos novos arquivos. |

Em PowerShell, use `npm.cmd` se a política local bloquear o shim `npm.ps1`. Passe ao Vitest um caminho relativo ao workspace e, se necessário, acrescente `-t "título do teste"`. Agrupe os arquivos pertinentes em uma chamada por workspace para reaproveitar o build de contratos do `pretest`. Execute as duas chamadas em sequência por causa do diretório de build compartilhado. Acrescente `--list` ao comando Playwright para conferir a seleção antes de iniciar os serviços.

Para guardar um log local no PowerShell, redirecione a saída com `*> $logPath` e capture `$testExitCode = $LASTEXITCODE` logo após o comando. Leia primeiro as linhas da falha ou o resumo. Registre também o caminho do log.

## Critérios e ambiente

- **API e dados.** Cubra o fluxo válido, entradas inválidas, compatibilidade, autorização e isolamento entre sistemas quando pertinentes. Em mutações transacionais, verifique instalação limpa e atualização, rollback, reenvio e concorrência. Para fórmulas, teste as implementações TypeScript e SQL.
- **PostgreSQL portátil.** O [runner](../database/tests/run-portable-postgres.mjs) exige um servidor local em `127.0.0.1:55439` e `RPG_TEST_PG_MODULE` apontando para o cliente `pg` local. Use um nome descartável aceito pelo runner, como `rpg_phase3_tests_f0304`, em `RPG_TEST_DATABASE`. O argumento `setup` inicializa um banco novo. Na execução de testes, passe só os caminhos SQL desejados e disponibilize a extensão pgTAP para os arquivos que a exigem. Consulte o [ambiente do fechamento](validation-report.md#14122026--evolução-universal-do-bifrost) se precisar reproduzi-lo.
- **Navegador.** A [configuração Playwright](../playwright.config.ts) usa Chromium e provedor sintético local nas portas 41900/41901. O runner `.test-tools/bifrost-native-e2e.mjs` depende das ferramentas locais daquela máquina. Registre os motores executados. Validação de RLS remota, produção e restauração real requer ambiente e evidência próprios.
- **Interface.** Verifique a interação crítica, teclado e foco, responsividade e estados assíncronos afetados. Use o [design system](DESIGN_SYSTEM.md) como referência.
- **Orçamento.** Limites agregados de artefatos gzip de 500.000 bytes de JS e 80.000 de CSS. Registre resultado, falhas de base e limites da evidência no [plano mestre](MASTER_PLAN_STATUS.md). O [guia dos gates](../scripts/quality/README.md) detalha a infraestrutura.

## Verificações automatizáveis

Use os scripts de contratos, migrations e orçamento e o [workflow existente](../.github/workflows/quality.yml) para verificações determinísticas. Para os guias operacionais, a checagem de links locais, IDs duplicados, referências a IDs inexistentes e ciclos do plano também pode ser executada por script. Use tamanho de documentos e contagem de testes selecionados para detectar carregamento excessivo antes de abrir arquivos ou disparar suítes.

## Registro de tokens

1. Ao iniciar uma tarefa, anote seu ID e a janela de medição. Use o contador da tarefa, se o agente o oferecer. Se houver somente contador acumulado da sessão, anote o valor inicial e final da janela exclusiva da tarefa e use a diferença. Em retomadas, some apenas janelas medidas e sem sobreposição.
2. Ao pausar ou concluir, registre no checkpoint ou no progresso da tarefa a fonte da métrica e os campos disponíveis. Use `medido` para valores fornecidos pelo agente e informe entrada, saída, total e cache quando expostos. Preserve a definição da fonte para evitar dupla contagem de cache ou raciocínio. Se só houver uma métrica conjunta para várias tarefas, registre o consumo individual como `indisponível`.
3. Registre separadamente `estimado` para o contexto textual. Indique os trechos e o método, como caracteres normalizados ÷ 4, com arredondamento para cima. Essa estimativa cobre os trechos contados. O total real permanece `indisponível` quando a telemetria não é fornecida.

Formato no registro da tarefa: `ID | janela | fonte | medido (entrada/saída/total/cache disponíveis) ou indisponível | estimado (trechos e método, se usado)`.
