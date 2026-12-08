# Gerenciamento de sistemas — Fase 1

Plano aprovado na conversa em 2026-12-07. Base: 61f3f29.

Aceite do usuário recebido após a entrega. Próximo passo: diagnóstico e planejamento da Fase 2; sua implementação requer aprovação do plano. Permanecem registradas as duas falhas preexistentes e a limitação de validação de navegadores antigos.

## Escopo e restrições

Preservar aparência, dados, contratos de participação e privilégios atuais (Admin global; Owner/Mod/User por sistema). Não implementar fases seguintes. Não fazer commits, merges, publicação ou aplicação remota de migrações.

## Execução

- [x] 1A: contexto administrativo por sistema, capacidades compartilhadas e autorização backend.
- [x] 1B: seção sincronizada com hash e histórico, acesso direto e acessibilidade.
- [x] 1C: registro de rascunhos e confirmação salvar/descartar/permanecer, incluindo autosave.
- [x] 1D: extração por domínio, carregamento sob demanda e isolamento por sistema.
- [x] 1E: administração de localidades sem personagem; migração aditiva e testes SQL.
- [x] 1F: estados reutilizáveis, confirmações e regressão funcional/visual.

## Verificação

Testes Vitest focados por bloco; contratos, typecheck, integridade das migrações, build e Playwright de gerenciamento no fechamento. SQL em ambiente isolado; informar explicitamente se indisponível. Não confundir testes mockados com ensaio real de RLS.

## Registro

- Decisão: execução inline; revisão independente ao final conforme habilidade executing-plans. Sem commits por restrição explícita do pedido.
- Decisão: manter hashes existentes; recarga/fechamento usa confirmação nativa. Rascunhos ficam em memória, sem persistência de senhas.
- Dependência 1A→1B/1D/1E: capacidades determinam seções e operações; 1C→1B/1D: navegação aguarda resolução dos rascunhos antes de desmontar.

## Relatório de entrega — 2026-12-07

| Item | Resultado |
| --- | --- |
| Funcionalidades | Contexto administrativo por sistema; capacidades compartilhadas; navegação por hash/histórico; rascunhos e confirmações; autosave coordenado; seções sob demanda; localidades administrativas sem personagem; estados e confirmação de exclusão de eventos. |
| Arquivos | Inventário completo abaixo. Alterações mantidas no worktree codex/management-phase-1, base 61f3f29. Checkout original limpo. |
| Banco | 058_administrative_localities.sql e espelho 20261207031037_administrative_localities.sql. Somente funções novas; sem remoção ou transformação de dados. Manifesto validado: 66 canônicos / 69 Supabase. |
| Testes | Backend 381/381; frontend 597/599, com duas falhas anteriores reproduzidas no checkout original; 7/7 Playwright de gerenciamento. Tipos, contratos, build e diff passaram. |
| Segurança | 19 asserções novas em PostgreSQL 17 de staging; regressões SQL 055 e 040 passaram. Tudo em transações com rollback. |
| Pendências | Duas expectativas antigas em character-home-layout.test.ts; aceite do usuário; publicação/aplicação persistente fora desta entrega. |
| Riscos | Validação de navegador realizada no Chromium; fallback sem Navigation API necessita validação nos navegadores antigos que o produto decidir suportar. Nova API requer a migração quando o código for publicado. |
| Status | Implementação da Fase 1 entregue; gate global de testes parcial pelas duas falhas preexistentes. Aguarda aceite do usuário. Fases seguintes não iniciadas. |

### Evidências de verificação

- npm test: 34 arquivos backend passaram, 381 testes. Frontend: 91 arquivos passaram e 1 falhou, 597 testes passaram e 2 falharam.
- As duas falhas são os casos de character home responsive layout em frontend/test/character-home-layout.test.ts: posicionamento de salas/próxima sessão e empilhamento de estatísticas. O mesmo comando no checkout original reproduziu ambas. O teste procura um marcador CSS que não existe no arquivo atual; esse domínio não foi alterado para esconder a falha.
- npm run typecheck: backend e frontend passaram.
- npm run contracts:check: 102 contratos HTTP verificados.
- node scripts/quality/check-client-contracts.mjs: contratos frontend permanecem type-only.
- npm run build: compilação, TypeScript, geração de páginas e rastreamento de arquivos passaram.
- node database/verify-migrations.mjs: 66 arquivos canônicos / 69 Supabase.
- node --test database/tests/migration-map.test.mjs: passou.
- git diff --check: passou.
- npm run test:e2e -- tests/e2e/system-management.spec.ts: 7/7 passaram. Cobertura: URL/reload/voltar/avançar, entrada por hash, mudança direta de hash, falha de gravação, permanecer/descartar, saída da rota, sair da conta, jogador/Mod e responsividade a 360/768/1440 px.
- Capturas de visão geral e confirmação de rascunhos foram inspecionadas visualmente. Mantidos fundo, menus, tons roxos e componentes existentes; sem rolagem horizontal nas larguras ensaiadas.

### Verificação SQL sem Docker

Destino: projeto existente rpg-security-staging, confirmado pelo inventário conectado e documentação do repositório. Nenhuma consulta ao banco de produção foi necessária.

Antes: a RPC nova não existia, não havia fixtures de teste e os pré-requisitos de saguão estavam presentes. Colunas de tabelas foram inspecionadas antes do ensaio.

A migração foi carregada temporariamente dentro de cada transação de teste, retirando apenas seus BEGIN/COMMIT externos. Todos os testes encerraram com ROLLBACK. Não foi usado apply_migration e o histórico remoto permaneceu inalterado.

| Arquivo SQL | Resultado |
| --- | --- |
| 058_administrative_localities.test.sql | 19 asserções; PHASE1_ADMIN_LOCALITIES_PASSED_ROLLED_BACK |
| 055_unified_system_lobby.test.sql | Regressão passou; PHASE1_REGRESSION_055_PASSED_ROLLED_BACK |
| 040_player_messages_and_room_permissions.test.sql | Regressão pgTAP passou, com captura que lança erro em not ok/plano incompleto; PHASE1_REGRESSION_040_PASSED_ROLLED_BACK |

O teste novo cobre Owner sem personagem, Mod, User, Admin global sem Owner, conta/sistema inativos, modalidade de voz, IDs entre sistemas, grants, acesso direto privado e preservação do requisito de personagem na participação.

Pós-ensaio confirmado: funções pública e privada novas ausentes; zero usuários de teste; zero sistemas de teste; zero registros da nova migração. As regressões também deixaram zero fixtures. Nenhum serviço ou infraestrutura foi criado. Docker não foi utilizado.

### Revisão independente e correções

Uma revisão independente somente leitura encontrou problemas em saídas locais, rascunhos aninhados, descarte de autosave e histórico. Foram corrigidos e verificados:

- Cancelar/alternar eventos não substitui rascunho sem confirmação; controles ficam bloqueados durante gravação.
- Criação de sala resolve antes as permissões pendentes da sala selecionada.
- Encerrar sessão passa pela mesma confirmação.
- Navegação usa a Navigation API quando disponível para bloquear antes que o Next desmonte a rota; popstate/hashchange são fallback. O cenário real de voltar ao dashboard falhou antes e passou após a correção.
- Descarte congela todos os timers antes de aguardar a primeira gravação.
- Respostas da loja atualizam somente o campo confirmado, evitando sobrescrever uma mudança concorrente em outro campo.
- Comparação das permissões ignora a ordem das regras; falha de PUT não remonta o formulário.
- Fechar um modal resolve somente seu rascunho; em saídas da seção, recompensas locais são aplicadas antes da validação do calendário.
- O carregamento de XP/calendário tem recuperação separada, sem recarregar o rascunho do outro domínio.

Os testes de rascunhos, autosave, editores e recompensas estão em frontend/test/management-*. A validação real de SQL complementa os testes HTTP mockados; não foi substituída por eles.

### Decisões e limites

1. Execução inline em worktree; sem commits devido à instrução explícita. Os registros ficam nesta documentação para revisão do usuário.
2. Hashes existentes preservados. Recarga/fechamento usa aviso nativo; não há promessa de salvar durante encerramento da aba. Rascunhos permanecem em memória.
3. Navigation API protege travessias antes do Next 16.4.6. Navegadores sem essa API usam fallback; para entradas históricas sem índice ele recria o destino após confirmação. Custo/limite: não há evidência de preservação integral do histórico nesses navegadores antigos. Referência: https://developer.mozilla.org/en-US/docs/Web/API/Navigation/navigate_event .
4. Não corrigir as duas expectativas antigas do saguão nesta fase, pois foram reproduzidas na base e não decorrem da mudança. Custo: npm test ainda termina com erro por esses dois casos.
5. Ensaio em staging existente com rollback, sem instalação limpa, restauração de backup ou atualização persistente. Esses procedimentos não são declarados validados.

Menores adiados: configurar sala inativa mantém a regra legada (listagens administrativas mostram salas ativas); eventual política de arquivamento pertence ao fluxo da Fase 2. Arquivos antigos BookCategory/Codex CSS foram preservados para evitar limpeza alheia ao escopo.

### Inventário de arquivos

- database/migrations/058_administrative_localities.sql
- docs/system-management-checklist.md
- docs/system-management-phase-1.md
- frontend/src/features/store/use-autosave-field.ts
- frontend/src/features/system-management/management-drafts-provider.tsx
- frontend/src/features/system-management/management-sections.ts
- frontend/src/features/system-management/management-state.tsx
- frontend/src/features/system-management/sections/management-game-section.tsx
- frontend/src/features/system-management/sections/management-settings-section.tsx
- frontend/src/features/system-management/use-management-navigation.ts
- frontend/src/features/system-management/use-system-management.ts
- frontend/test/management-autosave.test.tsx
- frontend/test/management-editors.test.tsx
- frontend/test/management-navigation.test.tsx
- frontend/test/management-rewards-drafts.test.tsx
- supabase/migrations/20261207031037_administrative_localities.sql
- supabase/tests/058_administrative_localities.test.sql
- tests/e2e/system-management.spec.ts
- backend/src/http/response-documentation.ts
- backend/src/modules/chats/chats.repository.ts
- backend/src/modules/game-systems/game-systems.repository.ts
- backend/src/modules/game-systems/game-systems.routes.ts
- backend/src/modules/store/store.repository.ts
- backend/src/modules/system-events/system-events.repository.ts
- backend/src/modules/system-lobby/system-lobby.repository.ts
- backend/src/modules/system-lobby/system-lobby.routes.ts
- backend/src/modules/system-membership/system-membership.repository.ts
- backend/test/game-systems.routes.test.ts
- backend/test/system-lobby.routes.test.ts
- database/migration-map.json
- frontend/src/api.ts
- frontend/src/api/system-lobby.ts
- frontend/src/api/systems.ts
- frontend/src/features/chats/room-settings.tsx
- frontend/src/features/daily-login/daily-login-admin-card.tsx
- frontend/src/features/experience/experience-admin-card.tsx
- frontend/src/features/store/store-admin-card.tsx
- frontend/src/features/system-creation/system-sheet-editor.tsx
- frontend/src/features/system-events/system-events-card.tsx
- frontend/src/features/system-lobby/lobby-room-editor.tsx
- frontend/src/features/system-management/system-details-editor.tsx
- frontend/src/features/system-management/system-localities.tsx
- frontend/src/features/system-management/system-management-page.tsx
- frontend/src/features/system-management/system-rooms-settings.tsx
- frontend/src/features/system-membership/system-membership-card.tsx
- frontend/test/locality-settings.test.ts
- frontend/test/management-drafts.test.ts
- packages/contracts/src/http-schemas.ts
- packages/contracts/src/http/systems.ts
- packages/contracts/src/system-membership.ts
- tests/e2e/provider.mjs
