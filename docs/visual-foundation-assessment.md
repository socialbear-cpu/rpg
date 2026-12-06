# Fundação visual do Bifrost — diagnóstico da seção 4.1

Data: 2026-12-04. Entrega: inventário local e proposta de consolidação. Nenhuma interface ou regra CSS foi modificada nesta avaliação.

## Direção recomendada

Consolidar a fundação por recortes, começando por cores semânticas e famílias tipográficas compartilhadas. Preservar as paletas já usadas pela plataforma e pelas áreas imersivas, as runas, as artes e o comportamento atual. Não escolher uma nova paleta, substituir fontes ou aplicar as dimensões sugeridas pelo plano como limites obrigatórios.

O primeiro recorte recomendado cria uma fonte de tokens consumidos por quatro folhas existentes, mantendo os aliases locais. Não envolve componentes novos, nova biblioteca ou migração de framework CSS. Os demais grupos de tokens ficam mapeados para recortes posteriores; não criar variáveis sem consumidores apenas para completar uma lista.

## Evidências do código atual

Um inventário PostCSS dos arquivos CSS em `frontend/app/`, `frontend/src/` e `frontend/styles.css` encontrou:

| Medida | Resultado |
| --- | ---: |
| Arquivos CSS analisados | 34 |
| Declarações CSS | 9.802 |
| Declarações de custom properties | 144 |
| Nomes distintos de custom properties | 93 |
| Declarações não customizadas contendo cor hexadecimal literal | 1.303 |
| Regras `@media` | 78 |

Essas contagens são sintáticas, não medem quantas regras vencem na cascata, quantos valores estão visualmente errados ou quanto CSS pode ser removido. Cores literais de arte, estados específicos e geometria dos dados não devem ser convertidas indiscriminadamente. Os 93 nomes incluem propriedades específicas como formas dos dados, além de tokens visuais.

O inventário detalhado local está em `docs/superpowers/visual-foundation-2026-12-04/inventory.json`, área já ignorada. Não foram incluídos dados de usuários, catálogos operacionais ou credenciais.

### Paletas existentes

| Papel | Plataforma/global atual | Workspace e shell imersivo atuais |
| --- | --- | --- |
| Fundo | `#101117` | `#0c0a14` |
| Superfície | `#171922` | `#14111f` |
| Texto | `#f0eff7` | `#f3efff` |
| Texto secundário | `#9294a5` | `#b8b1c9` |
| Acento | `#bba5fa` no global; dashboard também define `#a78bfa` | `#ceb4ff` |
| Borda | `#292c38` | `#78688f` |
| Divisor | Varia por contexto | `#352c43` em workspace/overlays |

Referências: `app/globals.css`, `dashboard/dashboard.css`, `shell/workspace.css`, `shell/app-header.css` e `shell/overlays.css`. Os seis valores de cor do cabeçalho coincidem com os respectivos valores do workspace; overlays compartilham superfície, texto, texto secundário, acento, borda e divisor. Essa equivalência concreta sustenta o piloto.

O dashboard mantém variáveis próprias, incluindo tons de destaque diferentes. Não tratar a identidade de todas as telas como uma única cor intercambiável. Os valores da tabela são observados no código, não uma nova declaração de paleta oficial aprovada.

### Carga e escopo

`app/layout.tsx` carrega `globals.css` e folhas do shell. `globals.css` importa a folha legada `styles.css` e trading antes das suas próprias regras. O arquivo legado ainda declara Arial e cores anteriores; regras posteriores substituem parte desses valores. Não remover o legado sem rastrear todos os seus consumidores e a cascata.

Os tokens atuais aparecem em escopos diferentes: `:root`, `.platform`, `main.bifrost-workspace`, `.app-header` e seletores de dialogs, entre outros. Centralizar valores não autoriza remover escopos ou modificar a precedência. O piloto deve carregar os novos tokens pela entrada global, com nomes próprios, sem depender da ordem de imports de componentes individuais.

## Cobertura das dez categorias da seção 4.1

| Categoria | Estado observado | Encaminhamento |
| --- | --- | --- |
| Cores | Grupos locais já existentes e valores repetidos entre shell, workspace e overlays | Primeiro piloto com aliases e valores idênticos; preservar diferenças entre contextos |
| Tipografia | DM Sans no corpo, Outfit nos títulos, Noto Sans Runic nas runas; Arial ainda existe no legado | Compartilhar famílias do corpo e títulos no piloto; preservar fontes das runas e métricas existentes |
| Espaçamentos | Valores distribuídos em regras e shorthands | Mapear papéis e repetição antes de introduzir escala; não arredondar medidas existentes |
| Bordas | `--control-radius: 5px`, raios e cores locais diferentes | Preservar raio atual dos controles; avaliar token compartilhado já consumido no piloto, sem uniformizar cards e dialogs |
| Sombras | Superfícies e overlays têm sombras com intensidades próprias | Manter nesta rodada; definir papéis somente após comparação de superfícies equivalentes |
| Estados de interação | Nove tokens `--bifrost-tab-*` já cobrem abas, seleção, hover e foco | Preservar tokens e seletores existentes; não confundir cor de seleção com acento de toda a aplicação |
| Dimensões | Cabeçalho tem `min-height: 84px`; workspace usa conteúdo até `1184px`; controles de 44/48px coexistem | Preservar. As referências 72/1200px do plano não justificam alterar medidas por si só |
| Breakpoints | Há condições em 600/620/650/760px, entre outras, e variações de formatação | Manter condições numéricas; agrupamento futuro depende de comportamento equivalente, não apenas proximidade de números |
| Camadas | `z-index` de componentes e ornamentos varia de -1 a 10000; dialogs e popovers têm mecanismos próprios | Não renumerar globalmente; mapear contextos de empilhamento e interação antes de consolidar |
| Animações | 13 queries de movimento reduzido; loading usa 160ms para entrada/saída e 120ms em transição de runas | Preservar tempos e exceções; não impor uma duração única nem alterar movimento neste piloto |

As informações de tamanho e animação descrevem declarações concretas, não medições no navegador. A existência de media queries não comprova acessibilidade completa.

## Primeiro recorte proposto

Criar `frontend/app/design-tokens.css`, importado em `globals.css` após os imports já existentes e antes das declarações locais. Definir somente valores efetivamente consumidos pelo recorte, com prefixo `--bifrost-` e nomes por papel/contexto.

- Paleta da plataforma: fundo, superfície, texto, texto secundário, borda, acento e cor informativa azul atuais.
- Paleta imersiva: fundo, superfície, texto, texto secundário, acento, borda e divisor atuais.
- Famílias do corpo e dos títulos; raio existente de controles se houver uso no recorte.

Em `globals.css`, `workspace.css`, `app-header.css` e `overlays.css`, substituir apenas valores correspondentes por referências aos novos tokens. Manter aliases como `--workspace-*`, `--header-*`, `--overlay-*`, `--muted`, `--line` e `--accent` nos escopos atuais, preservando valores finais. A seleção exata de declarações deve constar do baseline antes da edição; não substituir hexadecimais em massa.

Preservar regras de abas, shorthands, fontes rúnicas, gradientes, imagens, geometria de componentes, condições de mídia, animações e estados. Não incluir dashboard, voz, criação de sistemas ou editor de ficha no primeiro recorte. Eles podem adotar a fundação em etapas próprias após a verificação do piloto.

### Proposta para aprovação

| Item exigido pelo plano | Proposta concreta |
| --- | --- |
| Problema | Mesmos valores de identidade são mantidos separadamente em folhas do shell, workspace e overlays |
| Evidência | Seis cores do cabeçalho coincidem com o workspace; seis cores de overlays também têm equivalentes no workspace; famílias tipográficas se repetem |
| Arquivos | Novo `frontend/app/design-tokens.css`; `frontend/app/globals.css`; `frontend/src/features/shell/{workspace,app-header,overlays}.css`; documentação e artefatos locais de validação |
| Causa | Consolidações visuais anteriores introduziram tokens locais por contexto, sem fonte compartilhada para valores equivalentes |
| Solução | Tokens semânticos com aliases compatíveis; mesmos valores, escopos e seletores |
| Alternativas | Manter cópias locais; centralizar apenas cores primeiro. Uma conversão global de todas as folhas foi descartada para este piloto por ampliar o risco sem necessidade |
| Riscos | Mudança de ordem da cascata, resolução de variáveis, herança ou carregamento; falso positivo de teste de markup que não verifica CSS |
| Dependências | CSS e ferramentas locais existentes; sem nova biblioteca, serviço pago, Docker, backend ou banco |
| Verificação | Baseline antes da edição; comparação AST de regras e valores resolvidos; testes focados de header/UI/loading; build Next para imports CSS; comparação de estilos computados em fixture local representativa, sem Auth ou dados reais |
| Aceite | Nenhuma mudança visual ou de geometria nos casos comparados; aliases antigos preservados; tokens novos consumidos; nenhum ajuste de breakpoint, interação ou identidade |

A comparação deve incluir ao menos contextos de plataforma, workspace, cabeçalho e overlay, em larguras mobile e desktop, e verificar a preservação de foco e movimento reduzido. Não apresentar testes de renderização estática como prova de equivalência visual. Não abrir o serviço hospedado para realizar esse recorte.

## Verificação desta avaliação e limites

O PostCSS já instalado analisou os 34 arquivos sem erro. Foram inspecionados imports, escopos, declarações, testes existentes e a orientação local UI/UX sobre tokens semânticos, contexto e movimento reduzido. A consulta foi feita diretamente aos arquivos locais de referência; não houve geração automática de paleta ou resultado de busca ranqueada da skill.

`git diff --check` e `git diff --cached --check` aprovados. Nenhuma suíte de aplicação ou build foi executado nesta avaliação documental. O relatório de qualidade de UI de 28/11 é evidência histórica; seus testes e classificações não são uma validação atual desta proposta.

Não houve inspeção visual atual no navegador, medição de contraste, alteração de CSS/TSX, dependências, regras de Auth, banco ou infraestrutura. Não se afirma conformidade visual ou de acessibilidade de todas as telas. As 111 remoções staged da seção 3.5 e os demais diffs anteriores foram preservados.

Reversão desta avaliação: remover apenas este relatório e, se desejado, o inventário local correspondente. O piloto continua proposto: o plano mestre exige aprovação antes de implementar alterações.
