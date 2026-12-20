# Relatório histórico de validação

Resultados agrupados por rodada. Consulte [testes](TESTING.md) para executar uma verificação atual e o [plano mestre](MASTER_PLAN_STATUS.md#evidências-e-trabalho-local-preservado) para o fechamento vigente.

## 20/12/2026 — VAL-03, continuidade local

O ponto de partida é `cfc6dd3` na branch `codex/bifrost-mission-progress`. Entre `650b884` e essa base, o Git registra apenas alterações no checkpoint e no relatório. `522c56d` registra o fechamento do gate de VAL-01. F00-04 em `618aa8e` consta no histórico.

| Entrega | Revisão e evidência |
| --- | --- |
| Permissões e auditoria de campanha | `fb9b5ff`, migration 137. SQL 153 verificou papéis, permissões individuais, sanções, auditoria e ocultação de dados privados. Os testes focados registraram 11 casos de API e quatro cenários Chromium. [F12-02](MASTER_PLAN_STATUS.md#registro-de-f12-02) |
| Três perfis e fluxos A–F | `650b884`, migration 138. Passaram 32 arquivos SQL em cada uma das duas bases descartáveis, com instalação limpa e atualização de 137 para 138. Oito cenários Chromium passaram na rodada original e o cenário narrativo passou na reexecução focada. O navegador usou um provedor sintético. [VAL-01](#20122026--val-01-perfis-integrados) |
| Contratos, tipos, testes e build | O gate local passou com 328 contratos HTTP, 714 testes de backend e 707 de frontend. JS e CSS ficaram em 458.159 e 76.072 bytes gzip. O mapa local e seu teste retornaram 0 na revisão de VAL-03. [Comandos](TESTING.md) |
| Banco remoto, recuperação e publicação | `cfc6dd3` registra que VAL-02 foi pulada. O aceite de RLS remoto, a restauração e a verificação pós-publicação continuam pendentes. O intervalo 110–138 é o inventário de migrations locais em aberto no checkpoint, sujeito à conferência com o histórico no destino aprovado. [VAL-02](MASTER_PLAN_STATUS.md#registro-de-val-02) · [Histórico de publicação](git-release-status.md) |

Para retomar, confirmar o destino autorizado e comparar o catálogo e o histórico de migrations com o mapa local. Registrar a validação remota de RLS e a restauração em destino isolado antes do fechamento. Após autorização e publicação, registrar a revisão publicada, o ambiente, a CI, as migrations aplicadas e os resultados de `/healthz`, `/readyz` e dos cenários de verificação pertinentes. O registro de 503 em `/readyz` no histórico de publicação pertence a uma rodada anterior e requer medição atual no destino autorizado.

## 20/12/2026 — VAL-01, perfis integrados

Execução local na branch `codex/bifrost-mission-progress`, base `fb9b5ff`, usando PostgreSQL portátil e Chromium nativo. As campanhas de teste foram escritas para a validação. As mutações e os recibos foram verificados em PostgreSQL. O navegador exercitou o app local com provedor sintético e respostas controladas para confirmar o contrato e a interface dos marcos narrativos.

| Perfil | Fluxos integrados e evidência SQL |
| --- | --- |
| Tradicional — Vigias da Passagem | **F** Orçamento rejeita a criação excessiva. A escolha de Topografia concede habilidade e o modelo concede o bastão. **A** Equipar recalcula Impacto e o teto de Fôlego e grava um recibo. **B/D** A personagem age em seu turno com alvo inscrito, gasta Fôlego, resolve um d20 e aplica a condição configurada. **E/C** A ação conclui a missão aceita, credita moeda e XP, registra um recibo e leva ao nível 2. Reenviar a ação conserva o resultado e os saldos. |
| Narrativo — Os Sinos do Cais | **C** A revisão de um marco pendente continua disponível após desligar XP. A aprovação concede Convicção uma vez e libera o próximo marco, que pode ser solicitado com XP desligado. Concessão de XP e marcos por nível permanecem bloqueados. A economia fica desativada e sem crédito. **D** Encontro livre com inclusão da personagem e encerramento manual. |
| Autoral — Cartografia dos Ecos | **B** Ressonância altera uma rolagem configurada de dois d12 que mantém o menor, gasta Fluxo e dispara Eco no limiar. O efeito recalcula a ficha e o reenvio preserva a rolagem. **C** Uma curva de 0, 11 e 37 pontos limita a progressão ao nível 3. O marco dessa curva restaura Âncora, independente do Fluxo. |

A fixture [154](../supabase/tests/154_integrated_game_profiles.test.sql) roda com `node database/tests/run-portable-postgres.mjs supabase/tests/154_integrated_game_profiles.test.sql`, após configurar o servidor portátil conforme [Testes](TESTING.md). Passaram 32 arquivos SQL em cada base descartável, com instalação pelos espelhos e atualização da base 137 pela migration canônica 138. O lote incluiu os caminhos negativos de pré-requisitos, resultados de ações, rollback de recompensa de grupo, isolamento de campanha, sanções, filtros de auditoria e exclusão de dados privados. Evidência em `.test-tools/val01-sql-acceptance.log`.

- **Chromium.** Passaram oito cenários de missão, combate em mesa, ações, eventos de regra, limiares, XP, criação e equipamento. O cenário narrativo passou na reexecução focada após corrigir o endpoint da fixture. Ele verificou pedido, aprovação, consulta após recarga e ausência de chamadas de XP. Logs em `.test-tools/val01-chromium.log` e `.test-tools/val01-chromium-narrative.log`.
- **Build.** `npm run build` e `npm run perf:build` retornaram 0. O agregado mediu 458.159 bytes gzip de JavaScript e 76.072 de CSS, dentro dos limites de 500.000 e 80.000. Logs em `.test-tools/val01-build.log` e `.test-tools/val01-budget.log`.
- **Suítes.** O backend passou os 714 testes na primeira rodada com os esquemas OpenAPI. Os 707 testes de frontend passaram na execução separada após atualizar as duas asserções legadas. Contratos, tipos e mapa passaram. A rodada concorrente de `npm run quality` saiu com código 1 após dois timeouts de 5 s e uma divergência de contagem na administração. O gate em série saiu com código 1 após dois timeouts de 5 s (administração e criação). A repetição focada, também com código 1, aprovou os 13 casos de administração e o OpenAPI após reutilizar o Fastify por teste. O caso de criação continuou atingindo 5 s. Logs em `.test-tools/val01-quality.log`, `.test-tools/val01-quality-final.log`, `.test-tools/val01-quality-serial.log`, `.test-tools/val01-backend-focused.log` e `.test-tools/val01-frontend-tests.log`.
- **Fechamento na base `650b884`.** `npm test --workspace @rpg/backend -- test/game-systems.routes.test.ts -t 'checks creation budgets'` retornou 0 com o limite padrão de 5 s. `npm run quality` retornou 0 em seguida. Passaram 328 contratos HTTP, fronteira de imports, tipos, 714 testes de backend, 707 de frontend, verificações das migrations e build. O build mediu 458.159 bytes gzip de JS e 76.072 de CSS. O código testado permaneceu na base. Logs em `.test-tools/val01-resume-creation.log` e `.test-tools/val01-resume-quality.log`.
- **Pendências.** VAL-02 cobre RLS e restauração em ambiente remoto autorizado. A aplicação remota da migration 138 e a publicação coordenada continuam pendentes.

## 10/12/2026 — gerenciamento

Base `5725038`. Evidências anteriores nos relatórios de fases não são tratadas como execução atual.

- A primeira execução de `npm run quality` parou por timeouts de testes de backend. A execução com dois workers foi registrada no [progresso de 10/12](development-progress.md#10122026--conclusão-do-checklist-de-gerenciamento). A rodada de 14/12 abaixo registra o resultado posterior do gate.
- A frente de navegação sem Navigation API permaneceu aberta, com o caso de hash nativo registrado no [progresso](development-progress.md#10122026--conclusão-do-checklist-de-gerenciamento).
- Banco remoto, produção e recuperação de registros reais estavam fora da execução local.

## 14/12/2026 — evolução universal do Bifrost

| Verificação | Resultado |
|---|---|
| Recompensas no Fastify | Reproduzidos a rota ausente (404) e a serialização de campos de item nulos como strings vazias. Testes focados passaram após a correção, incluindo acesso ao sistema, personagem elegível e recompensa monetária. |
| Recompensas na interface | Testes focados passaram, incluindo erro sem estado vazio incorreto, carregamento e calendário indisponível. |
| Fichas e fórmulas em TypeScript | 38 testes focados passaram. Foram reproduzidos os problemas de publicação com entrada sem padrão e de escolha múltipla padrão com valor invisível. |
| Instalação e atualização de migrations | Instalação integral em PostgreSQL 17 portátil em banco descartável, além da aplicação incremental de `078`, `079` e `080` em um banco inicializado na base. |
| Fichas e fórmulas em SQL | Passaram `sheet-formula-dependencies.sql`, `sheet-conditional-expressions.sql` e `sheet-choice-defaults.sql`, incluindo autoridade do cálculo, referências inválidas, ciclos, curto-circuito e valores padrão. |
| Resgates no PostgreSQL | Passaram `daily-login-concurrency.mjs` e `daily_login_per_character_rollback.sql`. Duas conexões tentaram resgatar para o mesmo personagem, com um crédito, um conflito e zero itens, e um segundo personagem pôde resgatar separadamente. |
| Chromium | 9/9 cenários passaram no app e na API locais com provedor sintético. O teste de publicação confirmou a fórmula após recarregar. O banco real foi validado pelos testes SQL separados. |
| Contratos, tipos, testes e builds | Contratos HTTP, fronteira de imports, tipos, 538 testes de backend, 688 de frontend, mapa de migrations e builds de frontend e backend passaram. A etapa final de orçamento em `npm run quality` falhou pelo limite abaixo. |
| Orçamento do build | A revisão inicial com as alterações locais preexistentes gerou 545.356 bytes de JS gzip. A entrega gerou 545.667 bytes, aumento de 311 bytes. Ambas ultrapassam o limite de 500.000. O CSS ficou em 75.352 bytes nas duas revisões, abaixo do limite de 80.000. |
| pgTAP focado | 6/6 arquivos e 41 asserções passaram. O fixture legado do popup passou a criar personagens elegíveis e ganhou uma asserção para a conta sem personagem. As expectativas de deduplicação, isolamento por conta e mudança de dia foram mantidas. |
| Suíte SQL completa no ambiente portátil | 74 de 79 arquivos passaram. Os cinco arquivos ainda com falhas também falharam com os mesmos diagnósticos na revisão inicial. O fixture legado do popup era a sexta falha da revisão inicial. |

Falhas reproduzidas nas duas revisões.

- `006_user_hierarchy` e `018_system_store_economy` esperam acessos diretos a `store_products` que as permissões da base recusam.
- `029_lobby_creator_tools_integrity` tenta iniciar um evento por atualização direta da tabela, recusada na base.
- `053_voice_system_lobby` falha na asserção de criação de uma segunda mesa por moderador.
- `059_system_administration` falha na asserção de precedência da sanção na compra.

O PostgreSQL foi iniciado em `127.0.0.1:55439` e desligado ao fim dos testes. O runner usado foi `database/tests/run-portable-postgres.mjs`, com `RPG_TEST_PG_MODULE` apontando para o cliente local e `RPG_TEST_DATABASE` para um banco descartável. A extensão pgTAP 1.3.5 foi disponibilizada apenas no ambiente de testes local com os arquivos SQL do pacote `@electric-sql/pglite-pgtap@0.0.11`. Nenhum teste foi executado em um serviço hospedado. [Pacote pgTAP](https://www.npmjs.com/package/@electric-sql/pglite-pgtap)

### Incremento de referências a escolhas

- A regressão inicialmente falhou em TypeScript e no PostgreSQL sem a migration `081`. Com a implementação, passaram 47 testes focados de backend e 18 de frontend, a verificação de tipos do backend, 179 contratos HTTP, a fronteira dos imports do cliente e o mapa de migrations.
- A migration `081` passou no PostgreSQL 17 portátil em instalações por atualização e do zero. A regressão verificou que a definição aceita opções válidas e rejeita referências incorretas, que o banco recalcula o atributo gravado e que escolhas invisíveis não alteram o resultado. A suíte de regressão de fórmulas numéricas, condicionais e escolhas padrão também passou.
- No Chromium, passaram os dois fluxos de fórmulas do editor. O cenário novo verificou a referência mostrada pelo editor, a atualização da prévia ao trocar a opção, a publicação e a recuperação da fórmula após recarregar.

### Incremento de recursos configuráveis

- Passaram 76 testes focados de backend, 24 de frontend, a verificação de tipos e a geração/verificação dos 183 contratos HTTP. Os arquivos espelhados de migrations passaram no verificador.
- A migration `082` passou por atualização e instalação completa em PostgreSQL portátil. Os testes verificaram fichas antigas, limites, permissão de edição, isolamento entre sistemas, histórico e preservação da capacidade de personagens com uma versão anterior.
- Duas conexões tentaram atualizar o mesmo recurso na mesma revisão. O PostgreSQL aceitou uma alteração, retornou conflito para a outra e gravou uma única entrada no histórico.
- Três cenários passaram no Chromium. O novo fluxo publicou um recurso, criou um personagem, alterou o valor na ficha e conferiu o valor salvo após recarregar.

### Incremento de capacidade calculada

- Passaram 80 testes focados de backend, 28 de frontend, a verificação de tipos e contratos, o build do frontend e quatro fluxos no Chromium. O cenário novo publicou uma fórmula, criou um personagem e confirmou que o editor da ficha respeita o máximo calculado.
- A migration `083` passou por atualização e instalação completa no PostgreSQL 17 portátil. Os testes verificaram arredondamento, mínimo, teto, ajuste para baixo, aumento de capacidade sem recuperação, conflito de revisão, histórico e rollback em caso de erro na fórmula. A concorrência de atualizações manuais continuou produzindo uma única gravação por revisão.

### Incremento de consumo e recuperação

- Passaram 59 testes focados de backend, 28 de frontend, a verificação dos 185 contratos HTTP, a verificação dos imports do cliente e o mapa de migrations. O build do frontend e quatro fluxos no Chromium passaram. O fluxo novo publicou as regras, consumiu e recuperou o recurso, conferiu os limites e verificou o valor persistido após recarregar a ficha.
- A migration `084` passou por atualização e por instalação completa em PostgreSQL 17 portátil. Os testes verificaram permissões, saldo insuficiente, recuperação limitada à capacidade calculada, histórico e preservação da revisão com o recurso cheio.
- Duas conexões tentaram consumir o mesmo recurso na mesma revisão. O PostgreSQL descontou o custo uma vez, gravou uma entrada no histórico e retornou conflito à outra conexão. A regressão de concorrência para ajustes manuais também passou.

### Incremento de referências a recursos

- Passaram 67 testes focados de backend e 28 de frontend, além da verificação dos 185 contratos HTTP, dos imports do cliente, do espelhamento das migrations e do build do frontend.
- Quatro cenários passaram no Chromium com o provedor sintético. O cenário de recursos usou o seletor de referências, confirmou o saldo e a capacidade na prévia e verificou o atributo calculado após consumo, recuperação e recarregamento.
- A migration `085` passou por atualização e instalação completa no PostgreSQL 17 portátil. Passaram oito arquivos focados em fórmulas e recursos. O caso novo verificou referências inválidas, ciclos, limites, valores calculados persistidos e rollback do saldo, revisão e histórico em caso de erro.
- O teste de concorrência confirmou que o saldo e o atributo calculado registraram o resultado de um único consumo entre duas operações sobre a mesma revisão.

### Incremento de referências à progressão

- Passaram 91 testes focados de backend, 27 de frontend e oito cenários no Chromium com o provedor sintético. O novo cenário publicou uma fórmula de progressão, confirmou o resultado inicial e verificou a ficha atualizada após um resgate com XP.
- Passaram a verificação de tipos do backend, o build do frontend, os 185 contratos HTTP, os imports do cliente e o mapa de migrations.
- A migration `086` passou por atualização e instalação completa no PostgreSQL 17 portátil. Passaram dez arquivos SQL focados. Os testes cobriram a curva vinculada a personagens antigos e novos, a atualização de capacidades sem recarga, o resgate diário e o rollback do crédito quando o cálculo falha.
- Duas sessões creditaram XP no mesmo personagem. A segunda esperou pelo bloqueio, e a ficha persistiu o resultado com o total dos dois créditos. As regressões locais de consumo concorrente, resgate diário e prêmios de eventos também passaram.

### Incremento de modificadores permanentes

- Passaram 81 testes focados de backend, 31 de frontend e sete cenários no Chromium com o provedor sintético. O novo cenário configurou um ajuste pelo editor, testou a fórmula na prévia e conferiu os valores original e efetivo na ficha salva.
- Passaram a verificação de tipos do backend, o build do frontend, os 186 contratos HTTP e a checagem do espelhamento das migrations.
- A migration `087` passou por atualização e instalação completa no PostgreSQL 17 portátil. Dez regressões SQL verificaram, entre outros casos, soma de bônus e penalidades, dependências circulares, preservação do valor base, capacidade de recurso derivada e remoção de ajuste por nova publicação. Os testes concorrentes de recursos e créditos de XP também passaram.

### Incremento de efeitos manuais e condições

- Passaram 94 testes focados de backend e 31 de frontend, além da verificação de tipos, do build do frontend, dos 190 contratos HTTP e da verificação do mapa de migrations.
- Passaram nove cenários no Chromium com o provedor sintético. O cenário novo publicou uma penalidade, aplicou-a na ficha, recarregou a página e removeu-a em **Pessoas**. A ficha voltou ao valor esperado e conservou o valor base.
- A migration `088` passou por atualização e por instalação completa no PostgreSQL 17 portátil. Passaram 11 arquivos SQL focados. A regressão cobriu leituras e alterações por papel, deduplicação, efeito sem modificador, restauração da capacidade, rollback de cálculo inválido e preservação das condições da publicação anterior.
- Em duas sessões concorrentes, só uma aplicação avançou a revisão. As regressões de atualização manual e consumo de recursos, e de créditos concorrentes de XP, também passaram.

### Incremento de duração em minutos

- Passaram 95 testes focados de backend, 31 de frontend e nove cenários no Chromium. Um teste de backend excedeu o limite de cinco segundos na primeira execução concorrente com o build e passou na repetição com limite de 12 segundos. Passaram a verificação de tipos, o build do frontend, os 190 contratos HTTP e o mapa de migrations.
- No Chromium, um prazo reduzido no provedor sintético verificou a atualização da ficha aberta e a restauração do atributo ao vencer. O teste também verificou que a remoção manual continuava disponível.
- A migration `089` passou por atualização e instalação completa no PostgreSQL 17 portátil. Passaram oito arquivos SQL focados. O caso novo cobriu o prazo atribuído pelo banco, a revisão antiga recusada, a restauração sem recarga, a preservação do último estado válido quando o cálculo falha e a reconciliação na listagem dos próprios personagens.
- Duas leituras concorrentes observaram uma única revisão de expiração e o mesmo resultado calculado. As regressões concorrentes de recursos, aplicação de condições e XP também passaram.

### Incremento de ativação ao subir de nível

- Passaram 96 testes focados de backend, 31 de frontend, a verificação de tipos, o build do frontend, a verificação dos 190 contratos HTTP e o mapa de migrations.
- Passaram oito cenários no Chromium com o provedor sintético. O cenário do gatilho publicou a condição, verificou que ela começou inativa, resgatou XP e conferiu a condição ativa junto ao atributo recalculado.
- A migration `090` passou por atualização e por instalação completa no PostgreSQL 17 portátil. Passaram dez arquivos SQL focados, incluindo a curva individual do personagem, créditos em lote, resgate diário, preservação da duração, recálculo de capacidades e rollback do crédito quando a ativação falha.
- Duas sessões creditaram XP para o mesmo personagem. O cálculo usou o total consolidado e a condição recebeu uma única revisão. Passaram também as regressões concorrentes de recursos, efeitos manuais e expiração.

### Incremento de gatilhos por saldo de recurso

- Passaram 97 testes focados de backend, 31 de frontend, a verificação de tipos do backend, o build do frontend, os 191 contratos HTTP e o mapa de migrations.
- Oito cenários passaram no Chromium com o provedor sintético. O cenário novo confirmou condições publicadas para os dois sentidos, ativação por consumo e recuperação, e persistência da ficha após recarregar.
- A migration `091` passou por atualização e instalação completa no PostgreSQL 17 portátil. Passaram dez arquivos SQL focados. A regressão de saldo cobriu limites inválidos, consumo e recuperação ao atingir o limite, ajustes manuais, reativação após remoção, prazo preservado, rollback de fórmulas e prevenção de disparos por recálculo de capacidade.
- Duas sessões consumiram o mesmo recurso sobre a mesma revisão. O saldo e o histórico registraram uma única mudança e a condição recebeu uma única revisão. As regressões concorrentes de XP, condições manuais e expiração também passaram.

### Incremento de gatilhos por atributo base

- Passaram 104 testes focados de backend, 31 de frontend, a verificação de tipos, o build do frontend, os 194 contratos HTTP e o mapa de migrations.
- Após corrigir o contrato que recebe a revisão do servidor, nove cenários passaram no Chromium com o provedor sintético. O cenário novo editou um valor base na própria ficha, conferiu a condição ativa e o atributo calculado, e verificou a persistência após recarregar.
- A migration `092` passou por atualização e instalação completa no PostgreSQL 17 portátil. Passaram 11 arquivos SQL focados. A regressão verificou cruzamentos nos dois sentidos, inclusive um limite decimal, campos calculados protegidos, primeiro preenchimento sem ativação, rollback e preservação do valor base com modificadores.
- Duas sessões alteraram o mesmo atributo na mesma revisão. Uma edição gravou o valor e aplicou a condição. A outra recebeu conflito. Passaram também as regressões concorrentes de recursos, condições manuais, XP e expiração.

### Incremento de gatilhos de descanso

- Passaram 111 testes focados de backend, 31 de frontend, a verificação de tipos, o build do frontend, a verificação dos 196 contratos HTTP e o mapa de migrations.
- Quatro cenários passaram no Chromium com o provedor sintético. O cenário novo publicou o gatilho, perdeu a primeira resposta de descanso de propósito, conferiu que a nova tentativa reutilizou o identificador e verificou a ficha recalculada após recarregar.
- A migration `093` passou por instalação completa e atualização no PostgreSQL portátil. Passaram seis arquivos SQL focados. A regressão verificou a permissão do próprio personagem, o prazo preservado, a repetição após remoção do efeito e o rollback completo quando o cálculo falha.
- Duas sessões enviaram a mesma solicitação de descanso. Ambas receberam o mesmo resultado, com um único registro e uma única aplicação da condição.

### Incremento de recuperação de recursos por descanso

- Passaram 99 testes focados de backend, 16 de frontend, a verificação de tipos, o build do frontend, os 196 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. Os cenários cobriram recuperação até o máximo calculado em uma ficha sem condições, regressão de consumo e recuperação manual, e recuperação fixa com ativação de condição após a perda da primeira resposta.
- A migration `094` passou em instalação completa e atualização no PostgreSQL portátil. Quatro arquivos SQL focados passaram. A regressão confirmou o histórico, o limite, a ativação por saldo, a compatibilidade de solicitações anteriores e a reversão de todos os efeitos da operação quando a fórmula falha.
- Duas sessões enviaram a mesma solicitação. Houve um único lançamento de recuperação no histórico, com a mesma resposta para ambas.

### Incremento de ações configuráveis da ficha

- Passaram 101 testes focados de backend, 16 de frontend, a verificação de tipos, o build do frontend, os 199 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O novo cenário publicou uma ação livre e uma ação com custo, simulou a perda da primeira resposta e verificou que a repetição consumiu o recurso uma única vez. Um novo pedido com saldo insuficiente preservou o saldo.
- A migration `095` passou em instalação completa e atualização no PostgreSQL portátil. Quatro arquivos SQL focados passaram. Os cenários confirmaram o vínculo à versão publicada, a validação de custos do jogador, o isolamento por personagem, a ativação de um gatilho de saldo e a reversão completa quando uma fórmula falha.
- Duas sessões executaram a mesma solicitação. Ambas receberam a confirmação e o banco registrou uma execução e um débito.

### Incremento de rolagens nas ações da ficha

- Passaram 102 testes focados de backend, incluindo as rotas da mesa de voz, 16 de frontend, a verificação de tipos, o build do frontend, os 201 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O cenário novo publicou uma rolagem de dois d6 com modificador negativo e verificou que, após perder a primeira resposta, a ficha recebeu os mesmos dados e total com um único débito.
- A migration `096` passou em instalação completa e atualização no PostgreSQL portátil. Quatro arquivos SQL focados passaram. Os testes verificaram os limites de configuração, a compatibilidade com execuções anteriores, a persistência do total e a ausência de rolagem para uma execução recusada.
- Duas sessões enviaram a mesma solicitação. Ambas receberam os mesmos dados e o mesmo total, com um único débito.

### Incremento de atributos nas rolagens de ação

- Passaram 92 testes focados de backend, 16 de frontend, a verificação de tipos, o build do frontend, os 201 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O cenário de ações publicou uma rolagem vinculada a um atributo fracionário, exibiu sua contribuição no total e verificou a mesma resposta e um único débito após perder a primeira resposta.
- A migration `097` passou em instalação completa e atualização no PostgreSQL portátil. Quatro arquivos SQL focados passaram. Os testes cobriram bônus e penalidades, efeitos vencidos, leitura anterior ao gasto, atributo vazio e rejeição de totais fora da faixa segura.
- Duas sessões receberam os mesmos dados, valor do atributo e total para uma única execução registrada.

### Incremento de seleção de dados nas rolagens de ação

- Passaram 93 testes focados de backend, 16 de frontend, a verificação de tipos, o build do frontend, os 202 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O cenário de ações verificou a rejeição de uma quantidade excessiva, publicou uma seleção dos dois menores dados, conferiu a composição do total e simulou a perda da primeira resposta.
- A migration `098` passou em instalação completa e atualização no PostgreSQL portátil. Quatro arquivos SQL focados passaram. Os testes cobriram os dois sentidos da seleção, valores repetidos, compatibilidade com rolagens antigas e preservação do débito e do resultado em solicitações concorrentes.

### Incremento de repetição condicional de dados

- Passaram 94 testes focados de backend, 16 de frontend, o build do frontend, os 203 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O cenário de ações confirmou a exibição dos valores iniciais e substitutos, a seleção posterior à repetição e o mesmo resultado após perder a primeira resposta.
- A migration `099` passou em instalação completa e atualização no PostgreSQL portátil. Quatro arquivos SQL focados passaram. Os testes cobriram os dois limites inclusivos, a substituição única, a preservação dos dados fora da condição e um único débito sob concorrência.

### Incremento de resultados críticos

- Passaram 95 testes focados de backend, 16 de frontend, a verificação de tipos, o build do frontend, os 205 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O cenário de ações publicou os dois limites e mostrou sucesso e falha críticos na mesma rolagem, após repetição e seleção de dados.
- A migration `100` passou em instalação completa e atualização no PostgreSQL portátil. Quatro arquivos SQL focados passaram. Os testes confirmaram a rejeição de limites sobrepostos, o uso dos dados mantidos, a independência em relação ao total e a preservação da classificação após repetição da solicitação.

### Incremento de histórico de ações da ficha

- Passaram 96 testes focados de backend, 16 de frontend, a verificação de tipos, o build do frontend, os 207 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O cenário de ações verificou o histórico vazio, as entradas de uma ação livre e outra com custo, o resultado crítico, a ausência de duplicatas após reenvio e a consulta depois de recarregar.
- A migration `101` passou em instalação completa e atualização no PostgreSQL portátil. Quatro arquivos SQL focados passaram. A regressão confirmou a restrição ao jogador do personagem e a paginação estável com datas iguais e um registro novo entre páginas.

### Incremento de compartilhamento na mesa de voz

- Passaram 71 testes focados de backend, 6 de frontend, a verificação de tipos, o build do frontend, os 208 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O cenário de ações comprovou que o chat começa vazio, recebe a rolagem após o compartilhamento manual e mantém uma mensagem após repetir o pedido.
- A migration `102` passou por instalação completa e atualização no PostgreSQL portátil. Três arquivos SQL focados passaram. A regressão cobriu permissões, mesa fechada, isolamento por sistema, conteúdo derivado do resultado salvo e reenvio após remoção da mensagem.
- Duas sessões compartilharam simultaneamente a mesma execução. Ambas obtiveram o mesmo identificador, com uma mensagem registrada.

### Incremento de dificuldade nas rolagens

- Passaram 109 testes focados de backend, 16 de frontend, a verificação de tipos, o build do frontend, os 208 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O cenário de ações publicou uma dificuldade igual ao total final e confirmou o sucesso na ficha, no histórico e no chat da mesa.
- A migration `103` passou em instalação completa e atualização no PostgreSQL portátil. Os testes SQL cobriram dificuldades negativas, falha abaixo do limite e classificação crítica preservada. Duas sessões receberam o mesmo resultado e o mesmo total, com um único débito.

### Incremento de condições por resultado de ação

- Passaram 110 testes focados de backend, 16 de frontend, a verificação de tipos, o build do frontend, os 209 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O cenário de ações publicou uma condição de sucesso, verificou a ativação na ficha e confirmou que o histórico exibe a condição aplicada após recarregar.
- A migration `104` passou em instalação completa e atualização no PostgreSQL portátil. Quatro arquivos SQL focados passaram. Os testes confirmaram ativação por sucesso e falha, preservação de duração, reversão total por fórmula inválida e um único débito e ativação sob concorrência.

### Incremento de usos por descanso

- Passaram 112 testes focados de backend, 16 de frontend, a verificação de tipos, o build do frontend, os 210 contratos HTTP e o mapa de migrations.
- Três cenários passaram no Chromium. O cenário de ações conferiu o contador antes e depois da execução, o bloqueio ao esgotar, a restauração no descanso e a preservação dos usos quando falta recurso.
- A migration `105` passou em instalação completa e atualização no PostgreSQL portátil. Cinco arquivos SQL focados passaram. Os testes confirmaram que só uma execução concorrente gasta o último uso e que um reenvio de descanso conserva os usos gastos depois dele.
