# Fase 2.1 — persistência da autenticação

Data: 04/12/2026. Implementação local; publicação e validação hospedada pendentes.

## Comportamento implementado

Antes, recarregar o documento descartava o único access token em memória. Agora a aplicação restaura a sessão antes de montar as páginas autenticadas e renova o acesso antes das requisições autenticadas quando necessário. O destino interno de retorno é preservado e validado. Operações de negócio que falham não são reenviadas automaticamente.

- `frontend/src/server/auth-session.ts` e `frontend/app/api/auth/session/route.ts`: estabelecimento, renovação e logout via POST same-origin. Validam origem, tamanho e campos do corpo; respostas não permitem cache e não devolvem refresh tokens.
- `frontend/src/supabase-auth.ts`: access token somente em memória; refresh token persistido pelo servidor em cookie HttpOnly. Login, callbacks e MFA passam pela persistência; renovação é coalescida e escritas do cookie são serializadas. Web Locks serializa também entre abas nos navegadores compatíveis; BroadcastChannel comunica mudanças sem enviar credenciais.
- `frontend/src/features/account/auth-session-boundary.tsx`: restauração inicial, carregamento, erro recuperável e redirecionamento para login/MFA/recuperação. Mantém os componentes globais montados durante navegação com sessão válida.
- `frontend/src/api.ts`: obtém o token válido antes da chamada autenticada, incluindo uploads; preserva os contratos Bearer existentes.

Cookies `rpg_refresh` e `rpg_recovery`: host-only, Path=/api/auth/session, HttpOnly, SameSite=Lax e Secure em produção ou HTTPS. Max-Age de um ano é um limite de armazenamento; a validade efetiva e a revogação continuam sob controle do Supabase Auth. Tokens vindos dos callbacks existentes são transitórios e a URL é limpa antes da persistência. Refresh tokens não são gravados em localStorage/sessionStorage.

Logout limpa estado local e cookies, solicita encerramento da sessão local no Supabase e impede que uma resposta antiga de renovação/MFA reinstale a sessão. A limpeza local ocorre também quando o provedor falha ou o endpoint limita a requisição; nesses casos não há garantia de revogação remota. Não equivale a encerrar todas as sessões da conta.

O endpoint limita requisições por IP confiável da Vercel a 300 por minuto, com mapa limitado a 10 mil entradas por instância. Não é um limitador distribuído. Fora da Vercel, não confia em cabeçalhos de IP enviados pelo cliente; a proteção por proxy/plataforma precisa ser configurada no ambiente correspondente.

## Verificação automatizada

- `npm run test --workspace @rpg/frontend -- --run`: 278 testes em 53 arquivos passaram.
- `npm run typecheck --workspace @rpg/frontend`: passou.
- `npm run build`: passou, incluindo geração das páginas e da rota dinâmica de sessão.
- `git diff --check`: passou.

Os testes incluem cookies e origem, corpo limitado, resposta sem refresh token ou segredos dos fatores, refresh inválido, indisponibilidade transitória, coalescência, expiração simulada, concorrência com logout, resposta MFA tardia, recuperação e preservação das confirmações pendentes entre abas. Os testes anteriores dos callbacks e consumidores da API continuam passando.

A revisão funcional independente identificou perda de ações pendentes entre abas e remontagem durante navegação; ambas receberam ajustes. Essa revisão não constituiu uma auditoria independente de segurança.

## Verificação no navegador e limites

Ensaio com Next.js e provedor sintético somente em loopback, sem contas ou dados reais e sem Docker: login, restauração após recarregar, restauração em outra aba e logout propagado entre abas, seguido de recarregamento sem restauração indevida. Os servidores temporários foram encerrados após o ensaio.

O provedor sintético não implementa todos os contratos de RPG; erros nas consultas de sistemas/perfil impedem tratar esse ensaio como validação completa dos fluxos de domínio. Ainda faltam callbacks reais por e-mail, MFA no ambiente hospedado, sessão prolongada de RPG, alternância de rede e validação das configurações reais de origem/cookies. A expiração e a renovação foram exercitadas automaticamente, sem esperar uma sessão real expirar. A preservação de rascunhos durante navegação não foi validada manualmente.

## Publicação e reversão

Não houve deploy, alteração de banco/configuração remota, nova dependência, commit ou push nesta tarefa. As pendências operacionais da Fase 1 continuam em `docs/security-release-status.md`; avançar para esta implementação não as conclui.

Para reverter, retirar somente as alterações da Fase 2.1, preservando o trabalho anterior da Fase 1. Se a versão persistente tiver sido publicada, expirar os dois cookies no mesmo host e caminho antes de retirar o endpoint e solicitar novo login; restaurar apenas os arquivos não elimina cookies já emitidos. Tokens do provedor continuam sujeitos à validade/revogação do Supabase.

`docs/destinos-fase1.md` permanece privado, ignorado pelo Git, e não faz parte deste relatório.
