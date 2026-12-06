# Seleção de personagens — consolidação do recorte 5.2

Data: 2026-12-05. A continuidade da Fase5 foi aprovada de forma geral; ver [autorização e status](phase-5-execution-status.md). Não solicitar novas aprovações para pilotos dentro das subseções5.1–5.8.

| Requisito | Situação |
| --- | --- |
| Slots vazios identificáveis | Vazio inicial explícito; preenchimentos decorativos de páginas parciais removidos |
| Criação a partir da área da galeria | Card inicial e card único na última página parcial chamam o fluxo existente, sem prometer capacidade ou acrescentar páginas |
| Retratos quando existentes | Sem campo explícito de retrato no contrato consultado; runas preservadas. Imagens arbitrárias da ficha não foram reinterpretadas como retratos |
| Destacar selecionado | Classe de seleção existente preservada; criação mantém a seleção fornecida por CharacterEntry. Nenhuma persistência geral nova foi inventada |
| Nome e nível | Título e nível vindos de dados reais preservados; falhas de carregamento não inventam nível |
| Ações próximas | Entrada no próprio card; criação na área principal e rodapé; controles de paginação ampliados |
| Limites e regras | Tamanho de página continua cinco; não tratado como quota. API, formulário e regras de autorização não alterados |

Os pilotos cobriram estado vazio, listas de1/4/5/6/7/10/11 personagens, páginas e transições de viewport, com resultados nos relatórios vinculados pelo status da Fase5. Isso não substitui teste autenticado do servidor nem certifica regras de um banco remoto.

Não há necessidade demonstrada de adicionar uma etapa de seleção antes da entrada, sincronizar seleção entre sessões ou criar um novo campo de retrato. Essas ampliações não são pré-requisitos para seguir ao diagnóstico5.3. Se aparecer uma fonte explícita de retrato ou outro problema confirmado dentro do escopo, a aprovação geral permite tratá-lo sem nova pergunta de permissão.

Esta revisão não modifica código nem executa testes novos. Próximo passo: diagnóstico atualizado da criação de personagem, preservando o renderizador e os modos existentes.
