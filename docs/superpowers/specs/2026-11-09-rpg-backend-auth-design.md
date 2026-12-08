# Design: backend de identidade e perfil para o RPG

**Status:** rascunho para aprovação do usuário  
**Data:** 2026-11-09

## Intenção

Preparar uma base de backend para o RPG que sirva clientes web e mobile. A primeira entrega cobre cadastro, login, confirmação e recuperação de conta, além de leitura e edição do perfil. O frontend deve consumir contratos claros para poder mudar sem reescrever regras de negócio.

## Objetivos

- Ter um único fluxo de identidade que possa ser usado por web e mobile.
- Evitar credenciais e regras de negócio específicas dentro das interfaces.
- Oferecer uma API estável e documentada para o frontend.
- Aproveitar o PostgreSQL e as migrações existentes.
- Manter autorização por usuário e dados de perfil protegidos.

## Fora de escopo nesta etapa

- Interface web ou mobile.
- Personagens, campanhas, chat, loja e pagamentos.
- Login social, MFA, papéis de mestre/jogador e administração.
- Migração ou implantação em um projeto Supabase existente.

## Estado atual e restrições

- O repositório contém migrações PostgreSQL, mas não contém aplicação backend ou frontend.
- A migração `003_supabase_auth.sql` vincula `public.users` a `auth.users`, remove `password_hash` e cria/atualiza perfis por trigger.
- A migração 003 exige que IDs de usuários locais já correspondam aos IDs em `auth.users` antes de ser aplicada.
- O schema atual possui `public.users` e `public.user_profiles`; RLS e políticas de acesso para as tabelas da aplicação ainda precisam ser definidas.
- Credenciais devem ficar sob responsabilidade do Supabase Auth; nenhuma senha será guardada nas tabelas públicas.

## Abordagens consideradas

1. **Supabase direto:** clientes usam Supabase Auth e Data API, com RLS e funções apenas quando necessário. É o menor volume de backend próprio, mas deixa a interface mais acoplada ao formato Supabase.
2. **API própria com serviços gerenciados:** identidade e PostgreSQL ficam no Supabase; uma API REST em TypeScript concentra operações de domínio e validações. Dá aos clientes um contrato próprio com complexidade moderada. **Abordagem escolhida pelo usuário.**
3. **Backend e identidade totalmente próprios:** API e autenticação implementadas e operadas pelo projeto. Permite maior controle, mas duplica capacidades já disponíveis e amplia o trabalho inicial.

## Desenho proposto

- **Identidade:** Supabase Auth trata cadastro, login, confirmação de e-mail, sessão, logout e recuperação de senha. Os clientes web e mobile usam os fluxos oficiais do Auth e enviam o access token nas chamadas à API.
- **API:** serviço REST em TypeScript, versionado em `/api/v1`, valida access tokens emitidos pelo Supabase Auth e publica contrato OpenAPI. No escopo inicial oferece operações de perfil; regras de domínio futuras também entram na API.
- **Dados:** PostgreSQL gerenciado pelo Supabase. `public.users` é o espelho da identidade; `public.user_profiles` guarda nome de exibição, avatar e bio.
- **Provisionamento:** trigger da migração 003 cria/sincroniza o usuário e seu perfil. O fluxo de cadastro não cria essas linhas em duplicidade pela API.
- **Autorização:** cada chamada da API deriva o usuário do token validado, nunca de um `user_id` confiado no corpo da requisição. As leituras e gravações de perfil são limitadas ao próprio usuário. RLS deve atuar como defesa adicional e ser configurada antes de expor a Data API.
- **Segredos:** a chave `service_role` permanece no servidor. Se usada, cada operação deve autorizar explicitamente o usuário autenticado; ela nunca chega ao cliente.
- **Erros e validação:** validar entradas na API, retornar erros consistentes e não revelar se um e-mail está cadastrado. Limites de tentativa e confirmação de e-mail são configurados no Supabase Auth.

## Fluxos iniciais

1. Cadastro: cliente envia e-mail, senha e `display_name` ao Supabase Auth; usuário confirma o e-mail; trigger provisiona espelho e perfil.
2. Login/logout: cliente inicia ou encerra sessão via Supabase Auth e usa o access token nas operações protegidas.
3. Recuperação: cliente solicita e conclui recuperação pelo fluxo do Supabase Auth.
4. Perfil: cliente lê ou atualiza `display_name`, `avatar_url` e `bio` pela API; a API valida token e restringe a linha ao usuário autenticado.

## Decisões deixadas para o plano

- Escolher framework TypeScript para API (proposta inicial: Fastify pela simplicidade, ou NestJS caso o projeto demande estrutura modular mais opinativa).
- Definir organização de pastas, formato final de erros, paginação e convenções OpenAPI.
- Definir estratégia concreta de RLS/cliente Supabase por requisição e migrations adicionais, sem enfraquecer autorização.
- Definir configuração local, variáveis de ambiente e instruções de execução.
- Definir esquema de validação compartilhável sem exigir que web e mobile compartilhem componentes.

## Critérios de aceite do design

- Web e mobile podem usar o mesmo backend e os mesmos fluxos de conta.
- O cliente nunca armazena ou recebe segredo de servidor.
- A senha não aparece em tabelas públicas.
- O perfil de outro usuário não pode ser lido nem alterado por uma chamada autenticada como usuário diferente.
- O primeiro escopo se limita a identidade e perfil; recursos de RPG entram em etapas aprovadas depois.
