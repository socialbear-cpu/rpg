# Criação de personagem — validação da seção5.3

Data:2026-12-05. Execução sob aprovação geral da Fase5, registrada em [phase-5-execution-status.md](phase-5-execution-status.md). Spec: [character-creation-assessment.md](character-creation-assessment.md).

## Resultado

O formulário respeita `definition.layout_mode`: ficha única ou criação por etapas. Definições sem modo explícito mantêm o comportamento anterior de ficha única. O modo por etapas passa por nome, cada etapa configurada completa e revisão final. Etapas usam o renderizador existente com composição, campos e opções juntos, preservando a ficha personalizada.

Nome e campos inválidos apresentam mensagens adjacentes com `aria-invalid` e `aria-describedby`, incluindo grupos de escolha em cards/canvas. A validação bloqueia a etapa atual ou o envio completo conforme necessário; o resumo revalida e retorna à etapa inválida. Erros gerais do servidor continuam gerais, sem atribuição fictícia a campos.

Valores válidos permanecem no estado ao avançar/voltar e após erro do servidor. A poda existente remove escolhas que deixam de estar disponíveis; atributos ocultos não são enviados. Números são convertidos no payload, seleções preservam as regras existentes e nome é normalizado. `saving` bloqueia submissão e navegação/cancelamento pelos botões. Não foi criado storage de rascunhos nem recuperação após recarregar/cancelar.

O editor da ficha também preserva o modo explícito ao salvar. Antes, a gravação sempre convertia para single_page; agora conserva step_by_step quando existente e mantém single_page para ausência de modo, sem alterar a normalização de composições ou campos.

## Arquivos do recorte

| Arquivo | Delta |
| --- | --- |
| `frontend/src/features/characters/character-form.tsx` | Modo configurado, etapas completas, estado/validação por campo e envio protegido |
| `frontend/src/features/character-sheet/character-sheet-step-renderer.tsx` | Prop opcional de erros e associação de mensagens; renderização normal preservada sem erros |
| `frontend/src/features/characters/character-creation.css` | Erros/progresso/resumo e largura limitada à página de criação |
| `frontend/src/features/system-creation/system-sheet-editor.tsx` | Preservação do modo ao gravar e nome da variável correspondente |
| `frontend/test/character-form-interaction.test.ts` |10 casos montados de navegação, validação, condições, composições, saving e falhas |
| `frontend/test/system-sheet-layout-mode.test.ts` |3 casos de gravação para ambos os modos e fallback |

## Evidência e correções

RED inicial:4 falhas/1 passe, confirmando modo ignorado, ausência de erros locais e envio durante saving. Após implementar, os testes passaram.

A revisão independente encontrou um problema de preservação: uma etapa com instruções visuais legadas não vinculadas podia desaparecer junto de uma composição condicional. Dois testes reproduziram a falha nos dois modos. O filtro passou a considerar grupos de elementos independentes e visibilidade de composições vinculadas; ambos os testes passaram. A revisão não apontou outros problemas naquele delta.

O teste de gravação do editor foi adicionado após identificar o modo forçado no ponto de salvamento:1 falha/2 passes antes;3 passes após corrigir. Decisão de escopo: incluir essa correção mínima para preservar a configuração do mestre. Custo potencial: o payload de salvamento passa a conservar step_by_step em vez de convertê-lo, comportamento intencional coberto pelo teste; o resto da normalização foi mantido. Esse complemento ocorreu depois da revisão independente, sendo verificado por RED→GREEN e regressões, sem nova revisão.

Comando final: `npm test --workspace @rpg/frontend -- test/character-form-interaction.test.ts test/system-sheet-layout-mode.test.ts test/character-entry-render.test.ts src/features/character-sheet src/features/system-creation/sheet-model.test.ts` — **6 arquivos,48 testes aprovados**. Inclui interações, regressão de renderização, condições, formatação e modelo de ficha; não são48 testes novos. `npm run build --workspace @rpg/frontend` — build de produção e TypeScript aprovados. Diff-checks do trabalho e índice sem erros.

## Navegador

Fixture no Brave com CharacterForm, CharacterCreationPage e renderizador reais; header/navegação e salvamento substituídos, dados sintéticos. **20 cenários aprovados**: larguras320/390/620/621/1440 px, alturas600/900 px e modos single_page/step_by_step.

Cobertura: modo, nome inválido, associação dos erros, composição junto das escolhas canvas, erro de escolha obrigatória, payload, erro de servidor com valores preservados, bloqueio durante saving, retorno entre etapas, resumo, mudança de condição e exclusão da escolha oculta do payload. Geometria conferiu ausência de overflow horizontal, mensagens contidas e ações≥44 px.

O ensaio inicial passou funcionalmente, mas quatro cenários de320 px falharam na largura por `body{min-width:320px}` legado com scrollbar nativa. Correção somente enquanto `.character-creation-page` existe: `body:has(.character-creation-page){min-width:0}`. Não altera mínimo das demais telas. Resultado inicial preservado em `browser-initial.json`; final20/20 em `browser-result.json`.

No preview por etapas de390 px, preenchimento e navegação por teclado mostraram erros de Origem/Idade, preservaram a composição, selecionaram Fogo por Espaço e produziram o resumo com valores reais. Na ficha única, Tab alcançou Criar com foco visível de2 px; Enter mostrou mensagens locais de nome, Origem e Idade. O body computado da criação após correção foi0 px. As capturas inspecionaram etapas distintas, não equivalência entre modos.

Uma falha inicial da própria fixture foi corrigida adicionando mock de next/navigation, importado pelo loading; não exigiu mudança de produto. Não confundir esse erro de empacotamento local com defeito do app.

## Limites e preservação

O ensaio não grava personagens/fichas reais nem substitui teste autenticado contra backend. O salvamento no editor foi verificado com API e builder substituídos no teste montado, preservando campos no payload e o validador real. Nenhuma definição de ficha existente foi migrada ou regravada nesta tarefa.

Dos oito arquivos de produto/teste inventariados, quatro arquivos previstos mudaram e quatro permaneceram idênticos, incluindo CharacterEntry, condições, contrato de ficha e teste de renderização existente. As111 remoções staged anteriores permanecem. Inventário privado não lido e continua ignorado. Baselines/planos/ledger/fixture em `docs/superpowers/character-creation-pilot-2026-12-05/`, área ignorada.

Servidor temporário encerrado e aba de teste fechada. Sem dependência nova, API/backend/Auth/banco, novo storage, Docker, commit, push ou deploy. A Astra continua adiada.

## Reversão e continuidade

Reverter apenas o delta dos quatro arquivos de produto ao baseline deste piloto e remover os dois testes novos se desejado. Não restaurar HEAD ou a árvore inteira: existem alterações anteriores não commitadas. Nenhum dado persistido precisa ser revertido, pois não houve gravação remota.

Os requisitos de navegação, modos, validação local e retenção entre etapas da seção5.3 estão implementados neste recorte. Próxima subseção autorizada:5.4, diagnóstico e evolução dos saguões de texto/voz, preservando os recursos específicos de cada modalidade. A Fase5 inteira ainda não está concluída.
