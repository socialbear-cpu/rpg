# Galeria — criação em páginas parciais

Concluído em 2026-12-05; piloto iniciado em 2026-12-04. Spec aprovada: [character-partial-assessment.md](character-partial-assessment.md).

## Resultado

Páginas parciais agora têm um único card **“Novo personagem”**, texto **“Comece outra aventura neste sistema.”** e botão **“Criar personagem”**. O card substitui os preenchimentos decorativos e chama o mesmo `onCreate`, sem anunciar vagas ou criar diretamente um registro.

Desktop: card somente na última página parcial. Mobile: card ao final da lista quando o total de personagens não é múltiplo de cinco, independentemente da página desktop selecionada antes de redimensionar. Zero personagens mantém o estado vazio aprovado; listas de cinco/dez personagens continuam sem card adicional e usam a criação do rodapé. Nenhuma página extra foi criada.

## Arquivos e preservação

- `frontend/src/features/characters/character-gallery.tsx`: card único após os personagens; condição baseada no total e visibilidade pela última página; remoção dos placeholders e da variável de slice que deixou de ser usada.
- `frontend/src/features/characters/characters.css`: estilos limitados ao novo card e foco; removidas as regras de placeholder que ficaram sem consumidor. Controles de44 px e regras do estado vazio preservados.
- `frontend/test/character-gallery-empty.test.ts`: cobertura de quantidades/paginação/callbacks e distinção entre registros reais e card de ação.

Os testes que contavam todos os articles passaram a contar botões de entrada ou excluir o card de criação ao conferir títulos de personagens. Isso mantém a verificação da quantidade real sem tratar ação como personagem. CharacterEntry manteve hash: formulário, API, Auth, convites, regras de criação e configuração autorizada não foram alterados.

## Verificação

Testes primeiro: **8 falhas/12 passes** antes da implementação, por ausência do card e presença dos placeholders. Após implementar, **20 testes montados e23 testes existentes passaram**.

Comando final: `npm test --workspace @rpg/frontend -- test/character-gallery-empty.test.ts test/character-entry-render.test.ts` — **43 testes em2 arquivos, saída0**. Build/TypeScript: `npm run build --workspace @rpg/frontend`, aprovado após a correção final de CSS. Diff-checks de trabalho e índice sem erros.

Fixture local no Brave com CharacterGallery/PageNavigation reais, header substituído e callbacks instrumentados: **96 cenários aprovados, com156 estados de página**. Matriz de320/390/760/761/1024/1440 px, alturas600/900 e listas0/1/4/5/6/7/10/11.

Verificados: mesma sequência de personagens reais, nível e seleção; mesma quantidade de páginas e controles; um card de criação somente nas listas parciais; visibilidade conforme desktop/mobile; ausência de placeholders; callbacks de criação/entrada/rodapé; ausência de novo overflow de página e botão contido no card com alvo≥44 px.

No mobile, o verificador deslocou o scroll horizontal até o fim e confirmou que o card de criação fica alcançável dentro da área visível. Para listas de6/7/11 personagens, alternou desktop→mobile→desktop→mobile após selecionar a última página, voltou uma página no desktop e confirmou que o card reaparece uma vez ao final no mobile.

No preview de761 px, Tab alcançou a criação a partir da entrada do último personagem; foco visível com outline2 px/offset3 px. Enter e Espaço resultaram em duas chamadas de criação, uma por acionamento, sem entrada de personagem. O botão corrigido mediu aproximadamente67×78 px nessa composição estreita.

## Falha encontrada e correção

A primeira execução do browser encontrou texto do botão excedendo sua borda em cards estreitos de761 px. A medição mostrou `scrollWidth86` versus `clientWidth65` no preview. A causa era uma palavra maior que a largura interna após padding; `max-width:100%` limitava a caixa, mas não quebrava a palavra.

Foi acrescentado `overflow-wrap:anywhere` somente ao botão do novo card. A mesma medição passou a indicar texto contido; fonte e texto aprovados foram preservados. Em cards estreitos, o texto pode ocupar várias linhas. O caso reproduzido e a matriz completa passaram após a correção, seguidos das regressões focadas e build. Resultado inicial em `browser-initial.json`, final em `browser-result.json`.

## Revisão e limites

A revisão independente somente leitura não encontrou achados acionáveis na implementação e nos testes. A comparação exata dos dois arquivos de produto usou baseline preservado. O teste anterior foi inventariado apenas por hash; por isso a revisão não certifica um diff isolado desse teste, embora tenha inspecionado seu conteúdo atual.

São dados sintéticos e callbacks, não criação autenticada no servidor. O teste de scroll usa deslocamento programático da área nativa, sem gesto físico de toque. O critério de overflow compara com o baseline; não constitui correção geral de layouts anteriores fora deste piloto. Remover os preenchimentos pode mudar altura da linha/posição do rodapé nas páginas parciais; quantidade de páginas e personagens permanece igual.

Das quatro fontes inventariadas, os três arquivos previstos mudaram e CharacterEntry permaneceu idêntico. As111 remoções staged anteriores foram preservadas. Inventário privado não lido e continua ignorado. Baseline, plano, ledger e resultados sintéticos em `docs/superpowers/character-partial-pilot-2026-12-04/`, área ignorada, com data do início do piloto.

Servidor encerrado e aba de teste fechada. Sem Docker, dependência nova, alteração de banco/API/Auth, commit, push ou deploy. Astra continua adiada.

## Reversão e continuidade

Reverter somente o delta deste piloto em galeria/CSS e os casos/seletores de teste correspondentes, usando as cópias `before/` como referência. Não restaurar HEAD ou a árvore inteira, que contém trabalhos anteriores ainda não commitados.

Próximo passo sugerido: consolidar a seção5.2 e delimitar retratos/seleção ampliada conforme dados e comportamento realmente disponíveis. Não inventar campos de retrato nem persistência de seleção. Este piloto não autoriza ampliar escopo automaticamente.
