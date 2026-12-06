# Dashboard — capas e gestão dos cards

Data: 2026-12-04. Piloto implementado conforme opção recomendada aprovada em [dashboard-cards-assessment.md](dashboard-cards-assessment.md).

## Resultado e arquivos

A única alteração de produto está em `frontend/src/features/dashboard/worlds-dashboard.css`: altura de `.worlds-cover` de 88 para **128 px**; largura e altura de `.worlds-manage` de 28 para **44 px**. O ícone permanece com **16×16 px**. Duas regras alteradas, sem novas regras ou componentes.

As capas ganham área visual e o botão de gestão oferece alvo maior. Não houve mudança de grade, carrossel, topo da lista, texto, foco configurado da imagem, fallback, papéis, criação, callbacks ou recência. As regras existentes continuam controlando gestão e entrada em sistemas ativos/arquivados.

## Evidência de verificação

Antes da edição, a fixture executou os componentes reais com CSS anterior/atual ainda idêntico: os 20 cenários falharam nos critérios esperados de capa de 128 px, gestão de 44 px e aumento de altura do card. O resultado foi salvo como `browser-red.json`. Após o delta aprovado, **20/20 cenários passaram**, registrados em `browser-result.json`.

Cada cenário compara antes/depois em uma combinação das larguras **320, 390, 650, 651 e 1440 px**, scrollbar nativa/oculta e admin ativo/inativo. São cinco cards por lista: mestre, moderador, jogador, visitante sem papel e arquivado. Inclui capa sintética com foco nos extremos, fallback sem imagem, título longo e descrição extensa.

Medições e verificações aprovadas:

- Capas anteriores de 88 px e atuais de 128 px; gestão de 44×44 px e ícone de 16×16 px.
- Altura de cada card aumenta exatamente 40 px; larguras, posição inicial da lista e geometria do carrossel permanecem iguais antes/depois nos casos medidos.
- Sem overflow horizontal, colisão de modalidade com gestão ou invasão da área de conteúdo. Gestão permanece dentro da capa.
- Imagem mantém `object-fit: cover`, foco configurado e presença/fallback. Nomes, papéis, gestão condicionada e disponibilidade de Jogar preservados.
- Ações de gestão, Jogar e criação chegam aos mesmos destinos, inspecionados através do router substituído na fixture.

No preview de 390 px, Tab/Shift+Tab alcançaram o botão de gestão com `:focus-visible`, outline de 2 px e offset de 4 px. Enter acionou `/dashboard/systems/owner/manage`. A inspeção visual confirmou o alvo ampliado e o contorno visível. A captura após foco inclui rolagem automática do iframe; a comparação geométrica de topo/carrossel foi realizada antes dessa interação.

Comando focado: `npm test --workspace @rpg/frontend -- test/dashboard-worlds-render.test.ts test/dashboard-roles.test.ts test/dashboard-recency.test.ts` — **3 arquivos, 24 testes aprovados**. `npm run build --workspace @rpg/frontend` — build de produção e TypeScript aprovados. `git diff --check` e `git diff --cached --check` sem erros.

A revisão independente somente leitura confirmou exatamente as três mudanças de dimensão nas duas regras, sem achados acionáveis. Não foram criados testes que apenas repetem o CSS; a geometria foi validada no navegador.

## Limites e preservação

Fixture local no Brave com Dashboard, SystemsSection, RunicCarousel e LoginBridge reais; API, header e router substituídos. Sem dados reais de conta ou acesso autenticado à implantação. As imagens sintéticas não certificam o enquadramento de todas as capas existentes. A lista fica mais alta de propósito, pelo aumento de 40 px por linha de cards; não foi prometida equivalência visual ou densidade anterior.

Baseline e artefatos em `docs/superpowers/dashboard-cards-pilot-2026-12-04/`, área ignorada. Dos cinco arquivos de produto inventariados, apenas o CSS previsto mudou; os outros quatro mantiveram hashes. As 111 remoções staged anteriores foram preservadas. Inventário privado continua ignorado e não foi lido. Servidor temporário encerrado e aba de teste fechada.

Sem alteração de API, Auth, banco, dependências ou infraestrutura. Sem Docker, commit, push ou deploy. A Astra permanece adiada.

## Reversão e próximo recorte

Reverter somente as dimensões deste piloto: capa 128→88 px e gestão 44→28 px. A cópia anterior do CSS em `before/` serve de referência; não restaurar HEAD nem a árvore inteira, pois há trabalhos anteriores ainda não commitados.

O próximo recorte sugerido é revisar o fechamento da seção 5.1 e a necessidade real de busca/filtros antes de propor a seleção de personagens (5.2). Esta entrega não implementa busca, filtros ou outra tela e não autoriza avanço automático.
