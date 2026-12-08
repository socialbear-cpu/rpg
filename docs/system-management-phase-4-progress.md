# Ledger — plano: docs/superpowers/plans/2026-12-07-system-management-phase-4.md

Fase 4 e políticas aprovadas pelo usuário em 07/12/2026 ("sim"). Execução integral 1–6, inline, com revisão independente única ao final. Sem Docker, commits, merges, deploy, produção ou persistência remota.

## Preflight

- Worktree já isolado: codex/management-phase-1, base 61f3f291; preservar alterações não commitadas das fases 1–3. Checkout principal permanece limpo.
- Baseline: backend 442/442, frontend 640/640; layout CSS corrigido e oito larguras Chromium verificadas.
- Interface 1→2: ocorrência tem ID/revisão/fuso/status/capacidade; inscrições usam o mesmo ID e bloqueio da ocorrência.
- Interface 2→3: inscrição não prova presença; somente presença validada entra em concessão única. Plano de recompensa congela no início.
- Interface 1→4/6: referência editorial de evento deve ser do mesmo sistema, preservando ocorrências e histórico.
- Interface 4→5/6: publicações/revisões são reutilizadas por mural/regras/diário; votos/pedidos têm autorização e unicidade próprias.
- Integrações: overview não deve serializar SELECT * após ampliar eventos. Fontes XP não aceitam valor arbitrário no helper legado. Entrada não reativa sancionados nem eleva cargos.
- Ruling: manter ledger em docs e ferramentas nativas Windows, como nas fases anteriores — preservar auditabilidade sem shell POSIX nem commits — limitação: ledger integra o diff.
- Documentação Supabase: changelog e functions consultados; RPC/SECURITY DEFINER com search_path fixo e grants mínimos, sem novo serviço.

## Tarefas

1.Agenda/ciclo de vida: completa (ver evidências abaixo).
2.Recorrência/vagas/presença: completa (ver evidências abaixo).
3.Recompensas/notificações: completa (ver evidências abaixo).
4.Mural/fixados/regras: completa (ver evidências abaixo).
5.Enquetes/sugestões/entrada: completa (ver evidências abaixo).
6.Diário/acontecimentos: completa (ver evidências abaixo).

## Evidências

Adicionar comandos e resultados observados; não marcar tarefas completas por inferência.

### Tarefa 1 — implementação e verificações parciais
- Contratos/schema: 8/8; rotas novas: 10/10; rotas legadas adaptadas: 14/14 (RED 7 falhas → GREEN 14); UI/modelo agenda: 4/4. Typecheck raiz passou antes da adaptação legada; será repetido na integração.
- SQL 065 aplicado no PostgreSQL local rpg_phase4_tests; agenda, conflito, ciclo, gap/fold DST e permissão passaram em transação com rollback.
- Ruling: exclusão física apenas de ocorrência programada sem inscrição nem alteração posterior à criação; a auditoria inicial é preservada — interpretar “sem histórico” literalmente impediria excluir qualquer criação auditada — limitação: o registro excluído conserva trilha editorial privada.
- Ruling: calendário recebe contagens diárias sobre todas as páginas e diálogo paginado do dia — janela exclusiva e fuso explícito evitam truncamento silencioso — limitação: consulta adicional ao abrir o dia.
- Navegador, upgrade e regressões integradas ainda pendentes; tarefa 1 não declarada completa.

### Tarefa 2 — implementação e verificações parciais
- SQL 066: mensal com dia inexistente, prévia sem persistência, limite 52, reenvio idempotente, presença Owner, cancelamento tardio e edição futura preservando IDs/iniciadas passaram com rollback.
- Conexões PostgreSQL reais: última vaga ok/full com bloqueio observado; mesmo reenvio ok/ok e uma inscrição. Runner event-participation-concurrency passou e limpou fixtures locais.
- Contratos 3/3 e rotas 3/3 RED→GREEN; typecheck raiz passou; agenda UI/modelo 4/4 após integração.
- Ruling: contagem de recorrência representa períodos candidatos; mês sem dia é pulado, horários inexistentes permitem pular explicitamente, repetidos exigem offset — mantém a cadência sem deslocar datas — limitação: uma série pode ter menos ocorrências que períodos.
- Ruling: edição de futuras atualiza os horários nas datas existentes e demais dados sem excluir/recriar ocorrências — preserva IDs/inscrições; iniciadas/passadas ficam intactas — limitação: mudar a frequência exige criar outra série.
- UI de recorrência/participação adicionada; verificações de navegador e corridas com sanção ainda pendentes.

### Tarefa 3 — em andamento
- SQL 067 RED função ausente → GREEN snapshot congelado de item/moeda/XP, fonte desligada bloqueia tudo, repetição não duplica, fonte renomeada/revalorada não muda snapshot.
- Falha injetada após créditos no ledger XP: retorno bloqueado e zero carteira/inventário/concessão parcial; rollback observado.
- RPC/contratos/UI de configuração, notificações e corridas ainda pendentes.

### Tarefa 3 — integração parcial
- Rotas de recompensas 3/3 RED 404 → GREEN; typecheck raiz passou. Configuração via catálogo paginado e fontes existentes, snapshot legível, rascunho protegido, filtro de transações event_reward e notificação interna tipada integrados.
- Fonte desabilitada e falha após crédito comprovadas no SQL. Corridas de finalização, sanção/overflow e carga máxima ainda pendentes.

### Tarefa 4 — implementação e verificações parciais
- SQL 068 RED função ausente → GREEN: rascunho separado, membro sem acesso ao draft, publicação, revisão conflitante, arquivo e quatro revisões retidas.
- HTTP 3/3 RED 404 → GREEN: paginação escopada, limite de conteúdo e resposta inválida fechada.
- UI mural/regras com editor, fixar/publicar/arquivar/histórico; leitura no saguão em carregamento lazy. Referências a evento/localidade reutilizadas; membro abre localidade pelo caminho já autorizado de conversas.
- Ruling: conteúdo editorial é texto simples escapado pelo React, sem interpretar HTML — preserva segurança e limites existentes — limitação: formatação rica fica fora desta fase.
- Navegador e testes de regras/isolamento ampliados ainda pendentes.

### Tarefa 5 — implementação e verificações parciais
- SQL 069 e 070 RED RPC ausente → GREEN: votos alteráveis antes de fechar, opções congeladas, agregado oculto até fechar, um voto/usuário, sugestão/resposta, pedido único, reenvios idempotentes, aprovação User e bloqueio de removido.
- HTTP comunidade participativa 3/3 RED 404 → GREEN; UI integrada para enquetes, sugestões e análise de pedidos; solicitação na tela protegida e dashboard para externos. Notificações de resposta/decisão tipadas.
- UI comunitária: 4/4 testes de ferramentas conforme papel, HTML como texto, conflito preservando rascunho e voto falho preservando escolha; agenda mais comunidade 6/6.
- Ruling: quotas de entrada são 3/sistema/24h, 10 totais/24h e 5 pendentes globais — a política aprovada exigia quota sem número; limites explícitos e serializados por usuário reduzem spam — limitação: grupos com muita rotatividade podem precisar ajustar limites posteriormente.
- Ruling: sugestões são visíveis ao autor e Owner/Admin, com histórico — mínimo de divulgação compatível com acompanhamento administrativo — limitação: membros não acompanham sugestões alheias nesta fase.
- Corridas reais de voto/admissão, quota e isolamento ampliado ainda pendentes.

### Tarefa 6 — implementação e verificações parciais
- SQL 071 RED filtro timeline ausente → GREEN: vínculo estrangeiro rejeitado, diário publica pelo modelo 068, timeline seleciona narrativa e correção/arquivo conservam evento e quatro revisões.
- Diário/acontecimentos/timeline integrados às mesmas publicações, com paginação e filtros por vínculo no gerenciamento; links de evento usam leitura escopada, localidade abre conversa com autorização existente.
- Nenhuma migração duplicada para o diário. Browser e regressão integrada ainda pendentes.

## Verificação integrada em andamento
- Instalação completa em rpg_phase4_tests_fresh passou depois de corrigir delimitador DO na 066 (o ensaio do zero expôs erro não detectado na atualização de funções). SQL 065–071 passou no banco novo; 072 gates/grants/isolamento também passou.
- Upgrade 064→070 em rpg_phase4_tests_upgrade preservou IDs/instantes/started_at/progressão/saldos; nenhum RSVP ou prêmio inferido.
- 500 membros/presenças: 500 concessões, 500 XP ledgers, 500 itens, saldo total 500,00; finalização local 2506 ms, tudo revertido.
- Corridas event-community-concurrency: finish ok/conflict; sanção/inscrição ok/forbidden; dois votos ok/ok; mesmo voto ok/conflict; fechar/votar ok/conflict; mesma aprovação ok/ok; uma membership User e uma notificação.
- Frontend completo 648/648 após corrigir provedores de rascunho montados prematuramente nos cartões (5 falhas de recência RED → 11/11 foco → suite GREEN). Novos testes de pedido ainda serão incluídos no fechamento.
- Backend sem contenção passou 476 testes, restando somente novo RED de offset fixo como fuso; corrigido e foco 9/9 passou. Repetição integral em execução.
- CSS legado: oito larguras Chromium 360/520/650/651/760/761/768/1440 passaram sem overflow. Browser F4: 10/11; último cenário esperava diálogo de recompensas permanecer após salvar, mas a listagem recarrega; fechamento agora explícito e cenário ajustado à confirmação bem-sucedida, pendente repetição.
- pgTAP staging 027 adaptado às escritas por RPC passou com overlays 055/058–070 dentro de BEGIN=1 COMMIT=0 ROLLBACK=1. Regressões 011/013/016/017/040 também passaram. Postflight inicial: zero fixtures, overlays ausentes, última versão 20261206004158 inalterada; repetir postflight final.
- Melhorias verificadas RED→GREEN: capacidade abaixo de inscrições devolve conflict; offset RPC exige JSON inteiro; histórico de regras do membro inclui versões publicadas anteriores sem drafts.

- Backend completo: 477/477, maxWorkers=1, sem timeouts após isolar contenção; frontend 648/648 mais foco de pedidos 2/2; tipos raiz, contratos 164 tipos e API type-only passaram.
- Revisão própria de compatibilidade: múltiplas variantes de inventário reproduziram subconsulta com mais de uma linha; corrigido para pilha metadata={} e teste 067 GREEN.
- Exclusão de conta existente reproduziu FK impeditiva em participação; corrigida a cascata das relações pessoais, com resultado agregado congelado ao fechar enquete. Teste 073 RED FK → GREEN; 069 repetido GREEN.
- Ruling: exclusão explícita de conta segue as cascatas pessoais já existentes (inscrições/votos/sugestões/pedidos/concessões do personagem), preservando ocorrência/publicações/auditoria e totais de enquetes encerradas — evitar bloquear o fluxo de conta e manter resultados fechados estáveis — limitação: o detalhe pessoal removido não fica navegável na comunidade.
- Regra histórica 027 continua pgTAP, adaptada ao contrato RPC e à proibição de exclusão de ocorrência editada; nenhuma mudança em migrações históricas.

## Gate das tarefas — implementação concluída
- Task 1: complete — schemas 9/9, HTTP novas 10/10 + legadas 14/14, UI/modelo 4/4; SQL 065/027 e browser mês/semana/lista/ciclo/conflito 360/768/1440 passaram.
- Task 2: complete — contratos 3/3 e rotas 3/3, SQL 066 com atualização futura estável, contenção real última vaga/replay/sanção e browser de série/participação passaram.
- Task 3: complete — rotas 3/3, SQL 067/073, falha após crédito/overflow/sanção/personagem/variantes, finish concorrente e 500 concessões; browser de plano congelado passou.
- Task 4: complete — rotas 3/3, UI comunidade 4/4, SQL 068/072, browser publicar/fixar/histórico/arquivar em três larguras passou; histórico público de regras anteriores corrigido RED→GREEN.
- Task 5: complete — HTTP 3/3, UI pedidos 2/2, SQL 069/070/072/073, quota/privacidade/sanção/corridas de voto e admissão; browser enquete e sugestão de membro passou.
- Task 6: complete — SQL 071, publicação compartilhada, referências escopadas, correção/arquivo mantendo ocorrência; browser diário e timeline passou.
- Integração: Chromium 47/47, SQL 060–073 em nova instalação local, pgTAP staging 011/013/016/017/027/040 com rollback, postflight final zero fixtures/overlays e histórico inalterado.
- Build foi executado pelo harness Chromium com Next production; git diff --check passou. Suíte frontend completa de fechamento e revisão única independente a seguir.


## Revisão única independente — correções finais
Revisor phase4_final_review concluiu revisão somente leitura; nenhum Critical, oito Important e cinco Minor. Não executou testes mutáveis, serviços ou inspeção visual; essas verificações são responsabilidade do implementador. Sem segunda revisão.

### Classificação pelo efeito no usuário
- Important mantidos: exclusão integral com referências; remoção de item de prêmio congelado; perda de edição concorrente na série; offset de DST compartilhado; autorização calculada antes do lock; exposição de localidade restrita/sem nome e publicação sem revalidação; texto direto incompatível com contratos; pedido pendente após outra entrada autorizada.
- Minor→Important: plano vazio podia bloquear finalização sem prêmio; histórico de regras paginado fora da cronologia; edição só de texto alterava segundos/frações legados. Afetam conclusão de evento, confiabilidade do histórico e preservação de horários, respectivamente.
- Final: minor (deferred): auditoria editorial privada da enquete inclui a escolha do próprio ator ao fechar, sem exposição pública.
- Final: minor (deferred): evento programado cuja data passou ainda não tem indicador específico de atraso.

### Passe único de correções — evidências já observadas
- Final: fixed exclusão do sistema — 074 RED FK→GREEN, remoção ordenada de registros/referências antes de chats. Suítes do passe: backend478/478,frontend651/651,Chromium48/48.
- Final: fixed item referenciado pelo plano/snapshot — 075 RED exclusão aceita→GREEN, FKs escopadas protegem exclusão inclusive concorrente. Suítes do passe: backend478/478,frontend651/651,Chromium48/48.
- Final: fixed perda de edições futuras e DST — 076 RED→GREEN, revisão da série e prévia/escolha por ocorrência; horário repetido exige escolha explícita, edição concorrente rejeita lote. Suítes do passe: backend478/478,frontend651/651,Chromium48/48.
- Final: fixed autorização após espera — phase4-authorization-concurrency RED ok indevido→GREEN archived/forbidden e accepted/forbidden. Suítes do passe: backend478/478,frontend651/651,Chromium48/48.
- Final: fixed localidade restrita e nome — 077 RED nome ausente→GREEN; leitura legada via RPC, coluna privada sem SELECT direto; 083 conteúdo/histórico/publicação revalidam permissão e arquivo. Suítes do passe: backend478/478,frontend651/651,Chromium48/48.
- Final: fixed trim e tamanho UTF-16 — 078 RED título vazio aceito→GREEN; validação SQL alinhada ao contrato, sem texto que derrube a listagem. Suítes do passe: backend478/478,frontend651/651,Chromium48/48.
- Final: fixed pedido após outro ingresso — 079 RED pending→GREEN; reconciliação auditada sem alterar papel/sanção, aprovação concorrente continua idempotente. Suítes do passe: backend478/478,frontend651/651,Chromium48/48.
- Final: fixed instantes legados — 080 RED truncamento→GREEN, mantém segundos/frações quando minuto/deslocamento não mudam. Suítes do passe: backend478/478,frontend651/651,Chromium48/48.
- Final: fixed plano vazio — 081 RED reward_blocked→GREEN, sem concessão fictícia e sem exigir personagem disponível para payout inexistente. Suítes do passe: backend478/478,frontend651/651,Chromium48/48.
- Final: fixed ordem do histórico de regras — 082 RED ordem errada→GREEN, timestamp/post/revisão determinísticos entre documentos. Suítes do passe: backend478/478,frontend651/651,Chromium48/48.
- HTTP RED 2 falhas→GREEN 18/18: leitura RPC e prévia futura com revisão observada. UI 3/3 incluindo prévia obrigatória, nome real e conflito preservando edição.
- Banco novo rpg_phase4_tests_review inicializado do zero; SQL 060–083 passaram. Corridas última vaga/replay/finalização/sanção/voto/fechar/admissão passaram. Carga 500: 500 concessões/XP/itens, saldo500,00, 2827ms, rollback.
- Backend completo do passe: 478/478,48 arquivos,maxWorkers1. Typecheck raiz passou. Frontend completo, navegador, pgTAP atualizado e CSS de fechamento em andamento.

- Frontend completo 651/651. Primeira execução Chromium 46/48: fixture RSVP já vencera pelo relógio real; cenário de futuras esperava3 mas iniciou na segunda ocorrência, portanto2. Corrigidos relógio sintético fixo e expectativa do recorte, sem relaxar regra do produto.
- pgTAP027 atualizado para leitura de colunas sem location_id; tentativa de repetição do overlay e postflight somente leitura recusadas pelo conector (MCP -32600, sem permissão). Execução remota anterior passou e postflight anterior estava limpo; versão final validada localmente, sem alegar nova validação remota.
- CSS legado: oito larguras passaram novamente, sem overflow. Migration-map78/81, tiposHTTP165, contratosAPItype-only e upgrade064→070 passaram.

## Fechamento observado
- Chromium integral final48/48 (1,9min), inclusive futuras com prévia e RSVP com relógio sintético. Build Next production e inspeção visual360/1440px passaram.
- SQL060–083 repetidos juntos:24/24 arquivos passaram e rollback. PostgreSQL encerrado; porta55439 sem listener.
- Tipos finais passaram; git diff --check sem erros; checkout principal limpo. Postflight local: zero listeners nas portas55439/41900/41901.
- Entrega: docs/system-management-phase-4-delivery.md. Implementação local concluída; validação remota final parcial por permissão do conector. Não houve commit/merge/deploy/produção. Aguardar aceite antes da Fase5.

## Restrição financeira esclarecida pelo usuário
- Custo financeiro zero como requisito do projeto, registrado também no checklist e especificação. Nenhum serviço pago, assinatura, API tarifada, upgrade ou excedente automático deve ser introduzido.
- “Custo” das decisões anteriores significava limitação técnica/funcional; redação esclarecida sem mudar essas decisões. Manifestos conferidos: apenas exports internos adicionais, sem dependências externas novas. Faturamento das contas existentes não auditado.
