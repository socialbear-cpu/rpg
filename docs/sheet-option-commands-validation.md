# Fase 3.3 — comandos de opções da ficha

Data: 04/12/2026. Implementação do recorte aprovado na [avaliação dos comandos](sheet-builder-commands-assessment.md).

## Resultado

`patchSheetOption` e `removeSheetOption` foram acrescentadas ao `sheet-model.ts` existente. São transformações puras: recebem a definição e o alvo, retornam `{ definition, changed }` ou `null` para destino inválido e reutilizam a limpeza de condições já existente.

`CharacterSheetBuilder` delega somente essas transformações. Continua responsável pelas mensagens e por `onChange`; destinos inválidos não emitem atualização, e `changed: false` não apaga um aviso anterior. Seleção, canvas, ponteiros, geração de IDs e demais comandos não foram alterados.

Preservados:

- Lookup por etapas ordenadas por posição.
- Valor legado fixado no rótulo anterior ao renomear, quando não há valor explícito.
- Valor explícito preservado ao alterar somente o rótulo; valor fornecido no patch respeitado, inclusive string vazia, sem validação nova.
- Remoção apenas da opção solicitada, com limpeza das condições inválidas e retenção das referências válidas.
- `changed` indica condições removidas pela limpeza, e não qualquer edição do documento.
- Sem normalização extra de ordem quando a limpeza não muda condições.
- Entrada imutável e preservação dos demais campos, conteúdo visual, layout e etapas.

O modelo não passa a impedir a remoção da última opção: o bloqueio visual e a validação completa da definição permanecem nas camadas existentes. Não houve alteração de limites ou política de validação.

## Verificação

| Verificação | Resultado |
| --- | --- |
| Testes escritos antes das funções | 15 falharam por função ausente; 8 testes existentes do modelo passaram |
| Casos finais dos novos comandos | **17 aprovados**, incluindo dois casos adicionais de valor explícito em opção legada |
| Rodada focada de ficha/condições/renderização/acessibilidade | **7 arquivos, 75 testes aprovados** |
| Typecheck frontend final | Aprovado |
| Comparação AST do builder | Todos os statements fora de `patchOption`/`removeOption` idênticos, inclusive JSX, seleção e handlers de ponteiro |
| Comparação AST do modelo | Todas as declarações anteriores idênticas; acrescentadas apenas as duas funções e um import de tipo |
| `git diff --check` | Aprovado |
| Revisão independente somente leitura | Sem defeitos ou bloqueios; confirmou equivalência das regras, retornos, imutabilidade e coordenação do componente |

A revisão mencionou como cobertura opcional uma fixture com chaves de componente duplicadas. Não foi ampliado o recorte para definições inválidas com chaves duplicadas; o lookup ordenado foi mantido explicitamente e conferido contra a implementação anterior.

Comandos:

```powershell
npm test --workspace @rpg/frontend -- src/features/system-creation/sheet-option-commands.test.ts src/features/system-creation/sheet-model.test.ts src/features/character-sheet/conditions.test.ts test/editor-accessibility.test.ts test/system-creation-render.test.ts test/character-entry-render.test.ts test/sheet-layout-regression.test.ts
npm run typecheck --workspace @rpg/frontend
git diff --check
```

## Limites

Não foi repetido build completo nem ensaio visual/arraste, pois o recorte é de regras puras e a comparação confirmou markup e ponteiros inalterados. Os testes de renderização não executam toda a interação do builder montado; não se declara essa cobertura.

Sem novos módulos genéricos, reducer, hook, dependência, mudança de API, backend, banco ou Auth. Sem chamadas remotas, dados reais, Docker, deploy, commit ou push. Os baselines de comparação ficam no diretório local ignorado `docs/superpowers/`; os demais trabalhos anteriores foram preservados.
