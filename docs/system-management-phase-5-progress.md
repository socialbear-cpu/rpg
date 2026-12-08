# Ledger — plano: docs/superpowers/plans/2026-12-07-system-management-phase-5.md
# Ledger — Fase 5: configurações avançadas

## Estado atual

Desenho aprovado pelo usuário (“Aprovado”). Execução inline em andamento. Código de produto, contratos, banco e dependências não alterados nesta fase. Sem commits, Docker, servidores novos ou chamadas ao banco remoto.

## Evidências e contexto

- User: “ok, siga para fase 5”, após exigir custo financeiro zero. Fase4 aceita para avançar, mantendo ressalva de validação remota do relatório.
- Pedido original5.1–5.5 comparado com schema/migrações e consumidores. Público/senha, convites sociais, admissão, auditoria básica, transferência e lifecycle existem. Não foi localizado mecanismo geral de módulos nem exportação/restauração administrativa por sistema.
- Desenho: docs/system-management-phase-5.md. Reutiliza arquitetura e padrões; políticas novas são propostas expressas do implementador, não decisões já aprovadas.
- Revisão de viabilidade única, somente leitura: phase5_design_check, resultado “nothing important left”. Sem testes mutáveis/servidores ou alterações do revisor.
- Skill de brainstorming aplicada ao desenho; plano técnico de execução virá após aprovação do desenho, preservando execução inline usada nas fases anteriores.
- Referências Supabase consultadas: changelog, RLS e funções; não adotar serviço de flags, auditoria, backups ou versionamento externo. Não validar cobrança existente por suposição.
- Restrição financeira: sem serviços pagos/assinaturas/APIs tarifadas/upgrades/excedentes automáticos. Infraestrutura existente sem auditoria financeira; nenhum recurso provisionado.
- Reutilização de UI/tokens atuais; localidades essenciais por serem espaço de texto/voz; XP/progressão propostos em controle conjunto. Usuário decide essas propostas ao revisar.
- Item5.4 diz “Planejar”: estratégia de exportação/backup/restore e integração da transferência existente, sem endpoint de restauração nesta fase.

## Validação desta etapa

Inspeção estática do código e revisão do desenho; verificar links locais/checklist e git diff --check. Não executar suites por alteração exclusivamente documental nem reutilizar resultados da Fase4 como testes da Fase5.

## Preflight de execução
- Aprovação explícita preservada para todas as tarefas do desenho; o plano técnico concretiza assinaturas e testes sem ampliar escopo.
- Task1→2: access_mode/estado e lock do sistema antecedem gates de módulos; sem conflito.
- Task1/2→3: writes administrativos produzem resource/changes whitelist, sem payload bruto; auditoria não muda autorização.
- Task1/3→4: transferência usa mesmo lock e auditoria sem mudar titularidade por Admin; preservar emailrecente.
- Ruling: manter plano/ledger em docs e ferramentas nativas Windows, sem commits nem helpers POSIX — respeitar restrições já aprovadas — limitação: documentação compõe o diff.
- Task1: em andamento; SQL084/085 a reproduzir RED antes de código.

## Task1 — acesso e convites em integração
- SQL084/085 RED função ausente→GREEN:4modos, membros preservados, bloqueio direto de personagem, quota/pedidos, validade/revogação/reenvio e User no aceite. Fixture de Admin/1h reproduziu RED na primeira versão e passou na migração atual.
- HTTP6/6 RED404→GREEN; notificação cancelada REDschema→GREEN1/1. UIacesso2/2 e entrada2/2 REDcomponente ausente/senha indevida→GREEN; convite exige ação explícita.
- Nova instalação expôs erro de geração por substituição JS de dólar; corrigido usando callback literal e repetido SQL084/085 GREEN. Tipos passaram após alinhar contrato HTTP manual de sistemas e resposta409 legada.
- Validade relativa em horas calcula prazo no servidor para suportar limite1h sem depender do relógio do cliente; mantém expires_at absoluto como alternativa contratual, sem aceitar ambos.
- Corridas e upgrade ainda pendentes; não marcar Task1 completa.

- Corridas reais passaram: troca de modo/ingresso ok/approval_required, troca/INSERT personagem ok/forbidden, revogar/aceitar ok/conflict e aceitar/revogar accepted/conflict; membership User ativa única.
- Upgrade070→071 passou: senhas/participações/personagens/carteiras/pedidos preservados e convites antigos com validade finita. Migration-map79/82. SQL070/079 continuam GREEN com fixtures que explicitam approval e ingresso privilegiado autorizado.
- UIrevogação1/1; proteção de rascunho reproduziu RED ao fechar convite; correção em validação.

- Task1: complete — SQL084/085, regressões070/079, corridas phase5-access-concurrency, upgrade070→071, HTTP7/7 e UI6/6 passaram. Root typecheck passou. Regressão integrada/Chromium ficam no fechamento.
- Task2: em andamento — inventário de funções/tabelas em .test-tools/phase5-module-surface.json; nada delegado a implementadores.

## Task2 — núcleo SQL e contratos em integração
- SQL086/087 RED RPC ausente→GREEN: defaults, dependências sem cascata, revisão, core de personagem com módulos off, bloqueio de RPC/REST e dados preservados.
-72 envolve funções PL/pgSQL em guard externo para não ser engolido por EXCEPTION legado; normaliza terminador de corpos com/sem ponto e vírgula. Testes repetidos GREEN após corrigir a composição de blocos.
- Superfícies e parâmetros reais inventariados; Trocas atuais transportam itens, sem moeda: dependem de Inventário, sem criar trocas monetárias novas.
- Banco de trabalho atual rpg_phase5_tests_access_final tem071+072 aplicadas. Fontes canônicas071/072 espelhadas; mapa071 atualizado, mapa072 ainda pendente.
- HTTPmódulos e tradução de erro RED4/4; implementação escrita, validação em andamento. Backend novo expõe flags no contrato GameSystem, sem dependência externa.
- PendentesTask2: popup/listas globais e RLSproducts/purchases; UIconfig/ocultação; mais testes de dependências/concorrência; instalação fresca e regressões. Task3–5 não iniciadas.

- HTTPmódulos3/3 e erro403 de módulo1/1 RED→GREEN; UIprévia2/2 e visibilidade1/1 passaram. Contexto tipado aplicado a saguão real texto/voz, legado, eventos/loja/comunidade/recompensas/inventário/ficha.
- SQL090 passou: troca pendente impede desligamento, configuração de prêmio exige Inventário, evento em andamento impede desligamento, XP diário exige Experiência e helper de grant não paga quando desligado.
- Fonte072 ampliada para produtos/compras, popups e filtro global de trocas; banco de trabalho ainda tem versão inicial072, nova instalação a seguir.

- Nova instalação rpg_phase5_tests_modules com071/072 atuais passou após corrigir ambiguidade de variável SQL no patch de popup; SQL060–087+090 todos GREEN (29 arquivos). Banco anterior access_final tem072 inicial; usar modules daqui em diante.
- Contexto frontend de módulos integrado; tipagem de children opcional corrigida para createElement. Checagem de tipos e regressão HTTP em execução. Native corridas de módulos a seguir.

- Task2: complete — SQL086/087/090 passaram; HTTP4/4, UI3/3 e tipos raiz passaram; integração HTTP afetada72/72 passou. Corridas reais completas: módulo/claim ok/disabled e claimed/ok; módulo/finish conflict/ok; módulo/compra ok/disabled e purchased/ok; módulo/troca conflict/accepted. Saldo3→2, estoque5→4, XP7 e um item transferido preservados.
- Limpeza inicial da fixture de corrida detectou FK de daily_login_claims; corrigida a ordem local de exclusão, removida exclusivamente a fixture identificada e repetida a corrida completa com exit0. Nenhuma falha do produto nesse ponto.
- Privilégios diretos modules/access_mode UPDATE=false. Migration-map072 atualizado; banco de trabalho atual rpg_phase5_tests_modules, fontes071/072 completas.
- Task3: iniciando auditoria; revisões088 e089 ainda não existem. Próxima tarefa é escrever teste088 RED, depois migração073 pela CLI; não confundir revisõesSQL com números dos testes.

- Regressão frontend inicial:659/660, única expectativa de ajuda ainda dizia que todo privado usa senha; texto aprovado agora inclui convite/aprovação. Expectativa ajustada e foco a repetir.
- Teste adicional087 reproduziu bloqueio indevido da leitura administrativa de recompensas com Eventos off: contrato legado usa get, não read; corrigido guard e espelho, fonte/banco modules alinhados.

## Task3 — auditoria
- Notas de implementação persistidas em .test-tools/phase5-audit-design-notes.md; teste088 escrito antes da migração.
- Ruling: agrupar alterações da mesma ação/recurso/ator/transação na auditoria resumida e ignorar duplicatas básicas dos RPCs — evitar eventos duplicados pelos triggers novos e caminhos antigos — limitação: etapas intermediárias dessa ação ficam nos históricos de domínio já preservados, não em linhas duplicadas do resumo.

- Auditoria SQL088, regressão SQL060–088+090, HTTP3/3, UI2/2 e tipos passaram. Regressão detectou ID numérico de histórico tratado como UUID; conversão limitada a UUID válido e testes repetidos GREEN. Task3 integrada; fechamento global ainda pendente.
- Task4: SQL089 reproduziu erro ao aceitar como sancionado; migração074 revalida membro ativo e titular sob lock do sistema, mantém e-mail recente e impede tomada por Admin. SQL089 GREEN; integração HTTP/UI em andamento.
- Execução interrompida por indisponibilidade da revisão automática (limite de uso), sem executar a chamada rejeitada; usuário pediu siga e retomada autorizada funcionou.

- Task3: complete — SQL088 e regressão060–088+090 GREEN; HTTP3/3, UI2/2, tipos. Fonte073 corrigida para IDs numéricos e espelhada.
- Task4: complete — SQL089, HTTP2/2 e UI2/2 passaram; e-mail reutilizado; corridas reais request/request created/already_pending, remoção/aceite ok/invalid_member e aceite/aceite accepted/not_found. Plano operacional entregue em system-management-data-operations.md; sem restore/dump real.
- Task5: instalação completa e upgrade070→074 passaram, dados legados preservados e auditoria antiga version0/changesnull. SQL060–090(31 arquivos) passou. Backend494/494 com testTimeout15000, frontend664/664; execução anterior backend teve timeout5000 e foi substituída pela repetição integral GREEN. CSS8larguras passou. Chromium em execução.

- Integração: Chromium51/51, CSS8larguras, frontend664/664, HTTP494/494+foco transferência3/3, SQL31, upgrade070→074, máximo500 e concorrências passaram. Revisão final única iniciando com pacote .test-tools/phase5-review-package.md; revisão somente leitura. Nenhum serviço remoto ou produção tocado.

- Inspeção visual360px identificou botões novos com estilo padrão do navegador; classes button primary/secondary existentes aplicadas aos cinco componentes novos, sem CSS global ou alteração de comportamento. Repetição Chromium focada prevista.

## Revisão final — classificação antes do passe único
- Critical: convite de sala concede ingresso por ex-Owner; transferência de sistema sem titular passa em comparação NULL; Admin pode apagar comprovante financeiro via Data API. Todos exigem correção.
- Important: Trocas usa seletor de recompensas e perde sistemas elegíveis; consolidação da auditoria perde campos e aprovação vira cancelamento. Ambos exigem correção.
- Final: minor (deferred): filtro de destinatário ausente na UI de convites; prévia bloqueada de módulos não recalcula após mudança externa; reenvio registra convite expirado como cancelado.
- Final: Ruling: produção/staging/faturamento remoto fora desta entrega — autorização limita execução a fixtures locais e conector remoto já indisponível — limitação: operação remota e cobrança existente permanecem não verificadas.
- Final: Ruling: restauração real permanece somente planejada — item5.4 aprovado pede plano, não endpoint ou restauração — limitação: não há garantia de recuperação ensaiada com dados reais.
- Final: Ruling: testes e inspeção visual executados pelo implementador — revisor é somente leitura e evidências estão nos logs — limitação: revisão não reproduziu esses testes.

- Passe único: RED nos cinco achados observado;075 adiciona comprovação de aprovação de ingresso, bloqueia takeover NULL, revoga escrita financeira direta e corrige audit por campo/approve_invite; seletor de Trocas agora lê sistemas elegíveis sem consultar agenda diária. SQL091–094 e unidade Trocas1/1 GREEN.
- Ruling: convites pendentes externos legados sem prova de aprovação voltam a pending_owner_approval — esquema antigo não registra o aprovador e o aceite não pode adivinhar autorização — limitação: titular/Admin precisa reaprová-los; aceitos e membros ativos ficam preservados.

- Final review:3Critical e2Important corrigidos em passe único RED→GREEN, sem segunda revisão; três menores adiados. Migração075 espelhada e mapa atualizado. Backend497/497, frontend665/665, Chromium51/51 (2.6min), SQL35arquivos e segurança091–094; upgrade070→075, corridas4+6+3 e máximo500 passaram após075.
- Contratos179, tipos raiz, teste wire/OpenAPI5/5, migration-map83/86, CSS8larguras e git diff --check passaram. Gerador aceita null explícito do contrato do seletor de Trocas; erro Unsupported HTTP type:null reproduzido antes da correção.
- Task5: complete — relatório system-management-phase-5-delivery.md e checklist atualizados. PostgreSQL parado; portas55439/41900/41901 sem listeners; checkout principal limpo e worktree preservado. Sem commits, merge, deploy, produção ou persistência remota; nenhuma contratação. Aguardar avaliação do usuário antes de outra fase.
