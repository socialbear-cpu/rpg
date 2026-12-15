# Arquitetura do Bifrost RPG

Monorepo npm com Node.js 24+, TypeScript, Next.js 16 (App Router), React 19, Fastify 5, Zod 4 e PostgreSQL via Supabase. A Vercel publica um serviço Next.js. A rota catch-all encaminha HTTP para o Fastify no mesmo processo. O backend também tem entrada própria para execução local.

| Fronteira | Entradas e responsabilidades |
| --- | --- |
| Frontend | [`frontend/app/`](../frontend/app/) contém rotas e layouts. [`frontend/src/features/`](../frontend/src/features/) concentra UI e estado por domínio. [`frontend/src/api/`](../frontend/src/api/) contém clientes por domínio, com [`api.ts`](../frontend/src/api.ts) como fachada. |
| Transporte e composição | [Rota Next.js](../frontend/app/api/%5B...path%5D/route.ts) → [adaptador](../frontend/src/fastify-request.ts) → [`create-app.ts`](../backend/src/create-app.ts) e [`register-app.ts`](../backend/src/register-app.ts). [`server.ts`](../backend/src/server.ts) inicia o Fastify local. [`vercel.json`](../vercel.json) define o deploy. |
| Backend | [`backend/src/modules/`](../backend/src/modules/) reúne rotas, schemas e repositories conforme o domínio. Rotas tratam entrada, autorização e resposta. Repositories consultam o banco e chamam RPCs. [`plugins/authenticate.ts`](../backend/src/plugins/authenticate.ts) e [`clients/supabase.ts`](../backend/src/clients/supabase.ts) sustentam a integração com Auth e banco. |
| Contratos | [`packages/contracts/src/`](../packages/contracts/src/) fornece tipos e schemas compartilhados. [`http-schemas.ts`](../packages/contracts/src/http-schemas.ts) é gerado a partir dos tipos HTTP. Zod valida regras de domínio em execução. Alterações HTTP devem alinhar tipos, schemas, clientes e testes. |
| Dados | [`supabase/migrations/`](../supabase/migrations/) é o histórico executável em ordem de nome. [`database/migrations/`](../database/migrations/) guarda as cópias canônicas e [`migration-map.json`](../database/migration-map.json) registra correspondências, exceções históricas e hashes. Use o histórico executável uma vez por banco. Preserve RLS, isolamento por sistema e transações nas RPCs críticas. |

## Mapa por domínio

Os diretórios abaixo são relativos a `frontend/src/features/` e `backend/src/modules/`.

| Domínio | Frontend | Backend |
| --- | --- | --- |
| Sistemas, fichas e regras | `system-creation`, `system-management`, `character-sheet`, `characters` | `game-systems`, `character-sheets`. Comece por `game-systems.http-schema.ts`, `character-action.routes.ts` ou `character-rest.routes.ts` conforme o fluxo. |
| Saguão, mesas, agenda e comunidade | `system-lobby`, `voice-lobby`, `system-events`, `system-community`, `messages` | `system-lobby`, `voice-lobby`, `system-events`, `system-community`, `direct-messages`, `chats` |
| Economia, trocas e progressão | `store`, `trading`, `daily-login`, `experience` | `store`, `trading`, `daily-login`, `experience` |
| Identidade e administração | `account`, `profile`, `social`, `system-management`, `system-membership` | `account`, `profile`, `social`, `system-administration`, `system-membership`, `system-settings`, `system-modules`, `system-audit`, `system-owner-transfer` |

O personagem usa a versão publicada à qual foi vinculado. Rascunho, análise de impacto, publicação e restauração operam sobre definições versionadas. O editor verifica fórmulas em TypeScript e o PostgreSQL reaplica as regras autoritativas. Alterações na linguagem exigem equivalência, limites numéricos, validação de referências e cobertura de rollback.

Ações e descansos têm registros persistentes, IDs de solicitação e bloqueio por personagem para serializar consumo, usos e recuperação. O [plano mestre](MASTER_PLAN_STATUS.md) resume os comportamentos já entregues.

Para detalhes de execução e fronteiras consulte [frontend](../frontend/README.md), [backend](../backend/README.md), [banco](../database/README.md) ou [testes](TESTING.md).
