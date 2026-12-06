# Dashboard — validação do overflow estreito

Data: 2026-12-04. Execução da correção explicitamente aprovada na proposta final de [dashboard-carousel-validation.md](dashboard-carousel-validation.md).

## Resultado

Adicionada somente esta regra em `frontend/src/features/dashboard/worlds-dashboard.css`:

```css
body:has(.worlds-dashboard) { min-width: 0; }
```

O dashboard passa a usar a largura disponível quando a scrollbar nativa ocupa espaço. Na fixture de 320 px do navegador conectado, a largura útil de 305 px já não produz os 15 px de overflow anteriores. As demais páginas mantêm o mínimo legado de 320 px, mesmo com a folha do dashboard carregada.

Não foram ocultadas scrollbars de produto, alterados controles/cards ou reduzido o mínimo global. A regra deixa de se aplicar quando o dashboard sai do DOM. A Astra permanece adiada.

## Verificação

| Verificação | Resultado |
| --- | --- |
| Gate antes da implementação | Falha esperada: a correção escopada ainda não existia |
| Verificador AST | Exatamente uma regra e uma declaração adicionadas; todos os demais nós CSS preservados |
| Hashes do baseline | Cinco outros arquivos intactos: CSS legado, carrossel, dashboard, seção de sistemas e layout raiz |
| Regressão focada | **5 arquivos, 39 testes aprovados**, saída 0 |
| `npm run build --workspace @rpg/frontend` | Aprovado, incluindo CSS, TypeScript e geração de páginas |
| Browser: dashboard | **30 cenários aprovados**, sem overflow horizontal após a correção |
| Browser: escopo | **10 verificações aprovadas** de controle sem dashboard e remoção/restauração da classe |
| Revisão independente | Aprovada, sem problemas acionáveis |
| `git diff --check` e `git diff --cached --check` | Aprovados |

Comando dos testes:

```text
npm test --workspace @rpg/frontend -- test/runic-carousel-interaction.test.ts test/dashboard-worlds-render.test.ts test/dashboard-carousel-render.test.ts test/app-header-render.test.ts test/ui-render.test.ts
```

Os testes de renderização/interação são regressão, não prova de comportamento CSS; a evidência do overflow vem do navegador. A revisão independente executou o gate AST/hash e conferiu cascata e escopo, sem repetir testes/build/browser.

## Ensaio no navegador e limites

Foram comparadas larguras de **320, 390, 650, 651 e 1440 px**, três slides e modos de scrollbar nativo/overlay. Os bundles JS dos dois lados são idênticos, posteriores à melhoria do carrossel; somente o CSS da largura difere.

Em todos os casos, não houve overflow horizontal após o ajuste. Em 320 px nativos, os três slides passaram de 15 px de overflow para zero; os cinco controles do carrossel permaneceram 44×44 px. Capas mantiveram altura, e textos/destinos/seleção permaneceram iguais.

Cada combinação de largura/scrollbar também verificou:

- Com dashboard: mínimo computado do body de `0px`.
- Após retirar a classe do dashboard na fixture: mínimo de `320px`.
- Após restaurar a classe: mínimo de `0px`.
- Em documento de controle sem dashboard, com a mesma folha carregada: mínimo de `320px` antes e depois.

A alternância de classe é um ensaio local da condição CSS, não navegação autenticada da aplicação. O documento de controle representa ausência do dashboard; não significa inspeção visual de todas as demais rotas.

Foram reutilizados componentes reais do dashboard com dados locais e substituições de API/router/header, conforme o piloto anterior. Fontes externas foram removidas da fixture. O modo overlay é uma configuração de teste; não foi acrescentado ao CSS do produto. As medições foram feitas no navegador conectado, sem certificar todos os motores ou o conteúdo futuro de usuários.

Servidor somente em `127.0.0.1` e aba de comparação encerrados após a coleta. Baseline, plano, ledger, verificador, bundles e resultados ficam em `docs/superpowers/dashboard-overflow-pilot-2026-12-04/`, área ignorada.

## Preservação e reversão

Sem dependência, componente, CSS legado global, API, Auth, banco, infraestrutura, imagem, Docker, serviço hospedado, deploy, commit ou push. Os demais trabalhos anteriores e as 111 remoções staged foram preservados; o inventário privado não foi lido.

Para reverter apenas esta correção, retirar a regra escopada ou restaurar a folha ao baseline deste piloto, após conferir alterações posteriores. Não usar o baseline anterior ao carrossel nem restaurar a árvore inteira a partir de HEAD.

A limitação nativa de 320 px registrada no primeiro piloto foi resolvida nos cenários verificados. A seção 5.1 continua em andamento: papéis, recência, destaque de capas/cards e eventual busca/filtro ainda dependem de propostas próprias.

## Próxima proposta — avaliação dos papéis nos cards

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Cards não distinguem explicitamente o papel real do usuário no sistema |
| Evidência | Há memberships `owner/mod/user`, mas o dashboard retém apenas IDs de owners e flag de admin |
| Arquivos | Dashboard, `SystemsSection`, contratos existentes de membership e testes relacionados |
| Causa | Projeção de dados atual foi feita para expor gestão, sem apresentação dos demais papéis |
| Entrega | Definir rótulos e estados baseados em participação resolvida, sem inferir “Jogador” de ausência de owner |
| Alternativas | Rótulo somente para papel conhecido; manter cards sem rótulo; diferenciar visitante e indisponibilidade apenas com evidência suficiente |
| Riscos | Confundir visibilidade com participação ou admin global com mestre; exibir papel falso durante falha/carregamento |
| Dependências | Dados já disponíveis; não presumir alteração de API ou banco |
| Verificação | Leitura do contrato/consumidores, estados de carga/falha e testes locais; sem alterar apresentação nesta avaliação |
| Aceite | Proposta concreta de dados, rótulos e testes, preservando permissões e ações existentes |

O plano mestre exige aprovação antes de avançar. A proposta acima é de avaliação e não autoriza alterar rótulos ou dados dos cards.
