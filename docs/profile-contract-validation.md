# Fase 3.2 — piloto de contratos de perfil

Data: 04/12/2026. Implementação local do piloto aprovado em [avaliação de contratos](shared-contracts-assessment.md).

## Resultado

O workspace privado `@rpg/contracts` passa a ser a origem de `Profile`, do schema Zod do PATCH e do JSON Schema de resposta existente. A entrada pública é `@rpg/contracts/profile`, com exports para JavaScript ESM e declarações TypeScript compilados. Não depende de Fastify, Supabase, ambiente ou código de servidor.

O backend mantém os imports/exports existentes por reexportação em `backend/src/modules/profile/profile.schema.ts`. O frontend mantém `Profile` e `ProfilePatch` na fachada pública; este último aponta para `ProfilePatchInput`. Apenas imports/exports de tipos conectam o cliente ao pacote. `ProfilePatch` no backend é a saída normalizada; `ProfilePatchInput` é o payload anterior ao parse.

Os corpos do schema de patch, da interface do perfil e do JSON Schema de resposta foram comparados com a cópia anterior à extração e permanecem idênticos. Somente os aliases de tipos separam explicitamente `z.input` e `z.output` (`z.infer` anterior corresponde à saída). Trim, lowercase de username, HTTPS, limites, null para limpeza, rejeição de campos desconhecidos, patch vazio e username isolado continuam com o comportamento anterior.

## Workspaces e compilação

O pacote foi registrado nos workspaces e nas dependências internas de backend/frontend. Zod permanece em **4.6.7** e TypeScript em **5.9.3**, sem biblioteca externa nova. O lockfile registra o link interno e o hoisting do mesmo compilador antes duplicado nas duas aplicações.

Os scripts npm de dev, test, typecheck e build das aplicações compilam os contratos antes de consumir seus exports. Isso evita depender de `dist` pré-existente. A configuração NodeNext do backend continua resolvendo `.d.ts`/JS do pacote, sem ampliar seu `rootDir`. Artefatos `packages/contracts/dist` são ignorados pelo Git.

Durante um servidor de desenvolvimento já aberto, mudanças nos contratos exigem recompilar o pacote ou reiniciar o comando npm; nenhum watcher foi adicionado. [Instruções do pacote](../packages/contracts/README.md).

## Evidências

| Verificação | Resultado |
| --- | --- |
| Teste novo antes do pacote existir | Falhou em `Cannot find package '@rpg/contracts/profile'`; 69 testes existentes de perfil passaram |
| Schema, rotas e consumo do pacote backend | 3 arquivos, **70 testes aprovados** |
| Contratos HTTP frontend | 1 arquivo, **8 testes aprovados** |
| Compatibilidade TypeScript | Typechecks backend/frontend aprovados, incluindo fixtures de tipo para aliases públicos, payload, resposta, null e campos proibidos |
| Schema/interface/JSON Schema antes/depois | Corpos idênticos, exceto aliases intencionais de input/output |
| Import ESM nativo pelo pacote público | Normalizou username com trim/lowercase |
| Arquivos `dist/profile.js` e `.d.ts` ausentes | `npm test` frontend recompilou automaticamente os contratos e os 8 testes passaram |
| Build backend | Aprovado com exit code 0 |
| Smoke do backend compilado | Rota de perfil retorna HTTP 401 sem sessão, usando o pacote compilado |
| Build frontend de produção | Aprovado com exit code 0, incluindo TypeScript e geração das páginas |
| Emissão JavaScript do módulo frontend de perfil | Imports de contratos eliminados pelo TypeScript |
| Chunks cliente em `.next/static` | Sem referência ao pacote ou mensagens dos refinamentos de perfil pesquisadas |
| `git diff --check` | Aprovado |
| Revisão independente somente leitura | Sem bloqueios em contratos, opcionais, exports compilados, lifecycle e imports de tipos |

A inspeção dos chunks complementa a verificação de imports de tipos; a busca por mensagens não é prova isolada da ausência de toda biblioteca Zod em qualquer rota futura. A conexão introduzida por este piloto é exclusivamente de tipos no cliente; o backend continua carregando Zod para validar requests.

Comandos principais:

```powershell
npm test --workspace @rpg/backend -- test/profile.schema.test.ts test/profile.routes.test.ts test/profile-contract.test.ts
npm test --workspace @rpg/frontend -- test/api-request.test.ts
npm run typecheck --workspace @rpg/backend
npm run typecheck --workspace @rpg/frontend
npm run build --workspace @rpg/backend
npm run build --workspace @rpg/frontend
git diff --check
```

O cache npm isolado não tinha metadados do compilador; a instalação aprovada fora do sandbox atualizou o workspace/lockfile sem executar scripts de dependências. O build frontend foi realizado fora do sandbox devido aos erros de filesystem registrados na Fase 3.1. O primeiro processo de build backend no sandbox emitiu artefatos, mas não encerrou; a repetição fora do sandbox terminou com exit code 0. Não houve mudança de código para contornar essas limitações.

## Limites e reversão

O piloto não adiciona validação de responses no navegador, nova versão de API, contratos de outros domínios ou mudanças de Auth. A representação JSON Schema de resposta continua explícita e não foi convertida para Zod nesta etapa. Não há alegação de geração OpenAPI completa.

Não foram executadas consultas a banco, chamadas reais de perfil/Auth/Storage, deploy, commit ou push. Sem Docker. Testes de rota usam a infraestrutura de doubles já existente; não comprovam RLS ou ambiente de produção. As pendências operacionais anteriores permanecem abertas.

Reversão local: restaurar somente os contratos de perfil anteriores e retirar o workspace/entradas internas/hooks deste piloto, preservando a modularização da Fase 3.1 e demais alterações anteriores.
