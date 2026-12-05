# Fase 3.3 — avaliação dos comandos do construtor de fichas

Data: 04/12/2026. Escopo executado: avaliar regras ainda contidas em `CharacterSheetBuilder` e escolher um primeiro recorte testável. Nenhum código de produto foi alterado nesta avaliação.

O recorte foi posteriormente aprovado e implementado: [validação dos comandos de opções](sheet-option-commands-validation.md). A avaliação abaixo registra o diagnóstico anterior à extração; demais comandos continuam fora do recorte.

## Recomendação

Extrair primeiro **edição e remoção de opções**, hoje em `patchOption` e `removeOption`, para funções puras em `sheet-model.ts`. O benefício é testar regras de compatibilidade e limpeza de condições independentemente de React; não apenas reduzir o tamanho do componente.

O modelo existente já contém transformações de ficha, conversão legada, criação/remoção de componentes/composições, ordenação e `clearInvalidCharacterSheetConditions`. Reutilizar essa fronteira evita um segundo modelo ou um mecanismo genérico de comandos. Sua extensão deve ficar limitada às duas operações propostas.

## Fronteiras observadas

| Comandos do componente | Regra/efeito atual | Encaminhamento |
| --- | --- | --- |
| `patchOption` | Preserva valor legado ao mudar rótulo, aplica patch e limpa condições inválidas | **Primeiro piloto: transformação pura no modelo** |
| `removeOption` | Remove uma opção do componente dono e limpa dependências | **Mesmo piloto: segunda transformação pura** |
| `changeType`, `removeComponent`, `applyMove` | Modificam a estrutura e escolhem mensagens conforme a limpeza de condições | Avaliar depois; já usam funções do modelo em parte |
| `patchComponent`, `patchElement` | Atualização imutável e, em elementos visuais, ajuste dos limites x/y | Recorte posterior; geometria merece seus próprios testes de borda |
| `addOption`, `addListOption`, `addChoiceGroup` | Geração de IDs, defaults visuais e alterações de seleção | Adiar: mistura criação de dados com política de seleção; não necessária ao piloto |
| `addVisual`, `addComposition` | Delegação ao modelo seguida de seleção/aba ativa | Manter a seleção no componente |
| `priorChoiceComponents`, `setOptionCondition` | Opções elegíveis anteriores e tradução de seleção JSON do controle | Manter neste primeiro recorte; não introduzir parser novo |
| `handleCanvasPointerDown`, `handleCanvasPointerMove` | DOM, captura de ponteiro, deslocamento e seleção | Manter no componente; precisa de testes montados e ensaio de interação antes de extrair |

O componente tem quatro estados locais e uma ref de arraste. Não há indício de benefício em substituir esse estado por um hook único ou reducer genérico. O núcleo de risco está nas transformações com efeitos sobre fichas existentes.

## Contratos que o piloto precisa preservar

### Edição de opção

O lookup atual considera as etapas ordenadas por posição. Componentes que não são `single_select`, chaves ausentes ou índices sem opção fazem o handler retornar sem emitir `onChange`.

Ao alterar o rótulo de uma opção legada sem `value`, o handler grava o rótulo anterior como valor estável, salvo quando o patch fornece um `value` explícito. Isso evita que o texto novo passe a representar outro valor para personagens e condições existentes. Opções com valor explícito mantêm esse valor ao renomear.

Depois de aplicar o patch, o handler chama `clearInvalidCharacterSheetConditions`. Alterar explicitamente um valor pode invalidar referências; renomear apenas o rótulo de uma opção com valor preservado não deve fazer isso.

### Remoção de opção

O handler encontra a etapa dona e remove somente o índice solicitado daquele componente. Em seguida, limpa condições de opções/composições cuja origem deixou de existir. Demais opções, componentes, etapas e conteúdo visual devem ser preservados sem mutação da entrada.

A interface já desabilita remover quando resta uma opção; o handler atual não acrescenta outra validação de quantidade mínima. Não introduzir silenciosamente limites ou regras novas no modelo nesta extração.

### Resultado e coordenação da interface

As funções propostas devem retornar o resultado de limpeza — definição e indicador `changed` — ou `null` para destino inválido. Nesse resultado, `changed` significa **condições removidas pela limpeza**, não qualquer mudança na opção.

O componente continuará responsável por mensagens, seleção e `onChange`. Atualmente os dois handlers só atualizam a mensagem quando a limpeza remove uma condição; não limpam avisos anteriores quando `changed` é falso. As mensagens distintas de opção alterada/excluída devem permanecer.

`clearInvalidCharacterSheetConditions` ordena as estruturas que percorre, mas devolve a definição recebida quando não remove condições. Preservar essa semântica, sem uma normalização extra de ordem em toda edição.

## Alternativas consideradas

| Alternativa | Ganho | Custo/limite |
| --- | --- | --- |
| Duas funções puras no modelo existente | Testes diretos de valores legados, dependências e imutabilidade; handlers pequenos | Não reduz de imediato toda a complexidade visual do builder |
| Novo arquivo genérico de comandos ou reducer | Centralizaria muitas ações | Criaria abstração e migração amplas sem necessidade demonstrada |
| Separar apenas blocos JSX | Facilitaria navegação visual no arquivo | Não isolaria as regras de dados que precisam de cobertura |

Recomendação: a primeira alternativa. Não alterar canvas, seleção, IDs, tipos compartilhados ou backend junto dessas duas funções.

## Implementação proposta para aprovação

1. Acrescentar `patchSheetOption(definition, componentKey, optionIndex, patch)` e `removeSheetOption(definition, componentKey, optionIndex)` em `sheet-model.ts`, retornando `{ definition, changed } | null`.
2. Testar renomeação legada sem valor, valor explícito preservado, patch com valor explícito, limpeza de referências após mudar/remover valores, referências ainda válidas, destinos inválidos e imutabilidade.
3. Cobrir opções de lista e canvas, etapas fora da ordem física e preservação de layout/metadados. Não mudar limites existentes nem a política de emissão de `onChange`.
4. Substituir apenas o corpo transformador de `patchOption`/`removeOption` no builder; manter mensagens e seleção no componente.
5. Repetir testes do modelo/condições/renderização/acessibilidade, typecheck e comparação do JSX e dos demais handlers. Não exigir ensaio de arraste para um recorte que não altera ponteiros/geometria.

Aceite: regras testáveis sem React, mesmos valores persistidos/condições/mensagens, ausência de mutação da entrada e nenhuma alteração de markup ou interação do canvas.

## Verificação desta avaliação

Foram inspecionados builder, modelo, helpers de composição/condições e testes associados. Os testes existentes verificam conversão com valores estáveis e limpeza de condições, mas os testes de builder consultados são renderização estática; não executam esses handlers de edição.

Baseline focado: **seis arquivos, 58 testes aprovados**:

```powershell
npm test --workspace @rpg/frontend -- src/features/system-creation/sheet-model.test.ts src/features/character-sheet/conditions.test.ts test/editor-accessibility.test.ts test/system-creation-render.test.ts test/character-entry-render.test.ts test/sheet-layout-regression.test.ts
```

`git diff --check` passou. Não foram repetidos builds para esta entrega documental. Nenhuma dependência, schema, chamada remota, dado real, Docker, deploy, commit ou push. Esta avaliação não declara bug confirmado nem conclui toda a Fase 3.3.
