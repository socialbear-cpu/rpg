# Ledger — plano: docs/superpowers/plans/2026-12-07-system-management-phase-3.md

Fase 3 e políticas aprovadas pelo usuário em 2026-12-07 (“sim”). Executar integralmente 3A–3D; não pedir nova confirmação entre tarefas. Sem Docker, commits, merges, deploy ou persistência remota.

## Preflight e decisões

- Worktree existente: codex/management-phase-1, base 61f3f29; preservar alterações não commitadas das fases 1/2.
- Tarefa 1 produz vínculo de progressão por personagem; tarefas 2/4 preservam grants de XP e carteira, sem recalcular versão do personagem.
- Tarefas 3/4 compartilham migração 062 e contrato de oferta; estoque/promoção fazem parte da transação de compra, não de autosave parcial.
- Tarefas 5/6 compartilham definição versionada; regras de expressão e condições serão validadas também no caminho de publicação.
- Ruling: manter ledger no diretório de relatórios existente usando ferramentas nativas Windows — evitar dependência do script POSIX de workspace — custo: artefato de acompanhamento permanece no diff, sem commits.
- Ruling: regras de progressão e cálculo puro em módulo separado do Zod — reutilização no preview sem carregar validadores no cliente — custo: novo export de pacote, coberto por typecheck.
- Documentação Supabase consultada: changelog e database/functions; nenhum recurso novo de plataforma necessário nesta tarefa.

## Tarefas

- 1 (3A): contratos/cálculo, RPC/SQL e UI integrados; testes focados e SQL passaram, aguarda regressão e navegador.
- 2 (3B): contratos/modelo/UI e SQL monetários implementados; 42 testes frontend e 43 backend passaram no conjunto focado, SQL monetário passou. Aguarda teste UI novo, regressões e navegador.
- 3 (3C catálogo): schema/RPC/rotas/UI implementados; catálogo, imagens privadas, classificação e edição em verificação.
- 4 (3C economia): stock/promo/idempotência implementados; testes reais de contenção passaram (último estoque, carteira única, replay, falha após débito e claim monetário). Integração de UI e preço confirmado em andamento.
- 5 (3D versões): migração 063, contratos/rotas e interface de rascunho/impacto/publicação/histórico/restauração implementados; teste SQL inicial RED→GREEN passou. Regressões em andamento.
- 6 (3D editor/expressões): editor de três painéis, comandos, paleta/modelos, prévia e AST restrita implementados; 8 testes adversariais e teste de duplicar/desfazer/refazer passaram. SQL 064 e consumidores em verificação.

## Verificação

Registros serão acrescentados após resultados observados. Baseline: duas falhas de character-home-layout.test.ts preexistentes e documentadas na Fase 2; não ocultar.

- Observado RED→GREEN em modelo/rotas/editor/navegação de progressão e esquema/modelo/SQL de calendário.
- Staging ainda usa wrapper antigo de claim SQL; overlay 055 obrigatório para provar xp_awarded. Ledger já recebia 5 XP, mas resposta antiga era 0. Overlay 055 + 058–061 produziu MONETARY_PASSED_ROLLED_BACK. Nenhuma persistência remota.
- Alternativa de concorrência: binários PostgreSQL 17.12 do pacote @embedded-postgres/windows-x64@17.12.0-beta.19, obtidos via npm pack --ignore-scripts e extraídos em .test-tools (ignorado). initdb executado; cliente pg@8.23.1 somente em .test-tools/client, sem alterar dependências do app. Servidor apenas em 127.0.0.1:55439, sem instalar serviço. Usar bootstrap auth/storage já existente e testar finanças em Postgres real. Encerrar servidor ao concluir.

- PostgreSQL portátil local executou todo o histórico Supabase e os testes SQL 062. Fixture concorrente removida após cada execução.
- Ruling: manter autosaves de preço/disponibilidade e moeda nos componentes existentes exportados; editor avançado de estoque/promoção separado com revisão — evita regressão de debounce e sobreposição de edição concorrente.

- Ruling: separar a implementação autoritativa de valores/fórmulas na migração 064 — manter publicação/vínculo da 063 legível e validar a extensão do formato 1 com adaptação do validador legado — custo: um espelho SQL adicional.
- Compra/estoque: repetidos testes SQL 062 e concorrência real após o preço confirmado; todos passaram e fixtures locais removidas.

## Revisão final e passagem única de correção

Revisor independente: phase3_final_review (gpt-6.2-astra), leitura da implementação completa da Fase 3. Nenhum crítico; oito importantes. Reproduções observadas antes das correções: ofertas SQL ambíguas; validação condicional/defaults; dependência futura de fórmula no wizard; texto inválido versus AST anterior; AST com 1.700 níveis causando RangeError; edição durante impacto; impacto descartado em restauração; duplicação sem cópia das composições. Implementação corrigida e regressões focadas passaram; repetir suíte completa, browser e checks finais antes de conclusão.

- Ruling: aritmética SQL de fórmulas em double precision, com limite seguro e validação — obter a mesma semântica numérica da prévia JavaScript (incluindo floor(0.3/0.1)) — custo: arredondamento binário documentado, sem uso em finanças.
- Ruling: registrar AST recursiva nomeada no gerador/servidor — manter resposta tipada e serialização de defaults/fórmulas — custo: um schema JSON explícito adicional.
- Ruling: reutilização local copia uma etapa do sistema, incluindo composições, opções, condições e fórmulas com novas chaves — atende modelos reutilizáveis sem introduzir biblioteca remota de templates — custo: não há catálogo persistente compartilhado de modelos.
- Final: Ruling: compras gratuitas reclassificadas como importantes — histórico incompleto impede reconciliar itens/estoque — teste SQL reproduziu omissão; união dos snapshots gratuitos corrigiu sem duplicar cobranças.
- Final: Ruling: seleção simples implícita versus explícita reclassificada como importante — alteração equivalente podia bloquear publicação sem forma clara de corrigir no editor — teste SQL RED→GREEN com COALESCE de semântica.
- Final: minor (deferred): galeria recém-criada pode omitir o campo do cartão até recarregar; ficha/respostas e vínculo persistidos continuam corretos.
- Final: minor (deferred): histórico de ajuste entre estoque ilimitado/finito não exibe os saldos anterior/posterior; snapshots privados permanecem preservados.

Evidência já observada: 30 cenários Playwright antes da correção de revisão; SQL 060–064 do zero após correções, corrida real com último estoque/carteira/replay/rollback/claim/publicação de calendário e upgrade 059→064 com personagem preexistente passaram. Fixtures locais removidas. Regressões pgTAP 011/013/016/017/040 passaram em staging com overlays e rollback.

Revisão automática bloqueou inicialmente uma repetição por interpretar o script como persistente. Prova local confirmou BEGIN=1, COMMIT=0, ROLLBACK=1; postflight confirmou overlays ausentes e zero fixtures. Repetição com a evidência explícita foi autorizada e passou. Nada persistido remotamente.

## Encerramento observado

Tarefas 1–6 completas dentro das políticas aprovadas, com as duas pendências menores registradas acima. Backend 442/442; frontend 636/638 (somente duas falhas CSS conhecidas); Playwright 30/30 e repetição responsiva final 8/8; tipos/build/contratos/espelhos/whitespace passaram. SQL 060–064 do zero, upgrade e todas as contenções passaram; staging 017 repetido após a correção e postflight sem overlays/fixtures/histórico novo. PostgreSQL portátil encerrado, porta 55439 com zero listeners. Checkout principal limpo. Relatório: docs/system-management-phase-3-delivery.md. Sem integração/commit/produção; Fase 4 depende do aceite da entrega.

## Continuidade solicitada — correção CSS

Usuário solicitou “siga e corrija as falhas no css”. Reproduzidos dois testes falhando: extração dependente de comentário ausente. Ao verificar o tema efetivo, reproduzida a divergência de grade e de breakpoint 650 px (tema sobrescrevia a pilha até 520 px). Testes passaram a cobrir base e tema; Chromium reproduziu 3 colunas indevidas em 650 px antes da correção. Corrigido workspace.css; 16 testes focados e 640/640 frontend passaram; oito larguras Chromium passaram com posições computadas e sem overflow. Diagnóstico/plano da Fase 4 preparados, sem código funcional ou migrações novos e aguardando aprovação.
