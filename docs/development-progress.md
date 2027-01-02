# Progresso de desenvolvimento

Histórico cronológico das entregas e frentes em andamento na data de cada registro. Consulte o [relatório de validação](validation-report.md) para resultados detalhados.

## PER-11 · Publicação da seleção minimalista

Entrega consolidada em `main`, base `cc3d8ac`. Simples, sem autocorreções. Inclui os arquivos e testes descritos em PER-07 a PER-10, sem os artefatos locais de work/. `git diff --check` saiu com 0. Sem bloqueios. Verificação final por comparação do SHA de HEAD com origin/main após o push.

## PER-10 · Seleção minimalista

Concluída localmente em `main`, base `cc3d8ac`, sobre PER-09. Simples, 1 de 5 autocorreções. Em frontend/src/features, characters/{character-gallery.tsx,character-entry.tsx,character-creation-requests.tsx,characters.css}, shell/page-navigation.tsx e social/invite-friend-control.tsx usam atalhos centralizados com nomes acessíveis e sem moldura na seleção. Removidas frases decorativas da seleção. Teste em frontend/test/character-entry-render.test.ts.

`node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 character-gallery-empty character-entry-render friends-render app-header-render` (54 testes) e `npm.cmd run test:e2e -- --config work/essencial.config.ts --reporter=list` (nove larguras, work/essencial.log) saíram com 0. `git diff --check` saiu com 1 por finais de linha mistos e 0 após normalização. Sem bloqueios. Pronta para revisão local.

## PER-09 · Espaçamento na seleção

Concluída localmente em `main`, base `cc3d8ac`, sobre PER-08. Simples, 1 de 5 autocorreções. Em frontend/src/features/characters/characters.css, ações centralizadas em uma linha, rótulos a partir de 740 px, título responsivo e botão de criação próximo da paginação.

`node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 character-gallery-empty character-entry-render` (48 testes), `npm.cmd run test:e2e -- --config work/espaco.config.ts --reporter=list` (work/espaco.log e work/espaco-final.log, nove larguras de 320 a 1440 px na rodada final) e `git diff --check` saíram com 0. Sem bloqueios. Pronta para revisão local.

## PER-08 · Símbolos rúnicos na seleção

Concluída localmente em `main`, base `cc3d8ac`, sobre PER-07. Simples, 1 de 5 autocorreções para manter os controles em uma linha. Em frontend/public/images/ui-icons.svg e frontend/src/features/{shell/ui-icon.tsx,characters/character-creation-requests.tsx,characters/character-entry.tsx,characters/characters.css,social/invite-friend-control.tsx}, símbolos angulares, divisor prateado e moldura no convite.

`node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 character-gallery-empty character-entry-render friends-render app-header-render` (54 testes), `npm.cmd run test:e2e -- --config work/sigilos.config.ts --reporter=list` (work/sigilos.log e work/sigilos-final.log, 320, 390, 801, 851 e 1200 px na rodada final) e `git diff --check` saíram com 0. Sem bloqueios. Pronta para revisão local.

## PER-07 · Ações da seleção de personagens

Concluída localmente em `main`, base `cc3d8ac`. Intermediária, 1 de 8 autocorreções para alinhar o painel ao acionador. Em frontend/src/features, characters/{character-creation-requests.tsx,character-entry.tsx,characters.css} e social/invite-friend-control.tsx alinham as ações, compactam os rótulos em telas estreitas e abrem pedidos sem deslocar a seleção. Cobertura de teclado em tests/e2e/p1-continuity.spec.ts.

- `node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 character-gallery-empty character-entry-render friends-render app-header-render` saiu com 0 (54 testes).
- `npm.cmd run test:e2e -- --config work/acoes.config.ts --reporter=list` saiu com 0 em ambas as rodadas (work/acoes.log e work/acoes-final.log). Verificação em 320, 390, 801 e 1200 px.
- `npm.cmd run test:e2e -- --config work/acoes-p1.config.ts --grep 'lobby roles refresh' --reporter=list` (work/acoes-p1.log) e `git diff --check` saíram com 0. Sem bloqueios. Pronta para revisão local.

## PER-06 · Publicação da galeria

Preparação concluída em `main`, base `eb5699a` confirmada em origin/main. Tarefa simples. Entrega conjunta de PER-03 a PER-05 com os arquivos e verificações registrados abaixo. Capturas e scripts de work/ ficam locais. A consulta inicial ao GitHub falhou por DNS (128) e passou com acesso à rede (0). Sem bloqueios. Próximo passo é enviar o commit e conferir o SHA remoto.

## PER-05 · Setas minimalistas

Concluída localmente em `main`, base `eb5699a`. Simples, 0 de 5 autocorreções. Em frontend/src/features/characters/{character-gallery.tsx,characters.css}, simplifiquei os controles das duas galerias para uma seta prata e um losango, mantendo 48 px de toque.

`node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 character-gallery-empty character-entry-render dashboard-characters` (50 testes), `npm.cmd run test:e2e -- --config work/minimal.config.ts --reporter=list` (sete larguras e seleção no RPG, work/minimal.log e work/minimal-*.png) e `git diff --check` saíram com 0. Sem bloqueios. Pronta para revisão local.

## PER-04 · Setas rúnicas dos personagens

Concluída localmente em `main`, base `eb5699a`. Simples, 2 de 5 tentativas de verificação adicional. Em frontend/src/features/characters/{character-gallery.tsx,characters.css}, as duas galerias usam um SVG angular com moldura prata, setas duplas e área de toque de 48 px.

- `node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 character-gallery-empty character-entry-render dashboard-characters` e `git diff --check` saíram com 0 (50 testes).
- `npm.cmd run test:e2e -- --config work/runas.config.ts --reporter=list` saiu com 0. Capturas em work/runas-*.png em sete larguras e dentro de um RPG.
- `npm.cmd run test:e2e -- tests/e2e/dashboard.spec.ts --grep "personal destinations" --reporter=list` saiu com 1 duas vezes na linha 151, antes da galeria, sem aria-current em Meus sistemas (work/runas-e2e.log e work/runas-recheck.log). Com servidor pré-compilado, `npm.cmd run test:e2e -- --config work/runas-dashboard.config.ts --grep "dashboard search|personal destinations" --reporter=list` saiu com 0 (6 testes, work/runas-dashboard.log). Sem bloqueio visual. Próximo passo é investigar separadamente a falha isolada da aba.

## PER-03 · Moldura e navegação dos personagens

Concluída localmente em `main`, base `eb5699a`. Intermediária, 3 de 8 autocorreções. Em frontend/src/features, shell/runic-frame.css compartilha o SVG entre dashboard/{dashboard.tsx,worlds-dashboard.css} e characters/{character-gallery.tsx,characters.css}. Setas de 48 px, contador, três cartões de 761 a 959 px para evitar quebra de nomes longos e cinco a partir de 960 px. Até 760 px, toque e rolagem sincronizados. Testes em frontend/test/character-gallery-empty.test.ts e tests/e2e/dashboard.spec.ts.

- `node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 character-gallery-empty character-entry-render dashboard-characters` saiu com 1 pela dica de deslizar ausente e 0 após restaurar a orientação acessível (50 testes, work/setas-vitest-final.log).
- `npm.cmd run test:e2e -- tests/e2e/dashboard.spec.ts tests/e2e/first-campaign.spec.ts tests/e2e/p1-continuity.spec.ts --grep 'personal destinations|P1 isolation|primeira campanha|dashboard search' --reporter=list` saiu com 1 pela resolução do SVG no editor de teste e 0 após separar o estilo compartilhado (9 testes Chromium, work/setas-e2e.log).
- `npm.cmd run test:e2e -- --config work/setas.config.ts --reporter=list` e `git diff --check` saíram com 0. Galeria do Início em sete larguras e seleção de um RPG em 1200 px, capturas em work/setas-*.png. Sem bloqueios. Pronta para revisão local.

## PER-02 · Galeria de todos os RPGs

Entrega conjunta de PER-02 e CAB-06 em `main`. Base atualizada de `b7cf035` para `99eeb78` com `git merge --ff-only origin/main` (saída 0, sem sobreposição de arquivos). `git diff --check` saiu com 0. Capturas e protótipos de work/ mantidos locais. Envio pendente de autorização explícita após rejeição da revisão automática para a main de socialbear-cpu/rpg.

Concluída localmente em `main`, base `b7cf035`, sobre CAB-06 e PER-01. Intermediária, 1 de 8 autocorreções de formatação. Substitui PER-01. A seleção compartilhada em frontend/src/features/characters/character-gallery.tsx aparece em dashboard/{dashboard.tsx,my-characters.tsx,my-characters.css}, sem seletor lateral. Carrega personagens ativos dos sistemas ativos com vínculo, com até quatro consultas simultâneas, nível opcional, RPG de origem, portal direto e escolha do RPG para criação. Testes em frontend/test/dashboard-characters.test.ts e tests/e2e/{dashboard,p1-continuity}.spec.ts.

- `node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 dashboard character-gallery-empty character-entry-render` saiu com 0, 91 testes (work/galeria-unit.log).
- `npm.cmd run test:e2e -- tests/e2e/dashboard.spec.ts tests/e2e/first-campaign.spec.ts tests/e2e/p1-continuity.spec.ts --grep 'personal destinations|P1 isolation|primeira campanha|dashboard search' --reporter=list` saiu com 0, 9 testes Chromium (work/galeria-e2e.log).
- `npm.cmd run test:e2e -- --config work/galeria.config.ts --reporter=list` saiu com 0 para paginação, modal e cinco larguras de 320 a 1200 px. Capturas com dados de teste em work/galeria-*.png. `git diff --check` saiu com 1 por quebra de linha e 0 após normalização. Sem bloqueios. Pronta para revisão local.

## PER-01 · Meus personagens no Início

Concluída localmente em `main`, base `b7cf035` sobre CAB-06. Intermediária, 1 de 8 autocorreções de formatação. Em frontend/src/features/dashboard/{dashboard.tsx,my-characters.tsx,my-characters.css,worlds-dashboard.css}, seleção inicial do primeiro sistema ativo na ordem de uso, lista lateral ou horizontal e entrada por personagem. Consulta apenas do sistema selecionado. Cobertura em frontend/test/dashboard-characters.test.ts e tests/e2e/{dashboard,p1-continuity}.spec.ts.

- `node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 dashboard` saiu com 0, 43 testes (work/personagens-unit.log e repetição direta). `node node_modules/typescript/bin/tsc --noEmit -p frontend/tsconfig.json` saiu com 0.
- `npm.cmd run test:e2e -- tests/e2e/dashboard.spec.ts tests/e2e/first-campaign.spec.ts tests/e2e/p1-continuity.spec.ts --grep 'personal destinations|P1 isolation|primeira campanha|dashboard search' --reporter=list` saiu com 0, 9 testes Chromium (work/personagens-e2e.log). `npm.cmd run test:e2e -- --config work/personagens.config.ts --reporter=list` saiu com 0 em cinco larguras, capturas com dados sintéticos em work/personagens-*.png. `git diff --check` saiu com 1 por quebra de linha em my-characters.tsx e 0 após normalização. Sem bloqueios. Pronta para revisão local.

## CAB-06 · Cabeçalho global

Concluída localmente em `main`, base `b7cf035`. Intermediária, 0 de 8 autocorreções. Em frontend/src/features, shell/{app-header.tsx,app-header.css,overlays.css} centralizam a navegação direta antes exclusiva de dashboard/{dashboard.tsx,worlds-dashboard.css}. Removidos o seletor de variante e os menus duplicados. Preservados perfil, notificações e ações de cada página. Login, verificação de segurança e documentos públicos seguem independentes. Testes em frontend/test/{app-header-render,ui-render}.test.ts e tests/e2e/dashboard.spec.ts.

- `node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 character-entry-render system-creation-render profile-render friends-render trading-render account-settings-render app-header-render ui-render dashboard-carousel-render` saiu com 0, 83 testes em 7 arquivos (work/header-global-vitest.log).
- `npm.cmd run test:e2e -- tests/e2e/dashboard.spec.ts tests/e2e/first-campaign.spec.ts --reporter=list` saiu com 0, 25 testes Chromium (work/header-global.log), incluindo navegação entre Início, Amigos e Trocas em 320, 740, 741 e 1200 px.
- `npm.cmd run test:e2e -- --config work/global-nav.config.ts --reporter=list` e `git diff --check` saíram com 0. Conferência em Amigos, Trocas, Perfil, Configurações e Criação de sistema a 320 e 1200 px, capturas work/global-*.png. Sem bloqueios. Pronto para revisão local.

## BUS-06 · Busca com moldura prateada

Implementação concluída em `main`, base `ecd8a79`, para envio a `origin/main`. Simples, 0 de 5 autocorreções. Em frontend/src/features/dashboard/{systems-section.tsx,worlds-dashboard.css}, aplicada BUS-05 sobre BUS-01. Filtro só com ícone, sem lupa ou gradiente, triângulo prateado inclusive com foco. Testes em frontend/test/dashboard-filters.test.ts e tests/e2e/dashboard.spec.ts.

Saída 0 em `node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 dashboard-filters dashboard-worlds-render loading-skeleton` (24 testes), `npm.cmd run test:e2e -- tests/e2e/dashboard.spec.ts --reporter=list` (8 testes, work/busca-prata.log), `npm.cmd run test:e2e -- --config work/busca-publicada.config.ts --reporter=list` (Chromium, quatro larguras, sem injeção de estilos) e `git diff --check`. Sem bloqueios. Evidências em work/ permanecem locais.

## BUS-05 · Triângulo prateado

Prévia concluída em `main`, base `ecd8a79` sobre BUS-01 local. Simples, 0 de 5 autocorreções. Em work/, armadura-prata.config.ts e armadura-prata.spec.ts geraram armadura-prata-*.png. `npm.cmd run test:e2e -- --config work/armadura-prata.config.ts --reporter=list` saiu com 0 no Chromium. Prata #c6cbd5 confirmada com e sem foco em quatro larguras. Sem bloqueios. Aguardar avaliação da prévia.

## BUS-04 · Busca sem lupa

Prévia concluída em `main`, base `ecd8a79` sobre BUS-01 local. Simples, 0 de 5 autocorreções. Em work/, armadura-minimal.config.ts e armadura-minimal.spec.ts geraram armadura-minimal-*.png. `npm.cmd run test:e2e -- --config work/armadura-minimal.config.ts --reporter=list` saiu com 0 no Chromium em quatro larguras de 320 a 1200 px. Conferidos filtro de 44 × 44 px, teclado, retorno de foco e limpeza. Sem bloqueios. Aguardar avaliação da prévia.

## BUS-03 · Armadura sem gradiente

Prévia concluída em `main`, base `ecd8a79` sobre BUS-01 local. Simples, 0 de 5 autocorreções. Em work/, armadura-lisa.config.ts e armadura-lisa.spec.ts geraram armadura-lisa-*.png. `npm.cmd run test:e2e -- --config work/armadura-lisa.config.ts --reporter=list` saiu com 0 no Chromium em 320, 390, 521 e 1200 px. Conferidos fundo sólido, foco e limpeza. Sem bloqueios. Aguardar avaliação antes de aplicar no app.

## BUS-02 · Alternativas visuais para pesquisa

Prévia concluída em `main`, base `ecd8a79` sobre BUS-01 local. Simples, 1 de 5 autocorreções de estilo. Em work/, busca-estilos.config.ts e busca-estilos.spec.ts geraram armadura-*.png e constelacao-*.png sem alterar o app. `npm.cmd run test:e2e -- --config work/busca-estilos.config.ts --reporter=list` saiu com 0 nas duas execuções em Chromium. Conferidos foco, limpeza e layout de 320 a 1200 px. Sem bloqueios. Aguardar escolha da direção.

## BUS-01 · Pesquisa de sistemas

Concluída localmente em `main`, base `ecd8a79`. Simples, 1 de 5 autocorreções para remover a sombra interna duplicada. Em frontend/src/features/dashboard/{systems-section.tsx,worlds-dashboard.css}, lupa, foco único, ação de limpar só a pesquisa e filtro compacto no celular. Cobertura em frontend/test/dashboard-filters.test.ts e tests/e2e/dashboard.spec.ts.

Saída 0 em `node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 dashboard-filters dashboard-worlds-render loading-skeleton` (24 testes), `npm.cmd run test:e2e -- tests/e2e/dashboard.spec.ts --reporter=list` (8 testes Chromium, work/busca-ui.log e work/busca-final.log), `npm.cmd run test:e2e -- --config work/busca.config.ts --reporter=list` (foco, posição e limpeza em quatro larguras, capturas work/busca-*.png) e `git diff --check`. Sem bloqueios. Pronta para revisão local.

## CAB-05 · Implementação do painel

Entrega CAB-05 em `main` para `origin/main`, com o SVG rúnico e os testes. Capturas e protótipos de `work/` permanecem locais. Base remota `e2e2c48` confirmada com `git ls-remote origin refs/heads/main` (saída 0 após falha de DNS no ambiente isolado).

Concluída em `main`, base `e2e2c48`, sobre RUN-02 local. Intermediária, 2 de 8 autocorreções. Aplicadas CAB-02 a CAB-04 e PAL-03 apenas ao painel. Arquivos em frontend: app/dashboard/page.tsx, shell/app-header.tsx, dashboard/{dashboard,my-characters,systems-section}.tsx, worlds-dashboard.css, public/images/runic-frame.svg e testes dashboard-filters, loading-skeleton e ui-render. Em tests/e2e, dashboard e first-campaign. Preservados os menus das outras telas e a lista de personagens por sistema.

- `npm.cmd run test:e2e -- tests/e2e/dashboard.spec.ts tests/e2e/first-campaign.spec.ts --reporter=list` saiu com 1 na tipagem (work/painel-ui.log). Ajustado o teste que passava playerName. `node node_modules/typescript/bin/tsc --noEmit -p frontend/tsconfig.json` saiu com 0. Nova compilação e 21 testes Chromium passaram, saída 0 (work/painel-ui-2.log).
- `npm.cmd run test --workspace @rpg/frontend -- dashboard app-header-render ui-render loading-skeleton system-creation-render` saiu com 1 por título consultado no componente antigo (work/painel-vitest.log). Verificação transferida ao painel. `node node_modules/vitest/vitest.mjs run --root frontend --maxWorkers=2 dashboard app-header-render ui-render loading-skeleton system-creation-render` saiu com 0, 83 testes (work/painel-vitest-2.log).
- `npm.cmd run test:e2e -- --config work/painel-final.config.ts --reporter=list` e `git diff --check` saíram com 0. Conferidos hover, movimento reduzido, três abas e larguras de 320 a 1200 px. Capturas work/painel-final-1200.png e work/painel-final-390.png. Sem bloqueios. Pronto para revisão local.

## CAB-04 · Interação das abas

Prévia isolada concluída em `main`, base `e2e2c48`. Simples, 0 de 5 autocorreções. `work/hover.html` compara o destaque anterior com linha fixa e transição de cor. Captura em `work/hover.png`. Node via stdin com Playwright saiu com 0 no Chromium em 320, 390 e 840 px. Verificados hover, clique, Enter, comparação e estabilidade das posições. Sem bloqueios. Aguardar avaliação antes de implementar.

## PAL-03 · Prévia de molduras prateadas

Concluída em `main`, base `e2e2c48`. Simples, 0 de 5 autocorreções. Em `work/`, prata.config.ts e prata.spec.ts geraram prata-1200.png e prata-390.png sobre CAB-03. Apenas prévia. `npm.cmd run test:e2e -- --config work/prata.config.ts --reporter=list` saiu com 0 no Chromium em sete larguras. Sem bloqueios. Aguardar escolha visual.

## CAB-03 · Abas acima da pesquisa

Prévia concluída em `main`, base `e2e2c48`. Simples, 0 de 5 autocorreções. Em `work/`, abas.config.ts e abas.spec.ts geraram abas-1200.png e abas-390.png sobre CAB-02, sem alterar o app.

`npm.cmd run test:e2e -- --config work/abas.config.ts --reporter=list` saiu com 0. Chromium confirmou a ordem das três abas, a largura alinhada à busca e o intervalo de 12 px em sete larguras de 320 a 1200 px. Sem bloqueios. Aguardar avaliação da prévia.

## CAB-02 · Navegação centralizada

Prévia concluída em `main`, base `e2e2c48`. Simples, 1 de 5 autocorreções. Em `work/`, centro.config.ts e centro.spec.ts geraram centro-1200.png e centro-390.png. Links centralizados sem ícones, nome e boas-vindas ocultos apenas na prévia.

`npm.cmd run test:e2e -- --config work/centro.config.ts --reporter=list` saiu com 1 ao medir pelo documento (diferença de 7,5 px) e 0 pelo centro útil do cabeçalho. Chromium em sete larguras de 320 a 1200 px, sem rolagem horizontal. Sem bloqueios. Aguardar avaliação antes de implementar.

## CAB-01 · Prévia da navegação direta

Concluída em `main`, base `e2e2c48`. Simples, 0 de 5 autocorreções. Em `work/`, cabecalho.config.ts e cabecalho.spec.ts geraram cabecalho-1200.png e cabecalho-390.png com a paleta original. Alterações apenas na página de teste. Conta preservada e links de Amigos e Trocas expostos.

`npm.cmd run test:e2e -- --config work/cabecalho.config.ts --reporter=list` saiu com 0 no Chromium. Conferidos textos, altura mínima de 44 px dos links e largura em 320, 390, 768, 931 e 1200 px. Sem bloqueios. Aguardar avaliação da prévia antes de implementar.

## PAL-02 · Prévia do roxo reinventado

Concluída em `main`, base `e2e2c48`. Simples, 1 de 5 autocorreções. Em `work/`, roxo.config.ts e roxo.spec.ts geraram original e roxo em PNG de 390 e 1200 px com estilos temporários no Chromium. Sem implementação no app.

`npm.cmd run test:e2e -- --config work/roxo.config.ts --reporter=list` saiu com 1 por sessão indisponível em 127.0.0.1 (test-results/roxo-paletas/error-context.md). Com localhost e --timeout=15000 saiu com 0, sem transbordamento horizontal. Sem bloqueios. Aguardar avaliação visual.

## PAL-01 · Comparação de paletas do painel

Exploração concluída em `main`, base `e2e2c48`, sobre RUN-02 local. Simples, 2 de 5 autocorreções. Em `work/`, paletas.html alterna as capturas existentes e aurora/brasa em 1200 e 390 px. paletas-preview.png mostra o comparador. Estilos apenas na captura, script guardado em paletas-local.ts. Sem mudança no tema.

`npm.cmd run test:e2e -- tests/e2e/paletas-local.spec.ts --reporter=list` saiu com 1 no Turbopack (log temporário next-panic-74de5b2a49af7483df86786c8e027fc6.log), 1 por porta 41901 ocupada e 0 após liberar o provedor local. Chromium sem transbordamento horizontal. Node/Playwright saiu com 0 nas seis combinações e Node com 0 no cálculo de contraste. Referência móvel anterior em 320 px. Sem bloqueios. Próximo passo é escolher a direção antes de alterar os tokens.

## RUN-02 · Navegação e mensagens no painel móvel

Concluída em `main`, base `e2e2c48`, sobre RUN-01 local. Intermediária, 0 de 8 autocorreções. Em `frontend/src/features/dashboard/worlds-dashboard.css`, as abas preservam palavras inteiras, a marca omite RPG até 360 px e o botão de mensagens passa para depois do rodapé até 650 px. O símbolo da ponte abre mensagens. A identificação anterior como retorno ao topo estava incorreta.

`npm.cmd run test:e2e -- tests/e2e/dashboard.spec.ts --reporter=list` saiu com 0, 8 testes Chromium incluindo novas verificações de geometria e abertura de mensagens em `tests/e2e/dashboard.spec.ts`. `git diff --check` e conferência local via Node/Playwright saíram com 0. Capturas de 320 px em `work/painel-mobile.png` e `work/painel-rodape.png`. Sem bloqueios ou pendências.

## RUN-01 · Moldura do painel

Concluída em `main`, base `e2e2c48`. Tarefa intermediária, 2 de 8 autocorreções de infraestrutura. O SVG `frontend/public/images/runic-frame.svg` e `frontend/src/features/dashboard/worlds-dashboard.css` aplicam cantos fixos ao carrossel, cartões, criação e estado vazio.

- `npm.cmd run test:e2e -- tests/e2e/dashboard.spec.ts --reporter=list` retornou 1 por acesso negado à junção do Turbopack (log temporário `next-panic-da52648a4473042d1f3fc5bcb73fbdc2.log`) e 1 pela porta 41901 ocupada. Após liberar o provedor sintético e executar fora do sandbox, retorno 0 com 8 testes no Chromium, de 320 a 1440 px e zoom 2× e 4×.
- `git diff --check` retornou 0. Prévias locais em `work/painel-1200.png` e `work/painel-320.png`. Sem bloqueios na moldura. Próximo passo opcional em tarefa separada, revisar a quebra da aba Meus personagens e a sobreposição do botão de voltar ao topo em 320 px.

## Integração na main · FIC-CALC-02 e FIC-REC-01

- Lote integrado na `main` a partir de `c805a98`. Inclui edição de recursos e fórmulas, campos calculados na criação, recuperação de sessão e rascunhos, vínculo de composições na API e atualização da documentação do projeto.
- Verificações com saída 0. Vitest direcionado (34 testes no frontend e um no backend), `tsc --noEmit -p frontend`, build do backend, 338 contratos HTTP, mapa de migrações e `git diff --check`. Logs em `.test-tools/push-main-*.log`. O teste SQL local da migração 171 continua pendente. Acompanhar o deploy associado ao push.

## 01/01/2027 — FIC-CALC-02 · Campos calculados na criação

- Concluída, intermediária. Branch `main`, base `c805a98`, preservadas mudanças anteriores. Em `frontend/src/features/characters/character-form.tsx`, fórmulas continuam no cálculo e seguem as regras anteriores de envio. Saem das perguntas e do resumo. A prévia do editor permite conferir resultados sob demanda.
- Reprodução em `frontend/test/character-form-interaction.test.ts` com `vitest run test/character-form-interaction.test.ts -t "skips calculated"` (saída 1 nos dois layouts antes da mudança, 0 depois). No frontend, `vitest run test/character-form-interaction.test.ts src/features/character-sheet/sheet-views.test.ts test/professional-sheet-builder.test.tsx` (24 testes) e `tsc --noEmit` saíram com 0.
- `npm.cmd run test:e2e -- tests/e2e/system-management-phase3.spec.ts -g "publishes resource threshold|using an option reference|previews a conditional formula|activates a level-up condition|publishes a modifier formula"` passou no Chromium (5 testes, saída 0, `playwright-report/index.html`). Sem bloqueios. Próximo passo opcional de conferir uma ficha real de D&D 5e.

## 01/01/2027 — FIC-REC-01 · Recursos da ficha

- Concluída, complexidade intermediária. Branch `main`, base `c805a98`, alterações locais anteriores preservadas.
- Em `frontend/src/features/system-creation/`, `sheet-resource-editor.tsx`, `resource-dice.tsx`, `sheet-formula-input.tsx` e `professional-sheet-builder.css` agrupam controles e mostram a próxima operação antes de inserir. Contratos e cálculo mantidos. Cenários em `tests/e2e/system-management-phase3.spec.ts`.
- Saída 0 em `tsc --noEmit` e `vitest run --maxWorkers=2 test/character-form-interaction.test.ts test/professional-sheet-builder.test.tsx` no frontend (21 testes, avisos de canvas no jsdom). Saída 0 em `npm.cmd run test:e2e -- tests/e2e/system-management-phase3.spec.ts -g "protects private inputs|published maximum formula|publishes resource threshold|publishes a rest trigger|publishes character actions"` (5 no Chromium, incluindo 360 px). Relatório em `playwright-report/index.html`.
- O build inicial falhou por permissão de junction (saída 1, `next-panic-a9f60ec788676ec5e81e8a1fd2241400.log` no temporário do sandbox). Duas execuções encontraram a porta 41901 ocupada (saída 1). Resolvido ao encerrar o provedor da primeira execução e rodar fora do sandbox. Sem bloqueios. Próximo passo opcional de usabilidade com criadores de sistemas.

## 10/12/2026 — conclusão do checklist de gerenciamento

- Base: `5725038`, `main`, sem alterações locais. Branch: `codex/management-checklist-completion`.
- Usuário escolheu `docs/system-management-checklist.md` como roadmap.
- Auditoria inicial: fases 1–5 entregues; duas pendências da fase 1 e critérios transversais sem fechamento. Correções de layout e revisões posteriores já documentadas, exigindo reconciliação atual.
- Baseline: contratos e tipos passaram. `npm run quality` parou em três timeouts backend de 5s e uma contagem contaminada por operação sobrevivente ao timeout. Os dois arquivos isolados passaram 27/27; suítes com dois workers passaram backend 520/520 e frontend 684/684. Scripts agora limitam concorrência a dois, sem aumentar timeouts ou remover verificações.
- Primeiro defeito reproduzido em navegador: entrada via dashboard seguida de Voltar desmontava o formulário antes do listener instalado pela tela. Correção: listener inicializado antes do roteador por `instrumentation-client`, com índices globais de histórico. Caso RED→GREEN; conjunto inicial 14/14 passou.
- Layout do saguão: oito larguras passaram, incluindo os limites 650/651 e 760/761 px. As duas falhas antigas estão corrigidas.
- Uma revisão confirmou que o hash nativo deixa uma entrada sem índice e pode duplicar índices em navegação posterior. A regressão foi adicionada. A correção e a validação completa em Chromium, Firefox e WebKit ficaram em aberto.
- Plano: [development-roadmap.md](development-roadmap.md).

## 14/12/2026 — evolução universal do Bifrost

- Base `5725038`. Branch local `codex/bifrost-platform-evolution`. Alterações preexistentes de navegação, scripts e documentação foram preservadas.
- Fase 0, recompensas diárias. O botão fazia GET de uma rota documentada, mas sem registro no Fastify. A leitura agora verifica o acesso, consulta apenas os personagens ativos do jogador no sistema e retorna lista vazia quando aplicável. Corrigida também a serialização de resgates só em moeda. O diálogo diferencia carregamento, falha de rede, ausência de personagens, calendário indisponível, recompensa disponível e resgate concluído.
- Fase 0, fichas. A migration `078` corrige a rejeição de fórmulas que dependem de respostas do jogador. A publicação valida referências, ciclos, constantes e padrões efetivamente configurados. A execução ainda rejeita entradas inválidas, divisão por zero e estouro numérico. A migration `080` alinha escolhas múltiplas padrão entre interface, API e banco, preservando somente as opções padrão visíveis em sua ordem original. Escolhas explícitas inválidas continuam rejeitadas.
- Fase 1, primeira parte das expressões. A migration `079` mantém o PostgreSQL compatível com a sintaxe oferecida no editor. Estão disponíveis comparações numéricas, `&&`, `||`, `!` (também `not(...)`) e `if(condição, valor, alternativa)`. As condições operam dentro de fórmulas numéricas. Zero representa falso, e comparação ou operação lógica produz `0` ou `1`. Condicionais e operadores lógicos avaliam somente os operandos necessários.
- Validação executada em PostgreSQL 17 portátil com banco descartável e três conexões independentes no teste de resgate. Nenhum serviço ou dado de produção foi usado.
- Commits locais desta execução incluem `098f1c2` para o saguão, `d633cba` para a validação de fichas, `d1f2c0e` para expressões e valores padrão, `7275d69` para as regressões integradas, `6a6e116` para o fixture legado do popup e `47c1bd1` para os resultados pgTAP no runner nativo.
- A primeira lacuna identificada nesta rodada foi permitir fórmulas condicionadas por escolhas da ficha. A seção seguinte registra a entrega. As referências a recursos dependiam do contrato e da persistência desses recursos.

### Incremento de referências a escolhas

- A fórmula `selected(chave, "opção")` retorna `1` quando a resposta corresponde à opção, inclusive em campos de seleção múltipla, e `0` quando ela está ausente. O editor exibe a referência exata à opção configurada por valor ou rótulo.
- A publicação verifica os campos e as opções referenciados, inclusive em ramos condicionais que poderiam ficar inativos. A prévia, a API e o PostgreSQL normalizam os padrões de escolha antes de calcular os atributos. Uma opção padrão oculta não afeta o resultado, e uma opção explícita inválida não pode ser gravada.
- A migration `081` foi aplicada e verificada em PostgreSQL 17 portátil, tanto por atualização de um banco anterior quanto por instalação completa em um banco descartável. Os dois cenários de fórmulas passaram no Chromium. O código e os testes estão no commit local `40e3a6f`. A próxima lacuna do motor está nos recursos persistidos.

### Incremento de recursos configuráveis

- A ficha versionada aceita até 20 recursos, com nome, mínimo, máximo, valor inicial e permissão de edição. O primeiro contrato usa inteiros de 0 a 1.000.000. O criador configura e publica pelo editor. Os jogadores autorizados consultam e ajustam o valor na ficha do personagem.
- A migration `082` inicializa o estado em uma tabela privada na criação do personagem. A atualização verifica sistema, personagem, permissão, limites e revisão. Alterações bem-sucedidas registram valor anterior, novo valor e autor na mesma transação.
- Cada personagem conserva os limites da versão de ficha em que foi criado. Um novo máximo publicado vale para novos personagens. Capacidade calculada, recuperação, consumo automático e consulta do histórico na interface seguem em aberto.
- O fluxo com limites fixos está no commit local `e708cec`.

### Incremento de capacidade calculada

- O campo opcional `maximum_formula` usa o interpretador existente e pode consultar atributos e escolhas da ficha. O resultado é arredondado para baixo e limitado pelo mínimo e pelo teto publicados. O valor inicial é limitado pela capacidade efetiva.
- O PostgreSQL recalcula a capacidade quando os atributos gravados mudam. Uma queda limita o valor atual, uma alta conserva o valor atual e ambas geram revisão e histórico quando a capacidade muda. A publicação de outra ficha conserva a definição à qual cada personagem está vinculado.
- A migration `083` registra também o máximo anterior e o novo máximo. O código e os testes estão no commit local `749dfc6`. O próximo incremento trata recuperação e consumo de recursos.

### Incremento de consumo e recuperação

- O editor permite configurar um custo inteiro por uso e recuperação por quantidade fixa ou até o máximo. Cada ação é acionada pela ficha e usa somente a política da versão publicada do personagem.
- A migration `084` reaproveita a autorização, o bloqueio e a revisão da atualização de recursos. O servidor recusa consumo abaixo do mínimo, limita a recuperação à capacidade atual e registra a operação no histórico. Repetições com a mesma revisão recebem conflito após a primeira mudança, e recuperar um recurso cheio não cria revisão.
- O código e os testes estão no commit local `d5610ea`. O próximo incremento é referenciar recursos em fórmulas. Recuperação por gatilhos e consulta do histórico na interface seguem em aberto.

### Incremento de referências a recursos

- As fórmulas de atributos e de capacidade aceitam `resource_current(chave)` e `resource_max(chave)`. O editor mostra as referências dos recursos configurados e a prévia utiliza o saldo inicial limitado à capacidade calculada.
- A migration `085` resolve a dependência entre atributos e recursos da publicação vinculada ao personagem. Referências inexistentes e ciclos são recusados na publicação. Uma mudança de saldo recalcula os atributos e as capacidades dependentes na mesma transação. Um cálculo inválido desfaz a alteração e o histórico associado.
- O código e os testes estão no commit local `41f9474`. O próximo incremento trata referências à progressão.

### Incremento de referências à progressão

- As fórmulas de atributos e de capacidade aceitam `progression_level()` e `progression_xp()`. A prévia e a criação usam nível 1 e 0 XP. A ficha salva usa o XP do livro-razão e a curva vinculada à versão de progressão do personagem.
- A migration `086` recalcula a ficha e as capacidades dependentes ao registrar um crédito de XP. Cada operação usa o total consolidado no PostgreSQL. Se um cálculo falhar, a transação desfaz o crédito e as alterações derivadas.
- O código e os testes estão no commit local `08e23ba`. A próxima etapa trata modificadores.

### Incremento de modificadores permanentes

- O criador pode publicar até 20 ajustes inteiros, positivos ou negativos, para atributos numéricos. Os ajustes acumulam por soma, independentemente da ordem. Em fórmulas, `modifier(chave)` retorna o ajuste individual e `effective(campo)` soma os ajustes ao valor do campo. A ficha exibe o valor efetivo junto ao valor do atributo.
- A migration `087` reaproveita a publicação versionada e o cálculo autoritativo no PostgreSQL. A publicação recusa alvos ausentes e referências circulares. A criação recusa resultados fora dos limites numéricos e entradas que tentam substituir os ajustes publicados. Remover um ajuste passa a valer na nova publicação.
- O código e os testes estão no commit local `fc65a3b`. A próxima etapa trata efeitos temporários e condições.

### Incremento de efeitos manuais e condições

- O criador define até 20 condições na ficha publicada. Cada condição pode incluir descrição e um ajuste em atributo numérico. A fórmula `condition_active(chave)` consulta se uma condição está ativa. Os ajustes de condições distintas se somam aos modificadores permanentes enquanto ativos.
- As condições começam inativas. O criador pode aplicar ou remover na ficha do próprio personagem e em **Pessoas**, inclusive nos personagens de outros participantes. O jogador pode consultar as condições do próprio personagem.
- A migration `088` grava o estado com controle de revisão e recalcula os atributos e capacidades dependentes na mesma transação. Uma condição ativa não acumula consigo mesma. Erros de cálculo desfazem a alteração e o recálculo. Cada personagem conserva a definição da ficha à qual está vinculado.
- O código e os testes estão no commit local `6f727a8`. O próximo incremento trata expiração automática.

### Incremento de duração em minutos

- O criador pode definir de 1 a 1.440 minutos. O relógio do PostgreSQL fixa o prazo ao aplicar a condição. Repetir a aplicação de uma condição ativa conserva o prazo.
- A migration `089` reconcilia o prazo ao ler ou alterar a ficha e avança a revisão uma vez por expiração. A ficha aberta se atualiza no vencimento. Com a ficha fechada, a reconciliação ocorre no próximo acesso ou alteração.
- Expirar um efeito recalcula atributos e capacidades e preserva o valor base. Se a expiração causar erro de fórmula, a transação conserva o último estado válido e a ficha mostra o aviso. O criador pode remover outra condição que esteja bloqueando o recálculo.
- O código e os testes estão no commit local `1244676`. O próximo incremento trata gatilhos de jogo.

### Incremento de ativação ao subir de nível

- O editor permite configurar uma condição para ser aplicada quando um crédito de XP elevar o nível pela curva vinculada ao personagem. A condição começa inativa, e o criador pode aplicá-la ou removê-la manualmente.
- A migration `090` agrupa os créditos efetivamente inseridos por personagem antes de comparar os níveis. Um crédito que cruza vários níveis aplica cada condição elegível uma vez. Uma condição ainda ativa conserva sua revisão e prazo. Um nível posterior pode reativar condições removidas ou vencidas.
- O PostgreSQL grava os créditos e recalcula efeitos, atributos e capacidades na mesma transação. Um cálculo inválido desfaz o crédito e as alterações derivadas. O código e os testes estão no commit local `db0678c`. O próximo incremento trata gatilhos de alteração de recurso.

### Incremento de gatilhos por saldo de recurso

- O editor permite escolher um recurso e um limite de saldo para cada condição. O gatilho dispara ao atingir ou ultrapassar o limite no sentido configurado, após consumo, recuperação ou ajuste manual. A ficha começa com a condição inativa e a publicação exige que o limite seja alcançável a partir do outro lado.
- A migration `091` registra o saldo, o histórico, as condições e o recálculo na mesma transação. O disparo usa o saldo da alteração explícita. Ajustes de saldo produzidos pelo recálculo da capacidade ficam fora do fluxo de gatilhos para evitar ciclos.
- Condições já ativas conservam a revisão e o prazo, inclusive após um novo cruzamento. Uma condição removida pode ser aplicada quando o saldo cruzar o limite outra vez. O código e os testes estão no commit local `54a615a`. O próximo incremento trata gatilhos por alteração de atributos.

### Incremento de gatilhos por atributo base

- O editor permite escolher um atributo numérico base e um limite para cada condição. Cruzar o limite no sentido publicado ativa a condição. A criação do personagem, o primeiro preenchimento de um valor vazio e os recálculos de valores derivados não disparam esse gatilho.
- O jogador pode editar os valores base observados na própria ficha. A migration `092` protege a atualização com uma revisão da ficha e guarda o novo valor, a ativação e os cálculos de atributos e recursos na mesma transação.
- O código e os testes estão no commit local `6c69bc8`. O próximo incremento trata gatilhos de descanso.

### Incremento de gatilhos de descanso

- O editor de condições oferece a ativação **Ao descansar**. A ação **Descansar** aparece na própria ficha quando a versão publicada do personagem inclui esse gatilho.
- A migration `093` registra a solicitação e aplica as condições com o recálculo da ficha em uma transação. Repetir a mesma solicitação devolve o resultado original. Um descanso adicional preserva o prazo de uma condição já ativa.
- A ação aciona as condições configuradas para descanso. A recuperação automática de recursos entrou no incremento seguinte.

### Incremento de recuperação de recursos por descanso

- Cada recurso pode declarar uma recuperação ao descansar com quantidade fixa ou até o máximo vigente. A configuração também disponibiliza **Descansar** em fichas sem condições de descanso.
- A migration `094` registra os saldos recuperados no histórico e aplica as condições de descanso e de cruzamento de saldo na mesma transação. As recuperações usam o máximo anterior ao descanso. A ficha, incluindo as capacidades, é recalculada após aplicar os gatilhos.
- Uma solicitação repetida devolve a mesma contagem de recursos recuperados. Solicitações registradas antes da migration mantêm o resultado da condição e exibem zero recursos recuperados.

### Incremento de ações configuráveis da ficha

- O editor profissional permite publicar ações com nome, descrição e, opcionalmente, um recurso consumido. O custo usa o valor por uso definido no recurso e só pode ser vinculado a um recurso disponível ao jogador. Cada personagem executa as ações da sua versão publicada.
- A migration `095` registra a execução e reaproveita o consumo que já atualiza o histórico, os gatilhos de saldo e os cálculos da ficha. Uma solicitação repetida para a mesma ação recupera seu resultado. Reutilizar o identificador para outra ação gera conflito.
- O primeiro incremento cobre ações livres e consumo configurado. As rolagens entraram no incremento seguinte.

### Incremento de rolagens nas ações da ficha

- Uma ação publicada pode rolar de 1 a 20 dados do mesmo tipo e somar um modificador fixo entre −100 e 100. Os tipos disponíveis são d4, d6, d8, d10, d12, d20 e d100.
- A migration `096` gera os dados no PostgreSQL depois de validar a execução e o custo. Os valores individuais e o total são gravados junto da execução. Um reenvio recupera os mesmos valores, e uma execução recusada não deixa rolagem registrada.
- O jogador vê a rolagem na própria ficha. O vínculo com atributos entrou no incremento seguinte.

### Incremento de atributos nas rolagens de ação

- O criador pode vincular a rolagem a um campo numérico da ficha publicada. No início da ação, o PostgreSQL concilia efeitos vencidos e lê o valor efetivo, com os bônus e penalidades vigentes. A rolagem soma o atributo truncado em direção a zero, o modificador fixo e os dados.
- A migration `097` registra a contribuição do atributo junto do resultado. Repetições devolvem a contribuição original. Um atributo vazio ou um total fora da faixa de inteiros seguros rejeita a execução e desfaz as alterações da solicitação.
- A ficha mostra a contribuição do atributo na composição do total. Alvos e publicação de resultados no chat seguem no roteiro.

### Incremento de seleção de dados nas rolagens de ação

- O criador pode somar todos os dados ou indicar quantos dos maiores ou menores resultados entram no cálculo. O editor bloqueia a publicação quando a quantidade mantida excede a quantidade rolada.
- A migration `098` seleciona os resultados no PostgreSQL, preserva valores repetidos e soma apenas os dados mantidos, junto do modificador fixo e do atributo. O registro da ação guarda todos os dados, a seleção e o total.
- A ficha mostra os dados rolados e mantidos. Retransmitir a mesma solicitação recupera a seleção original.

### Incremento de repetição condicional de dados

- O criador pode configurar a repetição de dados até um limite ou a partir dele, inclusive. Cada dado elegível é repetido uma vez. O substituto entra no cálculo mesmo que repita o valor original ou piore a rolagem.
- A migration `099` grava os resultados iniciais e os substitutos na execução. Quando há seleção dos maiores ou menores dados, ela usa os valores após as substituições.
- A ficha mostra os valores substituídos ao lado dos originais. O mesmo pedido recupera os resultados já gravados.

### Incremento de resultados críticos

- Cada ação pode classificar sucessos críticos, falhas críticas ou ambos, com limites inclusivos nas faces do dado. Se a ação tiver os dois limites, a menor face de sucesso precisa ser maior que a maior face de falha.
- A migration `100` classifica os dados efetivamente somados após as repetições e a seleção. Se dados diferentes atingirem os dois limites, a ficha exibe os dois resultados. A classificação é registrada junto da execução.
- A classificação é informativa nesta etapa. Resultados e efeitos aplicados em função de um crítico seguem no roteiro.

### Incremento de histórico de ações da ficha

- A seção **Histórico de ações** exibe as execuções do personagem com data, custo e detalhes gravados da rolagem. O histórico é carregado ao abrir a seção e pode ser consultado depois de recarregar a ficha.
- A migration `101` adiciona a leitura das execuções da própria ficha em páginas de 20. A consulta usa a data e o identificador da execução para ordenar registros com o mesmo horário e manter a posição quando uma ação mais recente é registrada.
- Uma repetição da mesma solicitação recupera o resultado anterior e aparece uma única vez no histórico.

### Incremento de compartilhamento na mesa de voz

- O jogador pode compartilhar uma rolagem que já consta no histórico ao abrir a ficha dentro de uma mesa de voz onde tenha permissão de escrita. A ação é voluntária e publica a rolagem original no chat da mesa.
- A migration `102` associa a publicação à execução e à mesa. Reenvios devolvem o mesmo identificador de mensagem, e a remoção da publicação é preservada. O débito e o resultado original ficam registrados na execução.
- O chat apresenta os dados, substituições, seleção, modificadores e classificação crítica disponíveis na rolagem compartilhada.

### Incremento de dificuldade nas rolagens

- O editor permite publicar uma dificuldade opcional como número inteiro, incluindo zero e valores negativos. O total após repetições, seleção e modificadores precisa atingir ou superar a dificuldade para a ação ter sucesso.
- A migration `103` grava a dificuldade e a classificação na execução. A ficha, o histórico e o chat mostram o resultado e o limite junto da rolagem, com a classificação crítica calculada pelas faces mantidas.
- Uma ação sem dificuldade continua exibindo seus dados e o total. O mesmo identificador recupera o resultado já gravado, inclusive quando a ação falha no teste.

### Incremento de condições por resultado de ação

- O editor permite associar uma condição publicada ao sucesso e outra à falha de uma ação com dificuldade. A condição é aplicada ao personagem que executou a ação.
- A migration `104` aplica a condição e recalcula a ficha na mesma transação do custo, da rolagem e do registro de execução. Uma condição ainda ativa conserva seu prazo. Se um cálculo ficar inválido, a transação desfaz o gasto e a ativação.
- A ficha e o histórico indicam quando o resultado aplicou uma condição. Um reenvio devolve o resultado já gravado, inclusive se a condição tiver sido removida depois.

### Incremento de usos por descanso

- O criador pode publicar um limite de 1 a 100 usos por descanso para cada ação. A ficha mostra quantos usos restam. Ações livres e ações com rolagem usam a mesma regra.
- A migration `105` grava o uso junto da execução e restaura os contadores com o descanso. Uma falha da rolagem consome um uso. Uma execução recusada por falta de saldo ou cálculo inválido preserva o uso.
- Uma solicitação repetida reaproveita o resultado anterior. Reenviar um descanso anterior não devolve usos que o jogador gastou depois dele.
