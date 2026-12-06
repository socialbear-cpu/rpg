# Fase 3.3 — separação dos JSON Schemas de sistemas

Data: 04/12/2026. Recorte aprovado na [avaliação de responsabilidades](component-responsibility-assessment.md).

## Alteração

As nove declarações de JSON Schema do topo de `game-systems.routes.ts` foram movidas para `backend/src/modules/game-systems/game-systems.http-schema.ts`. O arquivo exporta somente os quatro objetos usados nas rotas: modalidade, sistema, definição de ficha e personagem. Os cinco auxiliares permanecem privados.

As rotas importam esses objetos por caminho `.js`, compatível com o build ESM/NodeNext existente. O novo módulo não depende de Fastify, Zod, repositories, ambiente ou rede.

Não foram movidos os schemas inline de operações, os schemas Zod ou os handlers. Também não houve geração automática de JSON Schema, nova camada de services, mudança no pacote compartilhado de perfil ou melhoria de cobertura OpenAPI nesta extração. A declaração `fieldJsonSchema`, já sem uso no arquivo anterior, foi preservada junto dos demais schemas; nenhuma limpeza adicional foi feita.

## Verificação

| Evidência | Resultado |
| --- | --- |
| Testes de rotas antes da mudança | **26 aprovados** |
| Testes de rotas depois da mudança | **26 aprovados** |
| Comparação AST dos schemas | Nove declarações idênticas, desconsiderando apenas os quatro novos `export` |
| Comparação AST das rotas | Todos os demais statements idênticos, excluindo apenas o novo import |
| OpenAPI completo antes/depois | Igualdade profunda e mesmo SHA256: `b0aae7af94be5b4a0725206d01d25af0d36b19a9668b9b15e68c588e46260d45` |
| Captura de OpenAPI | Inicialização local, sem listener e com zero chamadas HTTP externas |
| Typecheck backend | Aprovado |
| Build backend | Aprovado, exit code 0 |
| Smoke ESM do backend compilado | Inicialização e OpenAPI completo idêntico ao baseline |
| `git diff --check` | Aprovado |
| Revisão independente somente leitura | Sem bloqueios; confirmou declarações, rotas, OpenAPI e resolução ESM |

Os testes de rotas existentes exercitam autenticação, acesso, metadados, fichas/elementos/condições, personagens e tradução de erros. As asserções de respostas continuam passando pelos serializadores registrados pelo Fastify. A igualdade dos inicializadores e do OpenAPI complementa esses casos; não foi criada uma cópia permanente de snapshots ou um teste que apenas compare estrutura privada.

Comandos principais:

```powershell
npm test --workspace @rpg/backend -- test/game-systems.routes.test.ts
npm run typecheck --workspace @rpg/backend
npm run build --workspace @rpg/backend
git diff --check
```

O build foi realizado fora do sandbox para gravar/encerrar os artefatos locais, seguindo a limitação observada nas etapas anteriores. Os scripts de captura e os baselines ficam no diretório local já ignorado `docs/superpowers/`.

## Limites

Nenhuma alteração em URLs, payloads, respostas, permissões, validação Zod, transações ou dados. Não foram executadas consultas ao banco, chamadas reais de negócio, browser, Docker, deploy, commit ou push. Os testes de rotas usam os doubles externos existentes; não substituem os gates de banco/produção das fases anteriores.

Não foi repetido build frontend para este deslocamento de constantes backend: typecheck, build e smoke do backend compilado verificaram a resolução do novo módulo. A cobertura incompleta do OpenAPI documentada na Fase 3.2 permanece como antes.
