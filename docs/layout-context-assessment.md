# Layouts e contextos — avaliação da seção 4.4

Data: 2026-12-04. Diagnóstico local, sem alterar layouts, URLs, providers, navegação ou presença de elementos na interface.

## Direção recomendada

Manter o layout raiz e a composição atual dos providers. Os três contextos já possuem páginas e componentes próprios; não foi demonstrada necessidade de reorganizar toda a árvore em route groups nesta rodada.

Propor um recorte menor: **ocultar somente o rodapé global na home do personagem**, `/systems/[systemId]/home/[characterId]`. Essa URL abriga a experiência de texto, a home de voz e a mesa selecionada. Preservar cabeçalho, navegação contextual, mensagens globais e ferramentas de ficha, inventário e loja.

O rodapé continua na seleção de personagens, lista/administração de salas, ajustes, plataforma e documentos. A decisão é de contexto, não uma exclusão ampla de todo `/systems/`.

## Árvore atual

O inventário encontrou **17 arquivos de página e um único layout**, `frontend/app/layout.tsx`. Não existem layouts aninhados ou templates no inventário. Handlers de API/health não foram classificados como páginas visuais.

| Contexto | URLs atuais | Composição e finalidade |
| --- | --- | --- |
| Acesso | `/` | Login, recuperação e callbacks tratados pela experiência de acesso; rodapé global e launcher já não aparecem nesta URL |
| Plataforma | `/dashboard`, `/friends`, `/profile`, `/players/[username]`, `/trading`, `/account-settings`, `/security` | Navegação horizontal e composição de cada domínio; cabeçalho e navegação contextual usados pelas páginas |
| Mensagens | `/messages` | Página de redirecionamento para `/dashboard`; conversa global oferecida pelo launcher, sem criar nova URL neste recorte |
| Universo RPG | `/systems/[systemId]/characters` | Seleção e criação de personagens, com retorno aos sistemas |
| Universo RPG | `/systems/[systemId]/home/[characterId]` | Home de texto/voz e mesa selecionada; ferramentas do personagem |
| Universo RPG e administração contextual | `/systems/[systemId]/rooms` | Lista de salas e edição/configuração quando permitida; não é apenas uma sessão em andamento |
| Central do mestre | `/dashboard/systems/new`, `/dashboard/systems/[systemId]/manage` | Criação, administração, editor de fichas, jogadores, economia e demais ferramentas do domínio |
| Central do mestre | `/systems/[systemId]/lobby-settings` | Ajustes do sistema/lobby; o prefixo `/systems/` não a torna uma sessão imersiva |
| Documentos | `/privacidade`, `/termos` | Composição legal própria e tratamento público no boundary atual |

As categorias descrevem experiência visual, não autorização. Não usar esse mapa para substituir guards, checagens de sessão ou permissões.

## Responsabilidades globais e locais

`RootLayout` mantém a ordem `BifrostLoadingProvider` → `AuthSessionBoundary` → frame da aplicação e `MessagesLauncher`. O frame contém a área da página e `AppFooter`. As folhas de workspace e overlays são carregadas nesse nível.

- `BifrostLoadingProvider` coordena transições de carregamento e foco; sua identidade não deve ser deslocada casualmente entre layouts.
- `AuthSessionBoundary` observa sessão, callback, recuperação, MFA e navegação. O código explicita a preservação da árvore durante navegação na mesma sessão. A avaliação não altera ou certifica todos os fluxos de Auth.
- `MessagesLauncher` mantém abertura, inicialização e contagem locais; sua instância permanece global. Ocultar o rodapé não requer desmontar mensagens ou perder drafts.
- `AppHeader` e `PageNavigation` são compostos pelos domínios. Levá-los indiscriminadamente ao layout poderia duplicar cabeçalhos ou perder informações contextuais.
- `AppFooter` atualmente retorna null apenas para pathname ausente ou `/`; nas demais páginas, inclui marca e links de privacidade/condições.

## Experiência imersiva e rodapé

O arquivo da home lê `chatId`, `mode` e `tableId` da query e passa esses valores para `CharacterHomePage`. O componente escolhe `VoiceSystemHome` conforme modalidade do sistema, modo solicitado ou mesa; caso contrário renderiza `CharacterHome`.

Portanto, texto e voz compartilham o mesmo pathname. A proposta oculta o rodapé para toda essa home, inclusive estados de carregamento, erro ou personagem indisponível nessa URL. Não depende de query, dados do sistema, requisição adicional ou informação de Auth.

Não foi reproduzido overflow ou falha funcional causada pelo rodapé. O achado confirmado é sua presença global também na home de personagem. A remoção proposta reduz conteúdo institucional nesse contexto, conforme a orientação do plano; não deve ser apresentada como correção de bug visual já comprovado.

O cabeçalho, o retorno ao sistema/lobby, a troca de personagem, o launcher e os atalhos de ficha/inventário/loja continuam disponíveis. Não remover esses controles como parte da simplificação imersiva.

## Alternativas de estrutura

| Alternativa | Avaliação |
| --- | --- |
| Manter tudo como hoje | Menor mudança; mantém rodapé institucional na home imersiva |
| Condicionar apenas o rodapé no componente existente | Recomendada: responsabilidade localizada, sem mover páginas ou providers |
| Criar route groups e layouts por contexto | Considerável quando houver responsabilidades adicionais de layout comprovadas; hoje amplia escopo e ensaios necessários sem resolver melhor este único ajuste |

Não se afirma que route groups necessariamente mudariam URLs. Uma eventual reorganização precisaria demonstrar preservação das URLs, montagem de providers e estados; ela não é necessária para a proposta atual.

## Recorte proposto para aprovação

Em `frontend/src/features/shell/app-footer.tsx`, preservar o guard existente e retornar null também quando o pathname corresponder exatamente à home com dois segmentos dinâmicos não vazios. Aceitar uma barra final opcional; não aceitar segmentos extras, `home` sem personagem, `homepage`, seleção de personagens, salas ou ajustes.

Usar somente o pathname já disponível por `usePathname`, mantendo a independência de `chatId`, `mode` e `tableId`. Não acrescentar `useSearchParams`, context/provider, classificador genérico de rotas ou biblioteca. O markup do rodapé quando visível permanece igual.

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Rodapé global também é renderizado no contexto imersivo da home do personagem |
| Evidência | Guard atual de `AppFooter`; composição do layout raiz; mesma home usada por texto, voz e mesa |
| Arquivos | `frontend/src/features/shell/app-footer.tsx`, novo teste focado do rodapé e relatório |
| Causa | Visibilidade atual distingue somente acesso versus todas as demais URLs |
| Solução | Exceção exata para `/systems/:systemId/home/:characterId`, mantendo o componente e layout atuais |
| Alternativas | Preservar rodapé; reorganizar layouts. Não ocultar elementos globalmente em todo `/systems/` |
| Riscos | Matcher amplo demais, ocultação indevida em administração/seleção, perda de links em contextos não previstos ou alteração da montagem global |
| Dependências | `usePathname` e ferramentas existentes; sem dados de usuário, backend ou infraestrutura |
| Verificação | Teste primeiro para home/trailing slash, null/acesso e casos negativos; markup visível preservado; testes de navegação, launcher, home/voz e sessão; typecheck frontend; conferir hashes da árvore de rotas/layout/providers |
| Aceite | Rodapé ausente somente na home alvo além dos casos já existentes; URLs, providers, cabeçalhos, launcher e markup das páginas com rodapé preservados |

As rotas de plataforma e administração mantêm os links de documentos via rodapé. Isso é descrição da navegação proposta, não avaliação jurídica dos documentos ou de conformidade.

## Verificação da avaliação e limites

O inventário de páginas/layout e seus imports, com hashes dos arquivos relevantes, está em `docs/superpowers/layout-assessment-2026-12-04/`, área ignorada.

Comando executado:

```text
npm test --workspace @rpg/frontend -- test/app-header-render.test.ts test/messages-launcher.test.ts test/character-home-layout.test.ts test/voice-system-home.test.ts test/session-persistence.test.ts
```

Resultado: **5 arquivos e 22 testes aprovados**, saída 0. Os testes usam infraestrutura local e doubles; não comprovam funcionamento de sessão real ou todos os layouts em dispositivos. Não foi encontrado teste dedicado de `AppFooter` na busca desta avaliação; esse contrato deve ser coberto antes do recorte.

Não houve build, navegador ou alteração de código nesta avaliação. `git diff --check` e `git diff --cached --check` aprovados. Os arquivos inventariados mantiveram seus hashes. Sem mudança de CSS, dependências, API, Auth, banco, infraestrutura, deploy, commit ou push. Os demais trabalhos anteriores e as 111 remoções staged permanecem; o inventário privado não foi lido.

Reversão desta entrega: remover somente este relatório e os artefatos locais correspondentes, se desejado. A implementação proposta depende de aprovação conforme o plano mestre e não autoriza reorganizar rotas ou remover outras ferramentas globais.
