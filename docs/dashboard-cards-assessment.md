# Dashboard — proposta para capas e cards

Data: 2026-12-04. Continuação da seção 5.1 após os pilotos de carrossel, largura, papéis e recência. Branch `codex/phase-1-security`, HEAD `3111811`. Esta entrega é avaliação; não modifica código de produto.

## Evidência atual

`frontend/src/features/dashboard/worlds-dashboard.css` define `.worlds-cover` com altura fixa de **88 px**, sem override de altura no breakpoint de 650 px. A imagem ocupa essa área com `object-fit: cover`. O card preserva título, papel confirmado, descrição, tags e ação Jogar. Gestão e modalidade ficam sobre a capa.

O botão `.worlds-manage` mede **28×28 px**, com ícone de 16×16 px, abaixo do alvo de 44×44 px adotado no piloto do carrossel. Já existe foco visível no dashboard, fundo sólido no botão e fundo de apoio à modalidade quando há imagem. Jogar tem altura mínima de 48 px. Gestão é exposta apenas conforme as regras atuais de owner/admin.

`SystemsSection` já respeita `cover_focus_x/y`, fornece fallback rúnico quando não há capa e preserva criação e arquivados. O histórico recém-implementado ordena uma cópia da lista visível. Não foi encontrada necessidade de alterar esses contratos para este ajuste visual.

Essas dimensões são evidências do CSS atual, não uma medição visual de produção. Não foi feita auditoria de imagens reais nesta avaliação.

## Alternativas e recomendação

1. **Recomendada: capas de 128 px e gestão de 44×44 px.** Dá mais espaço às imagens e melhora a interação do card, com alteração localizada de CSS. Acrescenta 40 px à área de capa e, em princípio, à altura do card; o efeito total será medido no navegador antes/depois.
2. **Alternativa menor: manter capas de 88 px e ampliar só gestão.** Resolve o alvo de interação, mas adia o destaque das capas solicitado no plano.

128 px é uma escolha de design proposta para aprovação, não um valor deduzido de métricas. A altura fixa mantém reserva previsível para imagens carregadas tardiamente e para o fallback. Preservar imagem, foco configurado, recorte com `object-fit`, fallback e estilo de arquivados. Manter o ícone de gestão com 16 px dentro do alvo ampliado, usando o alinhamento central existente.

Não mover títulos ou ações para dentro da imagem, adicionar animações, transformar o card inteiro em link, criar controles de busca ou alterar a grade neste piloto. Busca/filtros continuam condicionados a evidência de necessidade. A Astra permanece adiada.

## Plano proposto para aprovação

| Item | Proposta |
| --- | --- |
| Problema | Área de capa estreita e alvo de gestão pequeno no card atual |
| Causa confirmada | Altura fixa de 88 px e dimensões de 28×28 px declaradas no CSS |
| Arquivos | `frontend/src/features/dashboard/worlds-dashboard.css`; fixture/testes relevantes e relatório de validação |
| Implementação | Alterar altura da capa para 128 px e largura/altura da gestão para 44 px, em regras limitadas ao dashboard |
| Preservação | Componente, ordenação por recência, papéis, callbacks, rotas, criação, títulos, foco da imagem, API e Auth |
| Dependências | CSS, componentes e ferramentas locais já disponíveis; nenhuma biblioteca ou arte nova |
| Riscos | Maior altura da lista, sobreposição de modalidade/gestão, foco cortado ou novo recorte menos adequado em alguma imagem |
| Mitigação | Comparação antes/depois com imagens sintéticas contrastantes, focos extremos, fallback, textos longos e estados de permissão |
| Complexidade | Pequena; mudança visual localizada, sem alteração de dados |

### Verificação da implementação, se aprovada

1. Preservar baseline dos arquivos envolvidos e alterações anteriores; aplicar somente o delta aprovado.
2. Rodar regressões focadas de cards, papéis e recência; typecheck/build conforme necessário. Não criar teste que apenas replique números do CSS: medir dimensões e sobreposições no navegador.
3. Usar componentes reais numa fixture local com dados sintéticos, sem autenticação remota: larguras 320, 390, 650, 651 e 1440 px, scrollbar nativa e oculta, capas/fallback, focos distintos, títulos longos, owner/mod/user/sem papel e arquivados.
4. Medir capa de 128 px, alvo de gestão ≥44×44 px, ícone de 16 px, ausência de sobreposição e overflow horizontal. Validar teclado, foco visível, destino das ações e ausência de Jogar em arquivados.
5. Comparar alturas antes/depois e confirmar que o topo da lista e o carrossel não mudaram. Documentar limites, evidências e reversão. Não avançar para outra seção automaticamente.

Aceite: capas com mais área visual, gestão com alvo confortável, informação e ações legíveis em todos os casos verificados; sem regressão de permissões, histórico ou criação. Se o aumento de altura comprometer a apresentação nos casos medidos, registrar o problema antes de ampliar o escopo.

## Verificação desta avaliação

`npm test --workspace @rpg/frontend -- test/dashboard-worlds-render.test.ts test/dashboard-roles.test.ts test/dashboard-recency.test.ts`: **3 arquivos, 24 testes aprovados**. São testes da implementação atual, não comprovam o resultado visual proposto. Não houve build nem navegador nesta avaliação.

O inventário de hashes dos cinco arquivos de produto consultados está em `docs/superpowers/dashboard-cards-assessment-2026-12-04/baseline.json`, área ignorada. O código/CSS mantiveram esses hashes. As 111 remoções staged anteriores foram preservadas. O inventário privado não foi lido.

A orientação de alvo de interação segue a tabela local de prioridades da skill UI/UX, também consistente com o piloto anterior. A consulta opcional à base pesquisável da skill não foi executada: Python/launcher indisponíveis. Não foi tratado como resultado de pesquisa.

Sem Docker, dependência nova, serviço pago, banco, deploy, commit ou push. Reversão desta avaliação: remover apenas este relatório e seu inventário local, se desejado. A implementação futura deverá reverter somente seu delta de CSS, preservando trabalhos anteriores.

O plano mestre exige: “Aguardar aprovação antes de modificar o código.” Esta proposta fica pronta para escolha/aprovação; nenhuma das duas alternativas foi implementada.
