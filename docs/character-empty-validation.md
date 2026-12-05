# Seleção de personagens — estado vazio

Data: 2026-12-04. Primeiro piloto aprovado em [character-selection-assessment.md](character-selection-assessment.md).

## Resultado e arquivos

Quando não há personagens, a galeria agora apresenta o card **“Crie seu primeiro personagem”**, texto **“Seu próximo aventureiro começa aqui.”** e botão **“Criar personagem”**. O botão chama o mesmo `onCreate` existente; não cria personagem diretamente nem inventa disponibilidade de slots. O botão de rodapé e as ações de contexto continuam presentes.

Arquivos de produto: `frontend/src/features/characters/character-gallery.tsx` e `characters.css`. Novo teste: `frontend/test/character-gallery-empty.test.ts`.

O ramo vazio substitui os cinco placeholders e o grupo de seleção sem personagens. O ramo preenchido mantém cards, nomes, nível, seleção, paginação, entrada e callbacks anteriores. CharacterEntry, formulário, API, Auth, regras de criação, convites e configuração do saguão não foram alterados.

## Testes e verificação

O teste do estado vazio foi escrito primeiro: **1 falha e 6 passes** antes da implementação, pois o título/card ainda não existiam. Após a implementação, os sete testes novos passaram. Eles cobrem criação no card, rodapé/contexto/owner, estados com 1/5/6/7 personagens e paginação nos dois sentidos.

Comando final: `npm test --workspace @rpg/frontend -- test/character-gallery-empty.test.ts test/character-entry-render.test.ts` — **2 arquivos, 30 testes aprovados**. Build de produção e TypeScript: `npm run build --workspace @rpg/frontend`, aprovado após a correção final de CSS. `git diff --check` e `git diff --cached --check` sem erros.

Fixture no Brave com CharacterGallery e PageNavigation reais, callback instrumentado e header substituído, usando dados sintéticos. Foram **50 cenários comparativos antes/depois**: larguras 320/390/760/761/1440 px, alturas 600/900 px e listas de 0/1/5/6/7 personagens. O callback de owner aparece nos casos de 900 px e fica ausente nos de 600 px. Inclui nome longo e ações de contexto. Todos passaram.

Nos estados preenchidos, snapshots de cards, seleção, nível, placeholders, footer, grupo e dimensões permaneceram iguais ao baseline em cada cenário; entrada e próxima/anterior também foram exercitadas. O piloto não corrige ou certifica questões preexistentes fora do estado vazio.

No vazio, foram verificados título, remoção dos placeholders/grupo/controles de seleção, ausência de overflow horizontal, botão ≥44 px, ação dentro do card, separação do rodapé e callbacks independentes de criação no card/rodapé. O cabeçalho preserva seu conteúdo; sua largura pode mudar pela scrollbar nativa, portanto não se exige equivalência geométrica nesse estado.

No preview de 390×600 px, Tab/Shift+Tab alcançaram a nova ação com `:focus-visible`, outline de 2 px e offset de 3 px. Enter e Espaço produziram duas chamadas de criação, uma por acionamento. A interação foi inspecionada antes da correção de largura; o botão e suas regras de foco não mudaram depois dela.

## Falha encontrada e correção de largura

A primeira execução do browser passou em 48/50 cenários. Em 320×600 px, o novo conteúdo exige rolagem vertical e a scrollbar reduz a largura útil; `frontend/styles.css` mantém `body{min-width:320px}`, produzindo overflow. Em 390×600 px, o cabeçalho ficou legitimamente mais estreito pela scrollbar, contrariando uma comparação geométrica excessiva do verificador.

Correção localizada: `body:has(.character-gallery-empty) { min-width: 0; }` em characters.css. Só se aplica enquanto o estado vazio existe; não altera o mínimo global das galerias preenchidas, do saguão ou de outras páginas. O estilo computado do body na fixture anterior permaneceu 320 px e no estado vazio atual passou a 0 px. Não esconder scrollbar nem cortar conteúdo.

O verificador passou a comparar conteúdo do cabeçalho no vazio, mantendo comparação geométrica estrita nos estados preenchidos. O resultado inicial está em `browser-initial.json`, e o resultado final 50/50 em `browser-result.json`. A correção foi validada pelo mesmo caso de overflow que falhou inicialmente, seguido das regressões focadas e build.

## Revisão, limites e preservação

A revisão independente somente leitura não encontrou achados acionáveis no ramo condicional, CSS e testes. Ela ocorreu antes da correção final de largura; essa regra adicional foi verificada por reprodução no navegador e regressões, sem solicitar nova revisão.

Os cenários usam componente real, mas não o fluxo autenticado completo de criação no servidor. O callback existente foi exercitado; criação real, regras do banco e convites não foram simulados como sucesso end-to-end. A rolagem vertical em janelas baixas é permitida: o aceite exige conteúdo alcançável sem sobreposição ou overflow horizontal.

Dos nove arquivos inventariados, somente os dois arquivos de produto previstos mudaram; os outros sete mantêm hashes, incluindo CharacterEntry, contrato, rota e fontes do backend. As 111 remoções staged anteriores foram preservadas. O inventário privado continua ignorado e não foi lido. Baseline, plano, ledger e dados sintéticos estão em `docs/superpowers/character-empty-pilot-2026-12-04/`, área ignorada.

Servidor temporário encerrado e aba de teste fechada. Sem dependência nova, Docker, banco, API, Auth, commit, push ou deploy. A Astra continua adiada.

## Reversão e continuidade

Reverter apenas o ramo vazio de CharacterGallery e as sete regras novas de CSS (incluindo a correção escopada do body), usando `before/` como referência, e remover o teste dedicado/relatório se desejado. Não restaurar HEAD ou a árvore inteira: há trabalhos anteriores não commitados.

Este piloto conclui somente o estado sem personagens. Páginas parciais, possíveis retratos com contrato explícito, seleção ampliada e controles da galeria continuam sujeitos a avaliação/aprovação. Próximo recorte recomendado: avaliar os controles anterior/próximo de 34 px sem alterar paginação ou arraste mobile.
