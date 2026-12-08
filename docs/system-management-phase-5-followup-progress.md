# SDD ledger — plan: docs/superpowers/plans/2026-12-08-phase5-followup.md
ESCOPO VIGENTE: somente esquema e testes locais. NÃO aplicar migrações em produção e NÃO exportar registros. A decisão posterior Prosseguir só com esquema e testes locais substitui a autorização anterior de produção. Custo financeiro zero, sem Docker, commits/deploy. Base61f3f291, branchcodex/management-phase-1, alterações anteriores preservadas.
- Preflight remoto: Supabaseorg rpg plano free; produção yuapdmkyixmhuhkoscbl PostgreSQL17.11,9sistemas/5users/17personagens, últimas migrações remove_lobby_customization; não há settings/administration. Stagingfdtdm... sem permissão. Vercel cobrança costs_not_found; plano não retornado pelo conector.

- Task1: UI6/6 e SQL095/096 RED→GREEN. Pesquisa por nome/usuário limitada ao sistema; prévia bloqueada recalcula sem salvar; reenvio persiste expired e audit expire_invite.076 canônica/espelho/mapa criados.
- Produção explicitamente autorizada em nova resposta do usuário; preflight só leitura confirmou dependências058+ ausentes e helperactive_user_id ausente. Sem escrita em produção até cópia/ensaio/backup verificável.

- Revisão automática rejeitou backup amplo por incluir mensagens, usuários e tokens; nenhuma linha foi exportada. Usuário escolheu explicitamente Prosseguir só com esquema e testes locais, substituindo a aplicação em produção nesta rodada. Sem nova tentativa de exportar dados.
- Esquema51tabelas/133funções salvo criptografado com DPAPI CurrentUser+gzip, SHA256 e round-trip. Primeiro teste de restauração alcançou comparação exata de funções/políticas, mas a verificação SELECT* foi corretamente negada por grants de coluna; corrigir consulta para id/name/is_active, iguais ao consumidor permitido.
- Custos: Supabaseorgfree por API; Vercel painel Billing Hobby Plan e Invoices No Invoices. Nenhum plano/recurso foi alterado. Cobrança do conector costs_not_found não foi usada como prova de gratuidade.

- Esquema restaurado e comparado:51tabelas,133funçõesliterais,67políticas e0registros; verificado acesso por colunas permitidas e identidade anônima nula. Cópia criptografada49718bytes, SHA256148F3B17198AFE43CD8C1A86915DD4A90D1C7BF01D7986C91E03677668BE9FA1.
- Revisão independente única deste complemento iniciando; produção e linhas sensíveis fora do escopo atual por escolha explícita do usuário.

- Revisão independente única: nenhum Critical, um Important documental corrigido no início do plano/ledger para retirar produção do escopo vigente. Nenhuma mudança funcional pedida. Sem segunda revisão.
- Final: minor (deferred): normalização de espaços/comprimento entre RPC/HTTP; assert adicional nas substituições SQL; cobertura mais forte de paginação e segundo sistema; ramo bloqueado redundante; documentação adicional da confiança no DDL e papéis globais do cluster descartável. São endurecimento/manutenção, sem bloqueio funcional no esquema validado.
- Final: Ruling: executar somente recuperação do esquema e testes locais — decisão posterior explícita do usuário — limitação: aplicação em produção e recuperação de dados reais permanecem pendentes.
- Final: Ruling: cópia do catálogoDPAPI em vez de prometer backup completo — preserva exclusão de registros/segredos e comprova o escopo efetivamente testado — limitação: Auth/Storage reais, dados, enumerações/sequências/views não presentes no catálogo atual e restauração integral não estão certificados.
- Final: Ruling: planos Free/Hobby e No Invoices comprovam situação atual, não gratuidade ilimitada — evidência vem dos provedores, sem contratação — limitação: quotas e mudanças futuras precisam de acompanhamento próprio.

- Task1: complete — SQL095/096 e UI6/6 RED→GREEN, HTTP7/7 e regressõesbackend498/498, frontend667/667, SQL060–096(37arquivos), Chromium3/3,179contratos, tipos e mapa84/87 passaram.
- Task2: complete no escopo atual — planosfree/Hobby e NoInvoices comprovados, esquemaDPAPI checksum/round-trip e restauração local51/133/67 com0registros. Não houve mutação em produção nem exportação de linhas.
- Task3: revisão única concluída; um Important documental corrigido, demais menores registrados e nenhum Critical. Relatório atualizado; checagem final/encerramento a seguir.

- Task3: complete — Important documental corrigido e verificado, relatórios consolidados; CSS8larguras e git diff --check passaram. PostgreSQL/harness parados, portas55439/41900/41901 sem listeners, checkout principal limpo. Temporários em claro removidos; preservados esquemaDPAPI e manifesto. Sem commits, merge, deploy, recurso pago ou mutação em produção. Escopo solicitado finalizado; produção continua pendente pela decisão explícita do usuário.
