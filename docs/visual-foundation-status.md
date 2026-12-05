# Fundação visual — consolidação da seção 4.1

Data: 2026-12-04. Resultado dos três recortes aprovados e da avaliação dos grupos restantes. A fundação inicial está consolidada, com exceções documentadas; isso não representa uma migração de todo o CSS nem conclusão da Fase 4.

## Resultado acumulado

`frontend/app/design-tokens.css` contém **28 tokens consumidos**. Os nove tokens de estados `--bifrost-tab-*`, já compartilhados em `globals.css`, foram preservados e possuem consumidores. Aliases locais mantêm os contextos da plataforma, workspace, cabeçalho e overlays.

| Categoria da seção 4.1 | Entrega e decisão |
| --- | --- |
| Cores | Paletas semânticas distintas de plataforma e áreas imersivas; valores atuais preservados |
| Tipografia | Famílias de corpo/títulos compartilhadas; runas e shorthands existentes preservados |
| Espaçamentos | Padding compartilhado dos campos; ajustes particulares e gutters mantidos |
| Bordas | Raio de controles compartilhado e reutilizado; outros raios e papéis não uniformizados |
| Estados | Nove tokens de abas existentes preservados; sombra de foco de campos compartilhada |
| Dimensões | Mínimos distintos para campos, controles gerais e ações; medidas de layout existentes mantidas |
| Sombras | Tokens de foco de campo, dialog e popover, com valores iguais aos anteriores |
| Camadas | Dois níveis compartilhados do cabeçalho, 8/20, preservando escopo e condições; sem escala global forçada |
| Animações | Timing de feedback e de loading compartilhados; nomes, propriedades, `both`, keyframes e exceções mantidos |
| Breakpoints | Usos existentes inventariados e documentados; condições numéricas preservadas, sem unificação artificial ou ferramenta nova |

Os recortes e seus limites estão em [piloto de cores/fontes](visual-foundation-pilot-validation.md), [medidas de controles](control-metrics-pilot-validation.md) e [avaliação dos grupos restantes](foundation-remaining-assessment.md). Categorias preservadas por decisão explícita não devem ser interpretadas como falta de revisão ou necessidade de converter todo literal em variável.

## Último recorte executado

Após aprovação explícita, foram acrescentados sete tokens e alteradas **exatamente 25 declarações em 12 folhas**, conforme a lista da avaliação:

| Token | Valor preservado | Declarações alteradas |
| --- | --- | ---: |
| `--bifrost-shadow-field-focus` | `0 0 0 3px #bb89ff26` | 6 |
| `--bifrost-shadow-dialog` | `0 24px 80px #0008` | 2 |
| `--bifrost-shadow-popover` | `0 16px 48px #0008` | 2 |
| `--bifrost-motion-feedback` | `.16s ease` | 8 |
| `--bifrost-motion-loading` | `160ms ease-out` | 3 |
| `--bifrost-layer-header-menu` | `8` | 2 |
| `--bifrost-layer-header-account` | `20` | 2 |

As oito transições mantêm suas listas de propriedades; as três animações mantêm nomes e modificadores. A regra do menu móvel com nível 8 continua limitada a `max-width: 960px`; em desktop essa declaração não é aplicada. `:focus` e `:focus-within` mantêm seus usos atuais.

## Verificação atual do último recorte

| Verificação | Resultado |
| --- | --- |
| Gate antes da implementação | Falha esperada: zero tokens novos em vez de sete |
| Equivalência AST | **12 folhas, 25 declarações equivalentes; sete tokens novos e 21 anteriores preservados** |
| Consumidores | Todos os 28 tokens da fundação possuem consumidores CSS |
| `npm test --workspace @rpg/frontend -- test/ui-render.test.ts test/app-header-render.test.ts test/friends-render.test.ts test/messages-render.test.ts test/messages-popup.test.ts test/bifrost-loading.test.ts test/bifrost-loading-scene.test.ts` | **7 arquivos, 43 testes aprovados**, saída 0 |
| `npm run build --workspace @rpg/frontend` | Aprovado, incluindo compilação CSS, TypeScript e geração de páginas |
| Fixture local no navegador | **1.428 comparações de elementos, zero diferenças** de estilos computados ou geometria |
| Revisão independente | Aprovada, sem problemas acionáveis |
| `git diff --check` e `git diff --cached --check` | Aprovados |
| Índice anterior | Mesmos 111 caminhos staged da seção 3.5; nenhuma inclusão deste recorte |

O verificador expande tokens e compara a árvore completa de cada folha com seu baseline imediatamente anterior. Seletores, ordem, keyframes, media queries e nove tokens de abas permaneceram intactos. A revisão independente confirmou esses pontos e os hashes dos 13 arquivos do baseline; não repetiu build, testes ou navegador.

### Alcance do navegador

A fixture usou 34 elementos, sete alvos de foco, larguras de 320, 390 e 1440 px e dois ramos CSS de movimento. Incluiu acesso, criação de personagem, workspace, gestão, busca de amigos, mensagens, dialogs, superfícies de popover, quatro menus do cabeçalho e variantes do loading. Além da igualdade antes/depois, asserções confirmaram sombra de foco, sombra de dialog, níveis 8/20 com sua condição responsiva e parâmetros de loading normal/reduzido.

As animações foram pausadas na fixture e as transições foram concluídas antes da captura. Seus parâmetros computados continuaram sendo comparados; não foi medida a evolução temporal de cada animação. A primeira execução capturou um campo durante uma transição de foco, sem diferença de geometria; a captura foi estabilizada. Uma asserção inicial do menu móvel também exigia nível 8 em desktop; foi corrigida para respeitar o breakpoint existente. Esses ajustes ocorreram apenas no ferramental local, sem mudar o CSS do produto para satisfazer os testes.

A preferência reduzida foi exercitada por transformação das condições CSS, sem alterar a preferência do sistema. Os testes de loading complementam a fixture, mas não constituem ensaio em todos os navegadores ou de todo o produto autenticado. As fontes externas foram removidas dos dois lados da fixture. Os dialogs foram representados em HTML local; a comparação não demonstra todos os comportamentos nativos de top layer, foco ou backdrop em execução real.

Servidor apenas em `127.0.0.1` e abas de comparação encerrados após a coleta. Sem Auth, dados reais ou chamadas ao serviço hospedado. Baseline, plano, ledger, lista aprovada, verificador e resultados ficam em `docs/superpowers/foundation-remaining-pilot-2026-12-04/` e no plano local correspondente, já ignorados.

Não foram adicionadas dependências nem alterados TSX, funcionalidades, API, banco, Auth ou infraestrutura. Sem Docker, deploy, commit ou push. Não houve leitura do inventário operacional privado. Os demais trabalhos anteriores e gates operacionais das fases anteriores permanecem preservados.

## Reversão do último recorte

Restaurar somente `design-tokens.css` e as 12 folhas ao baseline imediatamente anterior deste terceiro piloto. Isso preserva os 21 tokens dos dois pilotos anteriores. Conferir mudanças posteriores antes da reversão; não usar reset geral ou restaurar esses arquivos indiscriminadamente a partir de HEAD.

## Próxima proposta — avaliação da seção 4.2

Complexidade: pequena a média para o diagnóstico; implementação posterior somente se justificada.

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Identificar componentes compartilháveis de interface sem criar uma biblioteca paralela |
| Evidência inicial | Já existem `features/shell/`, modal, navegação, ícones, loading e componentes locais; duplicação adicional ainda precisa ser demonstrada |
| Arquivos | Inventário de `frontend/src/features/shell/`, loading, controles e consumidores nos domínios; testes relacionados |
| Causa | Não presumida; semelhança de markup ou tamanho de arquivo não prova responsabilidade compartilhada |
| Entrega | Mapa de componentes existentes, duplicações comprovadas e proposta do menor recorte útil |
| Alternativas | Reutilizar componente existente; extrair primitiva local; manter variação específica do domínio |
| Riscos | Alterar semântica, foco, teclado, validação, aparência ou criar abstrações que dificultem o uso |
| Dependências | Código e ferramentas locais existentes; sem framework ou biblioteca nova |
| Verificação | Leitura de componentes e contratos, referências de uso e testes existentes; sem alterar código nesta avaliação |
| Aceite | Infraestrutura existente respeitada, diferenças de domínio documentadas e proposta concreta antes de qualquer implementação |

O plano mestre exige aprovação antes de avançar. Esta proposta é de avaliação e não autoriza criar ou modificar componentes.
