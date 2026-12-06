# Fase 3.1 — modularização da API frontend

Data: 04/12/2026. Refatoração local do escopo aprovado: organizar `frontend/src/api.ts` por domínio, mantendo contratos e imports existentes.

## Resultado

As 208 declarações do arquivo original foram distribuídas entre 18 módulos em `frontend/src/api/`. A fachada `frontend/src/api.ts` mantém os mesmos 204 exports públicos, com os mesmos nomes e a mesma distinção entre tipos e valores. Nenhum consumidor precisou trocar seu import.

O transporte JSON autenticado, o health check público e a única classe `ApiError` ficam em `client.ts`. Os domínios importam esse transporte diretamente; contratos de outro domínio usam `import type`, sem ciclos de runtime. Autenticação e sessão continuam no módulo existente `supabase-auth.ts`. As operações específicas de capas no Storage mantêm suas validações, headers e envio binário em `systems.ts`.

A tabela dos módulos e responsabilidades está no [README frontend](../frontend/README.md#cliente-de-api-por-domínio).

## Evidências

| Verificação | Resultado |
| --- | --- |
| Baseline frontend antes da extração | 57 arquivos, 316 testes aprovados |
| Contratos HTTP ampliados, ainda no arquivo original | 8 testes aprovados |
| Comparação de todas as declarações antes/depois | 208 corpos e assinaturas idênticos, desconsiderando apenas `export` dos dois helpers internos agora compartilhados |
| Comparação da fachada com o arquivo original | 204 exports públicos preservados, inclusive tipos/valores |
| Suite frontend depois da extração | 57 arquivos, 320 testes aprovados |
| Typecheck frontend | Aprovado |
| Build de produção frontend | Aprovado, incluindo compilação, TypeScript e geração das páginas |
| `git diff --check` | Aprovado |
| Revisão independente somente leitura | Sem bloqueios; confirmou declarações, exports, dependências, identidade de `ApiError`, mocks e os 8 testes HTTP |

Os quatro testes adicionais verificam queries/paginação, caminhos aninhados e payload de compra, health sem sessão/cache, além de URL pública, upload binário, exclusão e erros de Storage. Os testes existentes continuam cobrindo bearer, ausência de sessão, métodos JSON, mensagens de erro e não repetição de aceitação de troca após conflito.

Comandos executados: `npm test --workspace @rpg/frontend`, `npm test --workspace @rpg/frontend -- test/api-request.test.ts`, `npm run typecheck --workspace @rpg/frontend`, `npm run build --workspace @rpg/frontend` e `git diff --check`. As duas primeiras tentativas de build no sandbox falharam com `EPERM` na criação de diretórios gerados em `.next`; o mesmo comando, autorizado fora do sandbox, concluiu com exit code 0. Não foi alterado código ou configuração para contornar o erro de filesystem.

## Limites

Não houve alteração de endpoint, payload, resposta, retry, validação de negócio ou dependência. Não foram criados contratos compartilhados frontend/backend nem validação runtime de respostas: esses itens pertencem à avaliação da Fase 3.2.

Não foram executadas consultas remotas, uploads reais, deploy, commit ou push. A validação HTTP usa fetch simulado; não comprova conectividade ou credenciais de produção. As pendências operacionais das fases anteriores continuam registradas nos respectivos relatórios. Sem Docker.
