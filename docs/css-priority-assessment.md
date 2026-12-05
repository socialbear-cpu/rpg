# Estilos CSS prioritários — avaliação da seção 4.3

Data: 2026-12-04. Escopo aprovado: diagnóstico das seis folhas prioritárias, sem editar CSS ou remover regras nesta avaliação.

## Resultado

Propor a remoção de **23 declarações anteriores redundantes em duas folhas**, mantendo as declarações posteriores idênticas na posição atual. Duas regras ficariam vazias e também seriam removidas. Não mover ou agrupar as regras posteriores, renomear seletores ou modificar valores.

Os casos possuem o mesmo seletor literal, contexto de at-rules, propriedade, valor e prioridade. Todos os candidatos deste recorte estão no contexto de topo, sem `!important`. A proposta se limita a redundância estática comprovada; não se afirma que todo seletor repetido seja erro ou que todas as demais regras sejam necessárias.

## Inventário e carga

| Folha | Regras no AST | Declarações | Grupos com seletor/contexto repetido | Entrada de carga observada |
| --- | ---: | ---: | ---: | --- |
| `characters.css` | 495 | 1.702 | 33 | Seis consumidores: entrada/formulário/galeria/home/configurações do lobby e salas |
| `workspace.css` | 275 | 843 | 0 | Layout raiz |
| `dashboard.css` | 205 | 840 | 0 | Dashboard |
| `system-creation.css` | 222 | 758 | 26 | Builder, wizard e gestão de sistemas |
| `overlays.css` | 110 | 380 | 0 | Layout raiz |
| `voice-lobby.css` | 142 | 498 | 0 | Home de voz |
| **Total** | **1.449** | **5.021** | **59** | Imports rastreados em `frontend/app/` e `frontend/src/` |

Contagens sintáticas incluem regras dentro de media queries. Não representam regras vencedoras na cascata, CSS entregue por rota ou economia de bytes de um build. A ausência de seletor/contexto literal repetido nas quatro outras folhas não prova ausência de sobreposição entre seletores diferentes.

Os imports foram extraídos de TypeScript/TSX. Não se alterará sua ordem: workspace e overlays pertencem ao layout, enquanto folhas dos domínios entram por seus componentes. Uma consolidação entre arquivos exigiria também demonstrar a equivalência dessas condições de carga.

Inventário, referências de import, candidatos e hashes das seis folhas estão em `docs/superpowers/css-assessment-2026-12-04/`, área ignorada. A lista de candidatos registra a declaração anterior e a posterior que permanece.

## Recorte concreto de redundâncias

### `frontend/src/features/characters/characters.css`: 18 declarações

| Seletor | Declarações anteriores a remover | Linhas de referência antes da edição |
| --- | --- | --- |
| `.lobby-main` | `min-width: 0` | 172; cópia posterior em 192 |
| `.lobby-matchmaking` | `position`, `display`, `align-items`, `justify-content`, `gap`, `overflow` | 173; valores idênticos em 206 |
| `.lobby-search-button` | `position`, `align-items`, `gap`, `border-radius`, `color`, `white-space` | 178; valores idênticos em 208 |
| `.lobby-search-button small` | `color`, `background` | 180; valores idênticos em 210 |
| `.lobby-search-button:disabled` | `cursor: not-allowed` | 181; cópia posterior em 209 |
| `.lobby-section-heading` | `margin-bottom: 17px` | 182; cópia posterior em 218 |
| `.character-home-page .store-card-balance strong` | `color` com o mesmo encadeamento de variáveis | 594; cópia posterior em 599 |

Remover somente essas propriedades; as demais declarações nas regras anteriores continuam. As primeiras ocorrências de `.lobby-main` e `.character-home-page .store-card-balance strong` ficariam vazias e seriam removidas. As ocorrências posteriores permanecem.

### `frontend/src/features/system-creation/system-creation.css`: cinco declarações

| Seletor | Declaração anterior a remover | Linhas de referência antes da edição |
| --- | --- | --- |
| `.sheet-builder` | `gap: 16px` | 3; cópia final em 403 |
| `.visual-sheet-step > header` | `align-items: end` | 257; cópia posterior em 362 |
| `.sheet-step-navigation .bifrost-tab` | `gap: 4px` e `text-align: left` | 282; cópias posteriores em 458/464 |
| `.sheet-option-transform-controls label` | `min-width: 0` | 321; cópia posterior em 400 |

A regra intermediária de `.sheet-builder` contém `gap: 20px`, mas a regra final continua fixando 16 px no mesmo contexto. A proposta remove somente a cópia inicial de 16 px e não desloca a decisão final. Não remover a regra intermediária inteira por inferência.

As linhas são referências do diagnóstico; a implementação deve selecionar pelo AST e conferir propriedade/valor/contexto, sem aplicar cortes cegos por número de linha.

## Regras e diferenças preservadas

- `.character-sheet-canvas-option` possui duas regras adjacentes com responsabilidades complementares, incluindo `pointer-events`; isso não é declaração idêntica removível neste recorte.
- `.character-system-presentation` tem regras complementares no breakpoint de 520 px; não juntar ou retirar propriedades durante esta limpeza.
- `.character-sheet-step-grid` recebe layout numa regra e largura em outra; não mover a largura para uma posição anterior sem avaliar a cascata.
- `characters.css` contém três pares de custom properties com valor constante seguido de `color-mix(...)`. Os valores são diferentes; não tratá-los como duplicações idênticas. Esta avaliação não certifica a compatibilidade desses pares em navegadores antigos.
- Workspace e overlays aplicam overrides de identidade e controles; não removê-los por existir uma regra mais genérica no domínio.
- Fonte, arte, temas de sistema, estados de interação, media queries, keyframes, `!important` e seletores de tamanho pequeno do canvas permanecem.

Não foi reproduzido um defeito de especificidade ou um fluxo quebrado nesta avaliação. Também não se comprovou obsolescência de estilos a partir de busca de classes: há classes construídas dinamicamente, seletores combinados e componentes compartilhados. Portanto, não há proposta de excluir classes supostamente sem uso.

## Proposta para aprovação

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Declarações anteriores repetem valores garantidos por regras posteriores do mesmo seletor/contexto |
| Evidência | 18 casos em personagens e cinco no builder, delimitados por AST, com valor/prioridade idênticos e referências posteriores |
| Arquivos | Somente `characters.css` e `system-creation.css`; relatório e verificadores locais |
| Causa | Acúmulo de camadas de evolução visual com repetição parcial de propriedades |
| Solução | Retirar as 23 cópias anteriores e as duas regras que ficam vazias, mantendo todos os valores e a posição das regras posteriores |
| Alternativas | Manter redundâncias; agrupar blocos inteiros. O agrupamento foi descartado por ampliar mudanças de ordem e risco de cascata |
| Riscos | Selecionar ocorrência errada, eliminar propriedade não duplicada ou confundir redundância com diferença responsiva |
| Dependências | CSS e ferramentas locais existentes; sem Tailwind, pré-processador ou nova dependência |
| Verificação | Baseline das duas folhas; AST confirmando somente as 23 remoções e duas regras vazias; media queries/overrides intactos; testes de personagens/editor/loja; build Next; fixture comparada em mobile/desktop e limites responsivos |
| Aceite | Exatamente 23 declarações e duas regras vazias removidas; cópias posteriores intactas; estilos computados e geometria equivalentes nos casos verificados |

A fixture deve incluir matchmaking, botão habilitado/desabilitado, texto auxiliar, saldo da loja, builder, cabeçalho de etapa, abas e labels de transformação, além de elementos vizinhos afetados pela cascata. Comparar larguras de 320, 520/521, 620/621, 760/761 e 1440 px. Estabilizar transições antes de capturar estilos; não comparar frames de animação em instantes distintos como se fossem o mesmo estado.

## Verificação da avaliação

Comando executado:

```text
npm test --workspace @rpg/frontend -- test/character-home-layout.test.ts test/character-entry-render.test.ts test/system-creation-render.test.ts test/sheet-layout-regression.test.ts test/store-render.test.ts
```

Resultado: **5 arquivos e 47 testes aprovados**, saída 0. Esses testes sustentam os cenários existentes de personagens, editor e loja; não provam ainda a equivalência de uma limpeza que não foi implementada. Não houve build ou navegador nesta avaliação documental.

`git diff --check` e `git diff --cached --check` aprovados. Os hashes das seis folhas foram preservados durante a avaliação. Sem CSS/TSX alterado, API, Auth, banco, dependência, infraestrutura, deploy, commit ou push. Os trabalhos anteriores e as 111 remoções staged permanecem. O inventário operacional privado não foi lido.

Reversão desta avaliação: remover apenas o relatório e os artefatos locais correspondentes, se desejado. A execução do recorte depende de aprovação conforme o plano mestre; não há autorização presumida para limpar outras regras ou estilos.
