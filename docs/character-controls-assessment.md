# Galeria — proposta para controles de paginação

Data: 2026-12-04. Continuação da seção 5.2 após o estado vazio aprovado. Branch `codex/phase-1-security`, HEAD `3111811`. Avaliação sem alteração de código.

## Problema e evidência

`characters.css` define `.character-carousel-control` com **34×34 px**. O botão anterior fica em `left:0`, o próximo em `right:0`; a área `.character-carousel` tem padding lateral de **42 px**. Isso reserva 8 px entre o botão e a grade no desktop.

`CharacterGallery` mostra esses botões conforme a página atual, com rótulos acessíveis, `aria-controls` e callbacks de próxima/anterior. A paginação usa cinco personagens por página; não é limite de criação. Com até cinco personagens não há próximo; o vazio já usa o card de criação aprovado.

Em ≤760 px, o CSS oculta os controles e mostra todos os personagens em uma lista horizontal com scroll-snap. Não transformar esse arraste em paginação nem acrescentar novos atalhos nesta rodada. Foco visível já existe nos controles; o piloto deve preservá-lo e conferir sua área livre.

Apenas ampliar 34→44 mantendo padding42 pode invadir a grade em 2 px. A reserva lateral deve acompanhar a mudança para manter os 8 px existentes.

## Alternativas

**Recomendada:** duas regras específicas da galeria em desktop (≥761 px): controles de **44×44 px** e padding-inline do carrossel de **52 px**. Mantém a distância de 8 px e limita o ajuste à seleção de personagens. O glifo, cores, rótulos, posição vertical e foco permanecem.

**Alternativa:** conservar 34 px e a geometria atual. Evita diminuir a largura útil da grade, mas mantém o alvo pequeno. Não recomendar ampliar o botão sem ajustar a reserva lateral.

O tamanho de 44 px segue a orientação local de interação e os pilotos anteriores, sem alegação de auditoria formal de conformidade. O espaço útil total da grade cai 20 px no desktop; títulos longos podem quebrar mais linhas e precisam ser medidos. Não reduzir tipografia ou padding interno dos cards para compensar.

## Proposta para aprovação

| Item | Proposta |
| --- | --- |
| Problema | Alvo de paginação de 34×34 px |
| Causa | Dimensões pequenas combinadas com reserva lateral de 42 px |
| Arquivo de produto | `frontend/src/features/characters/characters.css` |
| Solução | Sob media query de largura mínima de 761 px, `.character-gallery-page .character-carousel-control` com width/height44 px e `.character-gallery-page .character-carousel` com padding-inline52 px |
| Preservação | TSX, callbacks, paginação, seleção, níveis, criação, estado vazio, mobile, permissões, API e Auth |
| Dependências | CSS e fixture/testes existentes; sem biblioteca nova |
| Riscos | Estreitamento dos cards, quebra de nomes, foco cortado, mudança involuntária no breakpoint |
| Complexidade | Pequena, ajuste localizado de CSS |

## Verificação proposta

1. Preservar baseline e reproduzir a dimensão anterior no browser; aplicar apenas as duas regras de desktop.
2. Rodar os testes focados da galeria e renderização existente. Não adicionar teste que apenas espelhe declarações CSS.
3. Comparar componentes reais antes/depois em 320/390/760/761/1024/1440 px, alturas600/900, com 0/1/5/6/7/11 personagens, nomes longos e níveis. Incluir estados inicial/intermediário/final da paginação.
4. No desktop, medir botões de44 px, distância mínima de8 px à grade e foco visível sem colisão. Exercitar clique, Tab, Enter e Espaço; conferir anterior/próximo e entrada no personagem. Não introduzir wrap ou atalhos novos.
5. No mobile e estado vazio, confirmar geometria equivalente ao baseline, controles ocultos/ausentes e personagens alcançáveis pelo scroll horizontal. Não exigir equivalência de largura dos cards de desktop: a reserva lateral muda de propósito.
6. Conferir ausência de novo overflow/sobreposição, executar build/typecheck conforme necessário, revisão independente e relatório com limites/reversão.

Aceite: controles maiores e separados dos cards, foco visível e mesma paginação; vazio e mobile preservados. Se surgir problema fora desse delta, registrar antes de ampliar escopo.

## Evidência e preservação desta avaliação

Foram inspecionados o componente, regras atuais de CSS e resultados do piloto anterior. A busca de uso local encontrou os controles em CharacterGallery. Não houve nova suíte, build ou browser nesta avaliação: os **30 testes e 50 cenários** do piloto do estado vazio são evidência anterior, não validação deste ajuste futuro.

Inventário de três arquivos em `docs/superpowers/character-controls-assessment-2026-12-04/baseline.json`, área ignorada. Código preservado e diff-checks sem erros. As 111 remoções staged anteriores permanecem. Inventário privado não lido. Sem Docker, dependência, banco, commit, push ou deploy. A Astra continua adiada.

Reversão desta avaliação: remover somente este relatório e inventário, se desejado. Reversão futura do piloto: remover somente suas duas regras de desktop, preservando as mudanças anteriores. O plano mestre exige aprovação antes de modificar código; a alternativa recomendada ainda não foi implementada.
