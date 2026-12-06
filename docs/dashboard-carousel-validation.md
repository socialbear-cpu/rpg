# Dashboard — validação do carrossel e compactação inicial

Data: 2026-12-04. Primeiro recorte aprovado da seção 5.1, conforme [dashboard-evolution-assessment.md](dashboard-evolution-assessment.md). A Astra permanece adiada.

Atualização posterior: o overflow nativo estreito descrito neste registro foi corrigido em um recorte aprovado separado; ver [dashboard-overflow-validation.md](dashboard-overflow-validation.md). As medições abaixo preservam a evidência histórica anterior à correção.

## Resultado entregue

`RunicCarousel` agora responde a ArrowLeft/ArrowRight/Home/End somente em eventos de botão dentro do grupo de controles, sem Alt/Ctrl/Meta. As setas fazem wrap; Home/End selecionam os extremos. O foco permanece no botão, e Tab, Enter e Espaço mantêm o tratamento nativo.

Setas e paginação têm **44×44 px**. Foram ajustados somente os 13 valores CSS previstos para controles, margens e paddings introdutórios. Fontes, dimensões do ornamento, descrições completas e reserva de altura permaneceram. Os três conteúdos, links, ordem, estados ARIA e ausência de autoplay também foram preservados.

Nas medições da fixture, a seção de sistemas subiu **18 px até 650 px de largura** e **22 px acima desse breakpoint**, nos três slides. O fundo, a navegação e os cards não foram redesenhados.

## Arquivos do recorte

| Arquivo | Alteração |
| --- | --- |
| `frontend/src/features/dashboard/runic-carousel.tsx` | Handler de teclado no grupo de controles |
| `frontend/src/features/dashboard/worlds-dashboard.css` | 13 medidas aprovadas |
| `frontend/test/runic-carousel-interaction.test.ts` | 11 casos montados de interação |

`dashboard.tsx`, `systems-section.tsx`, `dashboard.css`, a ponte, o header, contratos, tokens e a referência da Astra permaneceram com os hashes do diagnóstico. Não houve mudança de ordenação, papéis, capas, busca, filtros, API, storage ou regras de acesso.

## Verificações

| Verificação | Resultado |
| --- | --- |
| Teste antes da implementação | Atalho de teclado falhou como esperado; dez casos existentes/limites passaram |
| Testes focados | **5 arquivos, 39 testes aprovados**, saída 0 |
| `npm run typecheck --workspace @rpg/frontend` | Aprovado na revisão final |
| `npm run build --workspace @rpg/frontend` | Aprovado, incluindo CSS, TypeScript e geração de páginas |
| AST do CSS | Exatamente 13 valores alterados; mesmos seletores, propriedades, ordem e media queries |
| Hashes preservados | Oito outros arquivos/ativos do baseline intactos |
| Browser | **30 combinações verificadas**, com redução da introdução, alvos de 44 px e conteúdo preservado; ressalva nativa de 320 px abaixo |
| Teclado nativo no browser | End/Home, ativação por Enter/Espaço e saída por Tab confirmados; foco preservado após End |
| Revisão independente | Aprovada estaticamente, sem problemas acionáveis no recorte |
| `git diff --check` e `git diff --cached --check` | Aprovados |

Comando dos testes:

```text
npm test --workspace @rpg/frontend -- test/runic-carousel-interaction.test.ts test/dashboard-worlds-render.test.ts test/dashboard-carousel-render.test.ts test/app-header-render.test.ts test/ui-render.test.ts
```

Os testes montados cobrem clique anterior/próximo com wrap, paginação/conteúdo/destino, teclado/foco, modificadores, origem fora do botão/grupo, teclas nativas não canceladas e ausência de autoplay. Este último remonta o componente sob fake timers, confere zero timers desde a montagem e avança o relógio.

A revisão independente comparou componente e CSS ao baseline e conferiu os hashes preservados. Não executou o navegador ou repetiu testes/build. O refinamento final do teste de timers não mudou código de produto; a regressão focada e o typecheck foram repetidos com sucesso.

## Medições no navegador e limitação encontrada

A fixture usa `Dashboard`, `RunicCarousel`, `SystemsSection`, ponte e estilos reais. API e router foram substituídos por dados locais, e o header por uma composição de teste com a marca real, evitando Auth e requisições. Não é uma execução autenticada de toda a aplicação.

Foram comparadas larguras de **320, 390, 650, 651 e 1440 px**, três slides e dois modos de scrollbar. O modo overlay usa `scrollbar-width: none` apenas na fixture para reservar toda a largura CSS; o modo nativo preserva a scrollbar do Windows. Essa configuração não foi aplicada ao produto.

- Em todas as 30 combinações, os controles mediram 44×44 px, couberam na largura útil e os títulos, descrições, destinos e seleção corresponderam ao baseline.
- Nos 15 casos overlay, não houve overflow horizontal, inclusive em 320 px.
- Com scrollbar nativo, **já havia overflow horizontal de 15 px em 320 px no baseline**, e ele permaneceu com a mesma extensão. Os outros casos nativos não apresentaram overflow horizontal.
- A causa observada em 320 px é `body` com mínimo de 320 px na folha legada versus largura útil de 305 px após descontar a scrollbar. Não foi causado pelos novos controles.
- Em 651 px nativos, a compactação eliminou a necessidade de scrollbar vertical na fixture: a largura útil mudou de 636 para 651 px. Cards ficaram 7,5 px mais largos, compatível com a distribuição dos 15 px em duas colunas; suas alturas e altura das capas permaneceram. Nos casos com a mesma largura útil, a geometria dos cards permaneceu igual.

Por isso, não se afirma ausência universal de overflow nem equivalência geométrica integral com a versão anterior. A meta de ausência de overflow do diagnóstico foi atendida no modo overlay e nos demais viewports nativos; o caso nativo estreito permanece uma pendência explícita, com proposta abaixo. Nenhum CSS fora das 13 medidas aprovadas foi alterado para mascarar a limitação.

Home/End foram exercitados no botão de próximo; Enter e Espaço avançaram os slides; Tab saiu do grupo e alcançou “Criar sistema”. A inspeção lado a lado foi feita também no mesmo destaque. Não foram ensaiados todos os leitores de tela ou navegadores. Fontes externas foram removidas da fixture, e não houve tráfego para dados hospedados.

Os bundles, baselines, medições e diferenças CSS ficam em `docs/superpowers/dashboard-carousel-pilot-2026-12-04/`, área ignorada. Servidor somente em `127.0.0.1` e aba de comparação foram encerrados após a coleta.

## Preservação e reversão

Sem nova dependência, imagens, API, Auth, banco, infraestrutura, Docker, deploy, commit ou push. Os trabalhos anteriores e as 111 remoções staged permaneceram. O inventário privado não foi lido.

Para reverter este recorte, restaurar somente o carrossel e `worlds-dashboard.css` ao baseline deste piloto e remover o teste de interação, após conferir mudanças posteriores. Não restaurar a árvore inteira a partir de HEAD.

A seção 5.1 continua em andamento. Priorização por recência exige fonte real de último acesso; papéis devem usar memberships resolvidas; destaque de capas/cards e eventual busca/filtro ainda têm propostas próprias. A Astra não será retomada implicitamente.

## Próxima proposta — overflow nativo estreito do dashboard

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Dashboard com scrollbar nativo em viewport de 320 px tem largura útil de 305 px e body mínimo de 320 px |
| Evidência | Mesma diferença de 15 px antes/depois, com caixas do body e dashboard medindo 320 px e clientWidth 305 px |
| Arquivos | `frontend/src/features/dashboard/worlds-dashboard.css`, testes/verificador local e relatório |
| Causa | Mínimo legado global combinado com scrollbar que ocupa espaço; não é overflow do carrossel |
| Solução | Propor regra escopada `body:has(.worlds-dashboard) { min-width: 0; }`, preservando o mínimo das demais páginas; `:has` já é usado pelo CSS do produto |
| Alternativas | Manter limitação; mudar o mínimo global, descartado por afetar outros contextos; não esconder scrollbar como correção de produto |
| Riscos | Alterar mínimo fora do dashboard ou expor conteúdo estreito; não mudar cards/controles para compensar a largura |
| Dependências | CSS e ferramentas existentes, sem biblioteca nova |
| Verificação | Baseline, gate local da regra, browser com scrollbar nativo/overlay em 320/390/650/651/1440 px; controles/capas/CTA completos; prova de escopo em outra página e regressão focada/build |
| Aceite | Dashboard sem overflow horizontal nativo em 320 px; outras páginas mantêm mínimo anterior; somente a regra escopada adicionada |

O plano mestre exige aprovação antes desse novo ajuste. A regra proposta acima ainda não foi implementada.
