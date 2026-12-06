# Aplicação RPG

O deploy usa um único serviço Next.js em `frontend/`. As rotas Node.js do Next invocam a aplicação Fastify de `backend/` localmente com `app.inject`, sem uma chamada entre serviços. As rotas privadas da API exigem bearer token.

## Desenvolvimento local

Na raiz do repositório, instale os workspaces e configure o Supabase:

```powershell
npm ci
Copy-Item frontend/.env.example frontend/.env.local
```

Preencha `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` em `frontend/.env.local`. No deploy, o Next também aceita os nomes já usados no projeto Vercel (`SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY`) e os expõe no bundle como configuração pública. Use apenas a chave publishable/anon; nunca inclua uma service-role ou chave secreta nessas variáveis.

Instale/tenha o Vercel CLI disponível e inicie a aplicação:

```powershell
npx vercel dev -L
```

O CLI inicia a aplicação. Acesse `http://localhost:3000`. `/healthz` e as rotas de negócio `/api/...` passam pelo handler Next.js e chegam à aplicação Fastify no mesmo processo. Cadastro, login e recuperação chamam Supabase Auth diretamente do navegador. `/api/auth/session` administra um cookie HttpOnly com o refresh token; o access token fica em memória e é restaurado após recarregar a página. Os fluxos usam a origem atual como URL de retorno. Adicione `http://localhost:3000` às URLs permitidas de redirecionamento do Supabase Auth e, se usar Supabase local, à configuração correspondente em `supabase/config.toml`. Consulte `docs/session-persistence-validation.md` na raiz para os limites da validação local.

## Vercel Services

O arquivo `../vercel.json` define um único serviço `frontend`, com framework Next.js, e encaminha as requisições para ele. A rota catch-all da API e `/healthz` chamam a instância Fastify localmente por `app.inject`. A API mantém autenticação bearer em todas as rotas privadas.

Configure a URL do projeto Supabase e a chave publishable nos ambientes Production, Preview e Development do projeto Vercel. São aceitos os nomes `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e os nomes existentes `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY`. O domínio de produção e os domínios Preview usados nos fluxos de confirmação e recuperação também precisam estar permitidos no Supabase Auth.

Links de autenticação enviados por e-mail usam `NEXT_PUBLIC_APP_URL` quando configurada; no Vercel, o domínio de produção do projeto (`VERCEL_PROJECT_PRODUCTION_URL`) é usado automaticamente. Configure `NEXT_PUBLIC_APP_URL` com o domínio público permanente caso o domínio de produção não esteja disponível. A origem atual do navegador fica como fallback para desenvolvimento local.

Os e-mails de cadastro e de confirmação para exclusão têm modelos separados em `../supabase/templates/signup-confirmation.html` e `../supabase/templates/system-deletion-magic-link.html`. O `supabase/config.toml` aplica ambos no Supabase local. Para o projeto hospedado, copie o assunto e o HTML para **Authentication → Emails → Confirm sign up** e **Magic link**, respectivamente. O modelo Magic link é compartilhado por qualquer fluxo desse tipo habilitado no projeto.

TypeScript está fixado em 5.9.3 no frontend.

## Cliente de API por domínio

`src/api.ts` preserva os exports públicos e os imports existentes como fachada de compatibilidade. As implementações e os tipos ficam em `src/api/`; chamadas novas podem importar diretamente o módulo do domínio.

| Módulo | Responsabilidade |
| --- | --- |
| `client.ts` | Transporte JSON autenticado, `ApiError` e health check público |
| `account.ts`, `profile.ts` | Conta, transferências de propriedade e perfil próprio |
| `systems.ts` | Sistemas, memberships, acesso e capas |
| `characters.ts`, `sheets.ts`, `inventory.ts` | Personagens, definições de ficha e inventário próprio |
| `events.ts`, `lobby.ts` | Eventos, personalização e presença no lobby |
| `chats.ts`, `voice.ts` | Salas de texto e mesas de voz |
| `social.ts`, `messages.ts` | Amizades, convites, perfis públicos e mensagens diretas/grupos |
| `daily-login.ts`, `experience.ts` | Recompensas diárias e XP |
| `trading.ts`, `store.ts`, `notifications.ts` | Trocas, loja e notificações |

Os domínios usam `client.ts` para chamadas de negócio e imports de tipos para contratos de outro domínio; não importam a fachada. A autenticação permanece em `src/supabase-auth.ts`. O fluxo específico de Storage das capas permanece em `systems.ts`, com seus mesmos headers, validações e envio binário. Não há nova camada de autenticação nem validação de respostas nesta extração.

Validação da Fase 3.1: [relatório](../docs/api-modularization-validation.md).

No piloto da Fase 3.2, `Profile` e `ProfilePatch` são reexportados de `@rpg/contracts/profile` usando apenas tipos. O alias público frontend `ProfilePatch` corresponde à entrada `ProfilePatchInput`; o backend usa `ProfilePatch` para o patch normalizado. Os contratos são compilados automaticamente antes dos scripts npm de dev, test, typecheck e build. Consulte o [pacote de contratos](../packages/contracts/README.md). As chamadas HTTP e a validação de respostas do navegador permanecem com o comportamento anterior.

O teste `test/messages-groups-async.test.ts` usa jsdom apenas nesse arquivo para montar o painel real e verificar criação/administração de grupos com promises controladas. Execute com `npm test --workspace @rpg/frontend -- test/messages-groups-async.test.ts`. Cenários, correções de respostas tardias e limites estão no [relatório de grupos](../docs/group-async-validation.md).

## Login diário

Ao selecionar um sistema no dashboard, um pop-up centralizado oferece a recompensa desse sistema. A exibição automática é registrada por conta e sistema no banco, uma vez por dia no fuso configurado no sistema, inclusive entre dispositivos. Entrar em outro sistema permite uma exibição independente. Fechar o pop-up não resgata itens e não permite nova abertura automática para o mesmo sistema naquele dia. Sem recompensa disponível para um personagem próprio, o pop-up não abre nem consome a exibição. A mudança requer as migrations `008_daily_login_popup.sql` e `010_daily_login_popup_per_system.sql`; o teste da separação por sistema está em `supabase/tests/010_daily_login_popup_per_system.test.sql`.

Na área autenticada, a pessoa escolhe um sistema ativo e um personagem próprio para resgatar o item do dia. O calendário é independente por sistema, usa segunda a domingo e considera o fuso configurado no sistema (padrão `America/Sao_Paulo`). Após a migration 034, há um resgate por personagem, por sistema, por data local; dias não resgatados expiram. O owner do sistema configura no painel os sete itens já cadastrados e suas quantidades.
