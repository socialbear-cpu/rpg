# Fundação visual — validação do primeiro piloto

Data: 2026-12-04. Implementação do recorte explicitamente aprovado em [visual-foundation-assessment.md](visual-foundation-assessment.md).

## Resultado

Criado `frontend/app/design-tokens.css` com **17 tokens consumidos**: sete cores da plataforma, sete cores das áreas imersivas, duas famílias tipográficas e o raio de controles existente. Quatro folhas passaram a consumir esses valores sem alterar os valores finais comparados.

| Arquivo | Alteração |
| --- | --- |
| `frontend/app/design-tokens.css` | Fonte compartilhada de valores já existentes, com prefixo `--bifrost-` |
| `frontend/app/globals.css` | Import após os imports existentes; aliases globais e famílias tipográficas referenciam a fundação |
| `frontend/src/features/shell/workspace.css` | Aliases do workspace e declarações de famílias tipográficas |
| `frontend/src/features/shell/app-header.css` | Aliases do cabeçalho e família do corpo |
| `frontend/src/features/shell/overlays.css` | Aliases dos dialogs e famílias do corpo/títulos |

Foram alteradas 38 declarações existentes e acrescentado um import. `--overlay-bg` referencia a **superfície** imersiva, mantendo `#14111f`; o fundo geral do workspace continua `#0c0a14`. As paletas da plataforma e das áreas imersivas continuam distintas.

Seletores, ordem das regras existentes, aliases locais, shorthands de fonte, fontes rúnicas, dimensões, breakpoints, sombras, gradientes, animações e estados foram preservados. Tokens de abas existentes continuam onde estavam. Dashboard, voz, criação de sistemas e editor de ficha não receberam alterações neste recorte.

## Verificação

| Verificação | Resultado |
| --- | --- |
| Gate local antes da implementação | Falha esperada: a fundação compartilhada ainda não existia |
| Equivalência AST após expandir somente os tokens novos | **Quatro folhas equivalentes ao baseline; 17 tokens consumidos** |
| `npm test --workspace @rpg/frontend -- test/app-header-render.test.ts test/ui-render.test.ts test/bifrost-loading.test.ts test/bifrost-loading-scene.test.ts` | **4 arquivos, 37 testes aprovados**, saída 0 |
| `npm run build --workspace @rpg/frontend` | Aprovado, incluindo compilação CSS, TypeScript e geração de páginas |
| Fixture no navegador local | **252 comparações de elementos, zero diferenças** de estilos computados ou geometria |
| `git diff --check` e `git diff --cached --check` | Aprovados |
| Revisão independente | Aprovada, sem problemas acionáveis no recorte |

A comparação AST expande os 17 tokens novos e compara a árvore completa de cada folha com sua cópia anterior, desconsiderando apenas comentários e o import novo esperado. Isso verifica também os valores das regras não alteradas, os seletores e a ordem. O verificador rejeita tokens novos sem consumidores.

Durante a implementação, esse verificador detectou um mapeamento inicial incorreto de `--overlay-bg` para fundo em vez de superfície. A referência foi corrigida antes da validação final. Na fixture, uma comparação inicial por serialização acusou diferenças pela ordem de enumeração das propriedades; a comparação passou a ordenar os nomes. Os valores e retângulos já eram iguais nesse diagnóstico. Esses resultados iniciais não foram tratados como aprovação.

## Comparação no navegador e limites

Uma fixture independente foi servida somente em `127.0.0.1`, com o CSS anterior e o atual em documentos separados, conteúdo local e sem Auth. Foram comparados 14 elementos representativos de plataforma, workspace, cabeçalho e dialog, em **320, 390 e 1440 px**, com três alvos de foco e dois ramos CSS de movimento. Seleção de aba e controle desabilitado estavam incluídos no conteúdo.

As comparações abrangem as propriedades computadas enumeradas pelo navegador e os retângulos dos elementos. Os 17 tokens novos foram excluídos da comparação de nomes, pois não existiam antes; os aliases anteriores foram comparados. A fixture foi inspecionada lado a lado e o resultado foi salvo localmente.

O ramo de movimento reduzido foi exercitado pela transformação das condições CSS na fixture, sem alterar preferências do sistema operacional. Isso não é um teste de integração do `matchMedia` da aplicação. A carga externa de fontes foi removida dos dois lados para manter o ensaio local; a equivalência foi verificada com as fontes disponíveis no navegador, não como medição da descarga das fontes Google. Hover, todos os fluxos reais, todos os estados de dialogs e todas as telas não foram ensaiados. Os testes de loading e a equivalência AST complementam, sem ampliar essas conclusões.

O servidor inicialmente executado no sandbox não estava acessível ao navegador. Sua execução local com a permissão apropriada permitiu o ensaio. Servidor e aba de comparação foram encerrados após a coleta. A fixture não integra rotas do produto.

O baseline, plano, ledger, verificador e resultados ficam em `docs/superpowers/visual-foundation-pilot-2026-12-04/` e no plano local correspondente, áreas ignoradas. Nenhuma dependência foi adicionada. Não houve alteração de TSX, API, Auth, banco, infraestrutura, serviço hospedado, Docker, deploy, commit ou push. Os 111 caminhos staged da organização do repositório e os demais trabalhos anteriores foram preservados.

## Reversão e continuidade

Para reverter este piloto, restaurar somente as quatro folhas ao baseline anterior e remover o arquivo novo de tokens e seu import. Antes de aplicar uma reversão, conferir se existem mudanças posteriores nesses mesmos arquivos. Não restaurar a árvore inteira ou desfazer trabalhos anteriores por comparação indiscriminada com HEAD.

O piloto conclui a primeira consolidação de cores e famílias tipográficas; **não encerra toda a seção 4.1**. Espaçamentos, bordas além do raio já compartilhado, sombras, dimensões, breakpoints, camadas e animações continuam com os valores e regras atuais, conforme o diagnóstico.

Próxima proposta: avaliar um segundo recorte de dimensões, espaçamentos e bordas, buscando papéis realmente compartilhados e mantendo os valores atuais. A avaliação deve delimitar consumidores, conflitos de escopo e testes antes de sugerir implementação. Não unificar números próximos ou criar tokens sem consumidores. Conforme o plano mestre, aguardar aprovação antes de avançar.
