# Galeria — validação dos controles de paginação

Data: 2026-12-04. Ajuste aprovado em [character-controls-assessment.md](character-controls-assessment.md).

## Resultado e delta

Em `frontend/src/features/characters/characters.css`, adicionada somente media query `min-width:761px` com duas regras específicas da galeria:

```css
.character-gallery-page .character-carousel-control { width: 44px; height: 44px; }
.character-gallery-page .character-carousel { padding-inline: 52px; }
```

O alvo anterior foi medido em **34×34 px** no navegador antes da edição. O alvo atual mede **44×44 px**, mantendo **8 px** entre controle e grade. A reserva lateral reduz a largura útil da grade em 20 px; essa mudança é intencional. Não houve alteração de glifo, cores, foco, componente, callbacks ou lógica de paginação.

## Verificação

`npm test --workspace @rpg/frontend -- test/character-gallery-empty.test.ts test/character-entry-render.test.ts` — **2 arquivos, 30 testes aprovados**. `npm run build --workspace @rpg/frontend` — build de produção e TypeScript aprovados. `git diff --check` e `git diff --cached --check` sem erros.

Fixture local no Brave com CharacterGallery e PageNavigation reais, header substituído e callbacks instrumentados. **72 cenários aprovados**, cobrindo larguras 320/390/760/761/1024/1440 px, alturas600/900 px e listas de0/1/5/6/7/11 personagens. São **120 estados de página comparados** entre baseline e versão atual, incluindo páginas inicial/intermediária/final quando existentes.

Verificações automatizadas no navegador:

- Botões de44×44 px e distância mínima de8 px à grade no desktop.
- Mesmos personagens, nomes, níveis, seleção, controles e visibilidade por página.
- Grade de desktop 20 px mais estreita, sem alteração do cabeçalho ou novo overflow de página em relação ao baseline.
- Geometria integral equivalente ao baseline no mobile e no estado vazio; mínimo do body preservado em cada caso.
- Paginação avançando até a última página e retornando à primeira; callbacks de entrada e criação preservados.

No preview de761 px com11 personagens, Tab alcançou o próximo com foco visível, outline de2 px e offset de3 px. Enter mostrou personagens5–9 e Espaço mostrou personagem10. Anterior por Enter retornou a5–9; Espaço retornou à primeira página. A inspeção visual conferiu os controles e o contorno de foco sem colisão com os cards.

Nomes longos podem ocupar mais linhas no desktop, por causa da grade mais estreita. Não foram reduzidas fontes ou espaçamento dos cards para compensar. No mobile, os controles permanecem ocultos e a estrutura/CSS do arraste não mudaram. A fixture confirmou equivalência de geometria e visibilidade; não houve ensaio gestual separado de arraste nesta rodada.

## Revisão e limites

A revisão independente somente leitura confirmou o delta exato de quatro linhas e não encontrou achados acionáveis. Nenhuma mudança em TSX ou novo teste que apenas replique dimensões CSS foi necessário.

As verificações usam dados sintéticos e componente real, sem servidor autenticado. Não representam criação/entrada reais no backend nem uma auditoria geral de todos os layouts. O critério de overflow é ausência de regressão em relação ao baseline; questões anteriores fora deste ajuste não foram corrigidas silenciosamente. A captura após teclado compara páginas diferentes, pois a versão atual estava na página intermediária; os snapshots automatizados fizeram a comparação por mesma página.

## Preservação e reversão

Inventário confirma somente o CSS previsto alterado; componente e teste focado mantiveram hashes. As111 remoções staged anteriores permanecem. O inventário privado não foi lido e continua ignorado. Baseline, plano, ledger e resultados sintéticos em `docs/superpowers/character-controls-pilot-2026-12-04/`, área ignorada.

Servidor temporário encerrado e abas de teste fechadas. Sem alteração de API, Auth, banco, dependência ou infraestrutura. Sem Docker, commit, push ou deploy. A Astra segue adiada.

Reverter removendo apenas a media query e suas duas regras adicionadas por este piloto. Não restaurar o arquivo inteiro a partir de HEAD: há alterações anteriores não commitadas, incluindo o estado vazio e outras telas que compartilham characters.css.

O próximo recorte sugerido é avaliar a semântica dos preenchimentos de páginas parciais, sem tratá-los como vagas reais. Retratos e seleção ampliada continuam dependentes de definição explícita de dados/comportamento. Este piloto não conclui toda a seção5.2 nem autoriza avanço automático.
