# Galeria — proposta para páginas parciais

Data: 2026-12-04. Continuação autorizada do diagnóstico da seção 5.2, após os pilotos de estado vazio e controles. Branch `codex/phase-1-security`, HEAD `3111811`. Sem implementação nesta rodada.

## Evidência e causa

`CharacterGallery` usa cinco personagens por página e acrescenta `5 - pageCharacters.length` elementos `.character-card-placeholder` vazios, `aria-hidden`, sem ação. Os preenchimentos completam visualmente a página e ficam ocultos no mobile. Não representam um contrato de vagas ou permissão de criação.

O estado sem personagens já tem ação explícita. Nas páginas parciais preenchidas ainda existem blocos sem identificação: com um personagem são quatro preenchimentos; com quatro, um; na última página de seis personagens, quatro; na de sete, três. Páginas completas com cinco ou dez personagens não precisam desses preenchimentos.

A fonte do problema é o preenchimento decorativo tratado visualmente como card. O callback `onCreate` existente já abre a criação com as validações atuais; não é necessário definir slots, quotas ou novo endpoint para aproximar essa ação dos personagens.

## Alternativas

**Recomendada: um card de criação na última página parcial.** Substituir o conjunto de placeholders por um único card com título **“Novo personagem”**, texto **“Comece outra aventura neste sistema.”** e botão **“Criar personagem”** ligado ao mesmo `onCreate`. Não usar “vaga disponível” nem indicar quantidade de slots.

**Alternativa menor:** remover somente os preenchimentos, mantendo criação apenas no rodapé. Elimina blocos ambíguos, mas não aproxima a criação dos personagens como pede a seção5.2.

Não acrescentar uma página exclusiva de criação quando a lista for múltipla de cinco. Isso mudaria a navegação e criaria uma etapa desnecessária para um botão que já existe no rodapé.

## Comportamento proposto

- Zero personagens: manter integralmente o estado vazio já aprovado.
- Lista com resto de1–4 personagens na última página: renderizar **um único card de criação após o último personagem real**, sem outros placeholders.
- Desktop: mostrar o card somente na última página parcial; ocultá-lo nas anteriores usando a regra existente de visibilidade por página. A quantidade de páginas continua calculada apenas pelos personagens reais.
- Mobile ≤760 px: manter todos os personagens no arraste e o card de criação ao final, se a lista tiver página parcial. Sua existência depende do total da lista, não da página de desktop selecionada antes de redimensionar.
- Cinco, dez ou outro múltiplo de cinco: não adicionar card ou página; criação continua pelo rodapé.
- Não alterar ordenação, campo personalizado, nível, runa, destaque de seleção, callbacks de entrada, configuração autorizada ou ações de contexto.

| Personagens | Páginas, sem alteração | Conteúdo da última página no desktop |
| --- | --- | --- |
| 1 | 1 | 1 personagem + 1 card de criação |
| 4 | 1 | 4 personagens + 1 card de criação |
| 5 | 1 | 5 personagens; criação no rodapé |
| 6 | 2 | 1 personagem + 1 card de criação |
| 7 | 2 | 2 personagens + 1 card de criação |
| 10 | 2 | 5 personagens; criação no rodapé |
| 11 | 3 | 1 personagem + 1 card de criação |

O card deve ter classe específica, distinta de placeholder e de personagem real. A semântica será ação de criação, sem rótulo de personagem selecionado, nível fictício ou runa derivada de ID. Manter o botão de rodapé, inclusive quando o card existir.

## Proposta para aprovação

| Item | Proposta |
| --- | --- |
| Problema | Cards vazios sem identificação em páginas preenchidas parcialmente |
| Evidência | `Array.from({length:pageSize-pageCharacters.length})` e CSS de placeholder sem interação |
| Causa | Composição visual da grade sem semântica de ação |
| Arquivos | `frontend/src/features/characters/character-gallery.tsx`, regras escopadas em `characters.css`, testes de galeria e relatório |
| Solução | Um card de criação na última página parcial, renderizado uma vez ao final da lista, sem preencher o restante com cards vazios |
| Dependências | Callbacks, CSS e formulário existentes; sem contrato de vagas ou retrato novo |
| Riscos | Criar página extra, duplicar card no mobile, contar criação como personagem, quebrar a transição desktop/mobile ou perder visibilidade após paginação |
| Mitigação | Calcular condição a partir do total de personagens e visibilidade a partir da última página; testar páginas e redimensionamento; não misturar card de ação com registros de personagem |
| Complexidade | Pequena a média, por envolver paginação e apresentação responsiva |

## Plano de verificação

1. Preservar baseline. Testes primeiro para listas0/1/4/5/6/7/10/11, posição única do card, ausência de placeholders, callback de criação uma vez e ausência de chamada a `onEnter` ao criar.
2. Confirmar quantidade de páginas inalterada, próxima/anterior sem wrap, card ausente nas páginas completas e anteriores à última parcial, entrada/seleção/nível preservados nos personagens reais.
3. Ajustar testes que contam `article.character-card` para contar registros/ações de personagem de fato, mantendo suas expectativas sobre personagens reais. Não tratar o novo card de criação como personagem para fazer testes passarem.
4. Fixture com componente real em320/390/760/761/1024/1440 px, alturas600/900, nomes longos e todas as quantidades acima. Verificar arraste/visibilidade até o card final no mobile e transição de página/viewport.
5. Medir alvo de criação ≥44 px, foco visível e ação por teclado, ausência de novo overflow ou colisão com os controles e rodapé. Preservar o estado vazio e controles aprovados.
6. Rodar regressões focadas e build/typecheck; revisão independente e relatório com limites/reversão. Não criar testes que apenas repitam CSS.

Aceite: páginas parciais têm uma ação compreensível em vez de blocos vazios; nenhuma promessa de vagas; número de personagens e páginas, regras de criação e navegação preservados. O card aparece uma vez no final mobile e continua consistente após voltar de outra página desktop.

## Verificação desta avaliação e preservação

Foram lidos componente e relatórios existentes; a matriz de páginas foi derivada do cálculo atual e salva em `docs/superpowers/character-partial-assessment-2026-12-04/page-cases.json`. Ela é análise da lógica de paginação, não teste de uma interface implementada.

Não houve nova suíte, build ou browser nesta avaliação. Os30 testes e72 cenários do piloto de controles são evidência anterior, não validação da proposta atual. Inventário de quatro fontes na mesma área ignorada; hashes preservados e diff-checks sem erros. As111 remoções staged permanecem; inventário privado não lido.

Sem alteração de produto, API, Auth, banco, dependências ou infraestrutura. Sem Docker, commit, push ou deploy. A Astra permanece adiada. Reversão desta avaliação: remover apenas este relatório e seus artefatos locais. A implementação depende de aprovação conforme o plano mestre.
