# Seleção de personagens — diagnóstico da seção 5.2

Data: 2026-12-04. Diagnóstico autorizado após a revisão da seção 5.1. Branch `codex/phase-1-security`, HEAD `3111811`. Nenhum código de produto alterado nesta rodada.

## Fluxo e contratos rastreados

A rota `frontend/app/systems/[systemId]/characters/page.tsx` verifica a sessão existente e passa sistema/convite ao `CharacterEntry`. Esse componente carrega sistemas visíveis, memberships, definição da ficha e personagens ativos do sistema. A configuração do saguão depende de owner/admin; o fluxo de senha e o aceite de convite permanecem separados da apresentação da galeria.

`CharacterGallery` recebe personagens, campos personalizados, seleção e níveis, além dos callbacks de criar/entrar. O botão de criação abre o `CharacterForm` com a definição atual; a criação usa o endpoint existente. Entrada navega para a home do personagem e preserva o caminho especial de convite/chat.

A listagem do backend filtra `user_id`, sistema e status ativo. A criação valida acesso ao sistema e atributos da ficha antes de inserir. O contrato de lista retorna apenas `characters`: **não expõe capacidade, quantidade de vagas ou permissão por slot**. Nenhum limite numérico de personagens foi encontrado nesses handlers/contratos. Isso não é certificação de ausência de regras no banco implantado; não houve consulta remota ou auditoria completa de políticas.

Os cinco espaços da interface vêm de `pageSize = 5`, no componente de apresentação. Há paginação para mais de cinco personagens; no mobile, todos os personagens são renderizados em uma lista horizontal. Portanto, **cinco é tamanho da página, não um limite de criação que possa ser anunciado ao usuário**.

## Requisitos do plano e achados

| Requisito 5.2 | Estado atual e encaminhamento |
| --- | --- |
| Slots vazios identificáveis | Preenchimentos são `div` vazias, `aria-hidden`, sem texto ou ação. Com zero personagens, o desktop renderiza cinco preenchimentos; o mobile os oculta. Primeiro piloto recomendado: estado vazio explícito, sem anunciar vagas fictícias |
| Criação por slot disponível | Existe criação no rodapé, mas não nos preenchimentos. Sem contrato de disponibilidade, não representar esses blocos como cinco vagas reais |
| Retratos existentes | `SystemCharacter` e a seleção de colunas não têm retrato explícito. A galeria usa uma runa determinística por ID. `attributes` aceita dados personalizados; imagens de opções/composições não podem ser tratadas automaticamente como retrato |
| Personagem selecionado | Classe `character-card-selected` já existe. `CharacterEntry` define seleção após criar; entrar navega diretamente. Não existe seleção persistente geral. Avaliar sem inventar persistência ou uma segunda etapa de confirmação |
| Nome e nível | Nome já é título do card; nível vem de `getCharacterExperience(...).level`, não da quantidade bruta de XP. Falha de uma consulta não inventa nível; resultado ausente não mostra rótulo |
| Ações próximas | Botão de entrada já fica no próprio card, com rótulo acessível; criação fica no rodapé. O estado vazio pode aproximar criação da área principal |
| Limites e regras | Manter validação/autorização e formulário existentes. Não impor máximo de cinco nem permitir caminhos alternativos ao endpoint atual |

## Achados priorizados

1. **Estado vazio sem orientação no corpo da galeria — pequena complexidade.** Zero personagens resulta em blocos decorativos vazios no desktop e área sem cards no mobile. O botão de rodapé existe, mas os blocos não explicam como começar. Evidência direta no ramo de renderização e CSS; ainda sem medição visual nesta rodada.
2. **Semântica dos preenchimentos em páginas parciais — média complexidade.** O número de blocos depende do tamanho de página, não de uma capacidade. Resolver após um desenho de paginação/criação que funcione igualmente com 1, 5, 6 e 7 personagens, sem atribuir disponibilidade fictícia.
3. **Controles anterior/próximo de 34×34 px — pequena complexidade, recorte posterior.** O CSS declara essas dimensões; sugerir melhoria própria com foco/teclado e medição, preservando o comportamento mobile. O botão de entrar tem override de 44 px na galeria.
4. **Retratos e seleção ampliada — dependência de definição de dados/comportamento.** Não implementar enquanto não houver fonte explícita de retrato e objetivo claro para a seleção. Preservar runa, nível e destaque existentes.

Nenhum desses achados justifica redesenhar a ficha personalizada, mudar regras de slots ou alterar Auth/banco durante o primeiro piloto. A Astra segue adiada.

## Alternativas e primeiro piloto recomendado

**Recomendado: estado vazio explícito apenas quando `characters.length === 0`.** Substituir nesse estado os cinco preenchimentos decorativos por um único card de criação com título **“Crie seu primeiro personagem”**, texto **“Seu próximo aventureiro começa aqui.”** e botão **“Criar personagem”** que chama o mesmo `onCreate`. A área principal passa a comunicar a ação em desktop e mobile. O card não deve dizer “vaga disponível”, “slot 1 de 5” ou prometer capacidade.

Manter o botão de criação do rodapé, a navegação de retorno, ações de contexto e configuração autorizada. Não mudar o estado com personagens, sua paginação, arraste, ordenação, seleção, níveis ou callbacks de entrada. No vazio, não expor controles de paginação ou um grupo de seleção focável sem personagens. O card de criação deve ter semântica própria de estado vazio, sem reutilizar a regra que esconde placeholders no mobile.

**Alternativa:** redesenhar agora páginas parciais e a criação dentro da paginação. Isso exige decisões adicionais sobre onde posicionar a criação quando já existem cinco ou mais personagens e como representá-la no arraste mobile; é um recorte maior e não é necessário para resolver o vazio inicial.

## Proposta concreta para aprovação

| Item | Primeiro piloto |
| --- | --- |
| Problema | Ausência de orientação no espaço principal quando ainda não há personagens |
| Evidência | Renderização de cinco placeholders vazios com `aria-hidden` e ocultação desses elementos em ≤760 px |
| Arquivos | `frontend/src/features/characters/character-gallery.tsx`, regras escopadas em `characters.css`, testes focados e relatório |
| Causa | Mesmo preenchimento de página parcial usado como estado inicial vazio |
| Solução | Card explícito de criação somente com zero personagens, chamando o fluxo existente |
| Dependências | React/CSS e callback atuais; nenhuma API, coluna, imagem, limite ou biblioteca nova |
| Riscos | Regra compartilhada afetar saguão/formulário; esconder criação no mobile; duplicar navegação ou mudar o fluxo de convite |
| Mitigação | CSS limitado à galeria/estado vazio; componente não altera CharacterEntry nem callbacks; regressão de estado preenchido e ações de contexto |
| Complexidade | Pequena |

### Plano de verificação e aceite

1. Preservar baseline. Adicionar teste do vazio com título/ação visíveis e sem placeholders; verificar que o botão chama `onCreate` uma vez e não chama `onEnter`.
2. Preservar testes de 1, 5, 6 e 7 personagens, nomes/níveis, classe selecionada, próxima/anterior, ações de owner e ausência dessas ações para quem não recebeu callback. O piloto não redefine regras de acesso.
3. Rodar testes focados e build/typecheck conforme necessário. Usar fixture local com componente real e dados sintéticos em 320/390/760/761/1440 px, incluindo janelas baixas, nomes longos e estado vazio.
4. Medir ausência de overflow/sobreposição, card de criação visível no mobile, botão com alvo mínimo de 44 px, foco visível e acionamento por teclado. Confirmar que estados com personagens mantêm paginação e entrada existentes.
5. Registrar resultados reais, limites e reversão; revisão independente antes de concluir. Não usar dados reais nem implantar como parte deste piloto.

Aceite: quem não possui personagens encontra uma ação clara na área principal, sem indicação falsa de capacidade. O mesmo callback abre a criação já existente; estados preenchidos e regras continuam intactos. O piloto não conclui toda a seção 5.2.

## Verificação desta avaliação e preservação

Executado: `npm test --workspace @rpg/frontend -- test/character-entry-render.test.ts` — **1 arquivo, 23 testes aprovados**, saída 0. A suíte inclui galeria, formulários e renderização relacionada; não equivale a 23 testes exclusivos do estado vazio nem a validação do piloto proposto.

Não houve build, browser, consulta SQL remota ou alteração de código nesta avaliação. Fontes locais e contratos sustentam os achados; dimensões e apresentação da proposta ainda precisam ser verificadas em navegador.

Inventário de nove arquivos em `docs/superpowers/character-selection-assessment-2026-12-04/baseline.json`, área ignorada. Os hashes foram preservados. `git diff --check` e `git diff --cached --check` sem erros. As 111 remoções staged anteriores permanecem; inventário privado não lido. Sem Docker, nova dependência, commit, push ou deploy.

Reversão desta avaliação: remover apenas este documento e seu inventário local, se desejado. A implementação depende da aprovação do piloto acima, conforme a exigência do plano mestre de aguardar aprovação antes de modificar código.
