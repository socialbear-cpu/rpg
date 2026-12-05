# Fundação visual — avaliação dos grupos restantes

Data: 2026-12-04. Escopo: diagnóstico local de sombras, camadas, breakpoints, animações e estados. Nenhum CSS foi alterado nesta avaliação.

## Decisão recomendada

Preservar estados e breakpoints já existentes. Propor sete tokens consumidos para equivalências concretas de sombras, movimento e dois níveis de menus do cabeçalho, mantendo todos os valores atuais. Não introduzir uma escala global de `z-index`, uma duração única de animação ou um breakpoint único para layouts diferentes.

O recorte proposto altera **25 declarações em 12 folhas CSS**, além das sete definições em `design-tokens.css`. Embora distribuído em mais arquivos que os pilotos anteriores, limita-se a valores existentes e a uma lista exata de consumidores; não inclui mudanças de seletores ou estrutura.

## Inventário observado

Foram analisados 35 arquivos CSS, incluindo a fundação criada pelos pilotos. A contagem sintática encontrou 89 declarações de `box-shadow`, 54 de `z-index`, 43 de `transition`, 17 de `animation` e 78 regras `@media`, das quais 13 tratam movimento reduzido. Isso não demonstra defeitos nem identifica automaticamente regras obsoletas.

Inventário detalhado e candidatos com hashes locais: `docs/superpowers/foundation-remaining-assessment-2026-12-04/`. O conteúdo não inclui dados reais ou inventário operacional privado.

## Estados existentes

Os nove tokens `--bifrost-tab-*` de `globals.css` já são compartilhados e todos possuem consumidores CSS: texto normal, hover, selecionado, fundos de hover/seleção, borda selecionada, indicador e foco. Permanecem no escopo global atual. Movê-los entre arquivos sem outro benefício não é necessário para criar uma segunda definição da mesma fundação.

Preservar `aria-selected`, `aria-current`, `:hover`, `:focus-visible`, seus seletores e suas diferenças de cor. Não tratar feedback de campos e estado de aba como papéis intercambiáveis.

## Sombras e movimento: equivalências concretas

| Token proposto | Valor existente | Declarações candidatas | Justificativa |
| --- | --- | ---: | --- |
| `--bifrost-shadow-field-focus` | `0 0 0 3px #bb89ff26` | 6 | Mesmo realce de campos em acesso, criação de personagem, workspace, overlays, busca de amigos e gestão |
| `--bifrost-shadow-dialog` | `0 24px 80px #0008` | 2 | Popup de recompensa e regra compartilhada de dialogs |
| `--bifrost-shadow-popover` | `0 16px 48px #0008` | 2 | Superfícies de menus/pickers e resultados de busca em overlays |
| `--bifrost-motion-feedback` | `.16s ease` | 8 | Mesma combinação de duração/curva em transições de feedback, mantendo a lista de propriedades de cada consumidor |
| `--bifrost-motion-loading` | `160ms ease-out` | 3 | Entrada, saída e variante de painel do carregamento Bifrost |

A busca de amigos usa `:focus-within` no contêiner do campo, enquanto outros consumidores usam `:focus` no próprio controle. Compartilhar o valor da sombra não autoriza trocar os seletores.

O token de movimento substitui somente o fragmento de duração e curva aprovado. Nomes das animações, propriedades das transições, ordem, `both`, iterações e exceções permanecem iguais. A transição de runas de 120 ms, pulsos de skeleton, giro de atualização e transições de cards sem curva explícita não entram no recorte.

## Camadas: compartilhar apenas papéis do mesmo contexto

O cabeçalho possui dois pares com o mesmo papel e valor:

| Token proposto | Valor | Consumidores exatos |
| --- | --- | --- |
| `--bifrost-layer-header-menu` | `8` | `.app-header-social-popover` e `.app-header-mobile-menu nav` |
| `--bifrost-layer-header-account` | `20` | `.app-header-profile-popover` e `.app-header-character-popover` |

Esses nomes documentam níveis locais do cabeçalho. Não os apresentar como ordem global para toda a aplicação. O cabeçalho continua com `z-index: 5`; ornamentos negativos, conversa flutuante 30/31, picker 40, launcher de mensagens 80 e loading 10000 continuam nas regras existentes.

`Modal` abre com `showModal()`, enquanto `MessagesPopup` usa `show()`. A distinção confirma que não se deve inferir a sobreposição de todas as superfícies apenas pelo número do `z-index`. Não mudar mecanismos de abertura, posição, foco, backdrop ou contextos de empilhamento.

## Breakpoints: preservar e documentar

Normalizando apenas espaços da escrita, as condições mais frequentes são máximos de 600 px (13 regras), 620 px (11), 760 px (8), 520 px (6) e 650 px (6). Frequência ou proximidade numérica não demonstra equivalência de comportamento.

| Área inspecionada | Condições atuais e exemplos de papel |
| --- | --- |
| Cabeçalho | 1100 px ajusta cabeçalho/navegação; 960 px ajusta o conjunto do cabeçalho; 600 px ajusta shell/popovers; 520 px ajusta cabeçalho/marca |
| Workspace | 900 px ajusta a área de trocas; 760 e 520 px ajustam gutters e relação com o cabeçalho |
| Overlays | 700 px ajusta painéis de notificação e popovers; 520 px ajusta cabeçalhos internos dos dialogs |

Manter condições numéricas e regras atuais. Não introduzir um pré-processador, framework, biblioteca de custom media ou variáveis de breakpoint sem consumidores válidos neste fluxo CSS. A tabela é uma referência dos usos inspecionados, não um novo contrato responsivo universal.

## Arquivos e limite da edição proposta

Além de `frontend/app/design-tokens.css`, a lista exata é:

| Folha | Declarações a alterar |
| --- | ---: |
| `frontend/app/account-page.css` | 2 |
| `frontend/app/globals.css` | 1 |
| `frontend/src/features/characters/character-creation.css` | 1 |
| `frontend/src/features/daily-login/daily-login-popup.css` | 1 |
| `frontend/src/features/dashboard/worlds-dashboard.css` | 1 |
| `frontend/src/features/loading/bifrost-loading.css` | 3 |
| `frontend/src/features/messages/messages.css` | 2 |
| `frontend/src/features/shell/overlays.css` | 4 |
| `frontend/src/features/shell/workspace.css` | 1 |
| `frontend/src/features/social/friends-page.css` | 4 |
| `frontend/src/features/system-management/system-management-page.css` | 1 |
| `frontend/src/features/shell/app-header.css` | 4 |

Não substituir outras sombras ou ocorrências de 8, 20, 160 ou `.16s`. O arquivo local de candidatos delimita seletor, propriedade e valor anterior de cada declaração.

## Proposta para aprovação

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Valores equivalentes de sombra e feedback estão copiados; dois pares de camadas do cabeçalho não têm nomes compartilhados |
| Evidência | 10 sombras, oito transições, três animações e quatro níveis de popovers delimitados por AST |
| Arquivos | Fonte de tokens e as 12 folhas listadas, relatório e verificadores locais |
| Causa | Definições introduzidas por funcionalidade antes da consolidação da fundação |
| Solução | Sete tokens com valores atuais e substituição de somente 25 declarações; preservar estados e media queries |
| Alternativas | Manter cópias; extrair somente sombras. Uma normalização global de tempos, camadas e breakpoints foi descartada por misturar contextos |
| Riscos | Invalidar shorthands, alterar foco, resolução de variáveis ou ordem de sobreposição; confundir movimento reduzido com ausência de toda animação |
| Dependências | Apenas CSS, Next e ferramentas locais existentes; sem infraestrutura ou bibliotecas novas |
| Verificação | Baseline dos 13 arquivos; equivalência AST com expansão de tokens; invariantes de media queries e keyframes; testes focados de UI, dialogs, amigos, mensagens e loading; build Next e fixture local com foco, superfícies, menus e movimento |
| Aceite | Sete tokens novos consumidos, 25 declarações delimitadas, valores e ordem preservados, estilos computados equivalentes, nove tokens de abas e breakpoints intactos |

Comparar estados estáveis antes/depois em mobile e desktop. Para movimento, comparar também parâmetros computados de animação/transição, sem tratar frames capturados em instantes diferentes como prova de regressão. Exercitar o ramo CSS reduzido e os testes existentes de loading; declarar separadamente o alcance da fixture e do comportamento real de `matchMedia`.

## Verificação desta avaliação e continuidade

O PostCSS analisou os arquivos sem erro e confirmou 25 candidatos em 12 folhas. Os nove tokens de abas têm consumidores CSS. O verificador do segundo piloto passou novamente: 12 declarações, quatro tokens novos e 17 anteriores preservados. `git diff --check` e `git diff --cached --check` passaram.

Não houve nova execução de testes de aplicação, build ou navegador nesta avaliação documental. Os CSS atuais foram preservados. Sem leitura do inventário privado, mudanças de produto, dependências, banco, infraestrutura, deploy, commit ou push. Os trabalhos anteriores, incluindo as 111 remoções staged, permanecem.

Este diagnóstico cobre os grupos restantes da seção 4.1, mas o recorte proposto ainda não foi implementado. A consolidação não exige converter todo valor literal em variável; exceções justificadas e tokens já compartilhados permanecem. Após eventual execução aprovada e verificada, consolidar o status da seção antes de propor o diagnóstico dos componentes compartilhados da seção 4.2.

Reversão desta entrega: remover apenas este relatório e os artefatos locais correspondentes, se desejado. A implementação depende de aprovação conforme o plano mestre.
