# Complemento da Fase5 — ajustes, custos e esquema

Data:08/12/2026. Escopo vigente: somente esquema e testes locais, conforme decisão posterior do usuário. Não aplicar produção nem exportar registros.

## Ajustes concluídos

1. Convites: pesquisa por nome/usuário de destinatário, filtro antes de contagem/paginação, limite80, curinga literal e autorização restrita ao sistema. Contrato, HTTP e SQL alinhados.
2. Módulos: prévia bloqueada pode ser recalculada após resolver pendência em outra aba; confirmação continua separada do salvamento.
3. Reenvio de convite: persiste expired e audita expire_invite, sem transformar expiração em cancelamento.

Migração076_system_settings_followup.sql com espelho20261208113500; mapa84canônicas/87espelhos. Nenhuma migração anterior reescrita. Alterações no worktree codex/management-phase-1, sem commits/deploy.

## Custos verificados

Supabase: organização rpg informada pela API como plan=free/tier_free. Vercel: equipe TheBears mostrada como Hobby na página Billing; Invoices informa No Invoices e que Hobby não tem ciclo de cobrança. O conector de custos retornou costs_not_found; esse erro não foi tratado como evidência de custo zero. Consulta ao painel supriu essa informação. Nenhuma configuração financeira, upgrade ou recurso pago ativado. Os planos têm limites e não garantem capacidade infinita.

Fontes: https://supabase.com/docs/guides/platform/billing-on-supabase ; https://vercel.com/docs/plans/hobby ; painel https://vercel.com/thebearsprogram/~/settings/billing e /invoices. Vercel do projeto usa domínios vercel.app; nenhuma compra de domínio foi efetuada.

## Cópia e restauração do esquema

Cópia exclusivamente do catálogo public/private:51tabelas,133funções,67políticas, constraints, índices, triggers e grants. Zero linhas de aplicação exportadas; nenhum hash/senha/token, mensagens, sessão ou dado pessoal copiado. Cópia compactada e criptografada pelo Windows DPAPI CurrentUser,49718bytes, com manifesto e SHA256148F3B17198AFE43CD8C1A86915DD4A90D1C7BF01D7986C91E03677668BE9FA1.

Arquivo local protegido: .test-tools/backups/production-schema-pre-management-20261208.dpapi, manifesto adjacente. Precisa do mesmo usuário Windows para descriptografar; preservar o perfil/chaves é necessário. Verificação de checksum e round-trip efetuada. Restauração em PostgreSQL17 portátil local, banco novo rpg_phase5_tests_schema_restore_verified:51tabelas,133funções comparadas literalmente,67políticas e0registros. SELECT de metadados autorizados como authenticated e identidade anônima também verificados.

Esse é um ensaio de esquema, não um backup completo nem garantia de recuperação dos dados. Auth/Storage são interfaces mínimas de teste local, sem integração real. O script database/tests/phase5-schema-recovery.mjs exige banco local novo e rejeita sobrescrita e dados. DDL é do projeto inspecionado; não usar arquivo desconhecido. O cluster é descartável e o bootstrap cria papéis globais apenas nele.

## Produção e bloqueio de aprovação

Preflight bem-sucedido foi somente leitura: PostgreSQL17.11,9sistemas,5contas,17personagens; estruturas de gerenciamento ainda ausentes. Staging anterior segue sem permissão. A aplicação precisaria considerar as dependências anteriores e o helperactive_user_id ausente, não só076.

A revisão automática rejeitou a cópia ampla por incluir usuários, mensagens, administradores e tokens, além do escopo autorizado. Não houve exportação dessas linhas nem migração executada. Após pergunta específica, o usuário escolheu Prosseguir só com esquema e testes locais. Essa decisão substitui a autorização anterior faça em produção; não há autorização vigente para prosseguir com a aplicação nesta rodada.

## Verificação

UI6/6 e SQL095/096 reproduzidos RED→GREEN; HTTP7/7; regressão backend498/498 e frontend667/667. SQL060–096(37arquivos) passou; tipos,179contratos, mapa/hash e diff passaram. Chromium focado360/768/1440 passou3/3, com build da aplicação e busca nova; nenhuma aplicação remota. Logs em .test-tools/phase5-followup-*.log. Revisão independente única sem bloqueio funcional; um Important documental corrigido. Sem segunda revisão.

## Decisões e menores

Ruling1: só esquema/local pela decisão posterior do usuário; aplicação e recuperação de dados reais pendentes.
Ruling2: cópiaDPAPI do catálogo com escopo explícito; não representa backup integral ou certificação de tipos/objetos ausentes nesta base.
Ruling3: planos gratuitos atuais confirmados, sem promessa de quota ilimitada ou estado financeiro futuro.

Menores adiados da revisão deste complemento: normalização entre RPC e HTTP; assert adicional de substituições SQL; cobertura maior de paginação/segundo sistema; ramo redundante da prévia; documentação adicional de confiança no DDL e papéis globais. A premissa operacional foi descrita neste relatório. Nenhum Critical restante identificado pela revisão.

## Encerramento

Produção não alterada. Sem backup de registros nem credenciais. Checkout principal limpo e worktree preservado; PostgreSQL e harness locais encerrados; portas55439/41900/41901 sem listeners. A cópia criptografada do esquema e o manifesto permanecem nos caminhos indicados; arquivos temporários de metadados removidos.


## Complemento documental — confiança do ensaio de esquema (08/12/2026)

O JSON de catálogo é entrada executável: o ensaio envia os campos DDL (tabelas, funções, constraints, índices, triggers, RLS, políticas e grants) diretamente ao PostgreSQL, com a conexão local postgres. Validar scope e ausência de linhas limita o formato, mas não torna DDL desconhecido seguro. O ensaio aceita somente a cópia produzida e inspecionada deste projeto, cuja origem, manifesto e checksum foram verificados; não executar catálogo fornecido por terceiros. Criptografia DPAPI protege o arquivo em repouso e seu round-trip, sem certificar a segurança de comandos SQL.

Papéis PostgreSQL pertencem ao cluster inteiro, mesmo quando CREATE ROLE é executado conectado a um banco descartável. Tanto local-auth-storage-bootstrap.sql (anon, authenticated, service_role com BYPASSRLS e authenticator) quanto o laço s.roles de phase5-schema-recovery.mjs podem criar papéis globais ausentes. Recusar um nome de banco existente não isola esses efeitos; apagar somente o banco não remove papéis. Executar o ensaio exclusivamente no cluster local portátil descartável e dedicado, sem aplicações ou bancos de terceiros. Papéis preexistentes são reutilizados, não redefinidos; isso também não comprova equivalência com os privilégios de produção. O descarte de todo o cluster é a fronteira de limpeza deste ensaio.

Este complemento esclarece o ensaio histórico descrito acima; não altera seu resultado nem representa nova execução de restauração ou alteração remota.
