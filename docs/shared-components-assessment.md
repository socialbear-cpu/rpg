# Componentes compartilhados — avaliação da seção 4.2

Data: 2026-12-04. Entrega: inventário local, diferenças de responsabilidade e proposta do primeiro recorte. Nenhum componente foi alterado nesta avaliação.

## Direção

Reaproveitar `features/shell/` e a infraestrutura de loading existente. Não criar uma segunda biblioteca de UI, converter todos os controles para wrappers ou unificar componentes apenas pela classe CSS.

O primeiro recorte recomendado é uma apresentação de aviso de status já idêntica em cinco consumidores. A extração não inclui efeitos, requisições, decisões de erro ou estado de negócio.

## Infraestrutura já compartilhada

Uma varredura AST dos TSX em `frontend/src/features/` identificou estes consumidores explícitos. Contagens são de arquivos distintos nessa área, não de instâncias montadas ou rotas totais.

| Componente | Arquivos consumidores | Responsabilidade atual |
| --- | ---: | --- |
| `BifrostLoading` | 45 | Variantes de carregamento e integração com provider/controlador |
| `PageNavigation` | 11 | Navegação contextual e acesso ao menu de personagem |
| `UiIcon` | 14 | Ícones de interface |
| `Modal` | 4 | Dialog modal, foco, retorno ao acionador e bloqueio enquanto ocupado |
| `WorkspaceHeading` | 4 | Cabeçalho de área com ações opcionais |
| `SettingsNav` | 2 | Índice de seções de configuração |
| `ContentSkeleton` | 1 direto | Skeletons usados pela infraestrutura de loading; não equivale a uma única utilização indireta |

Existem ainda `AppHeader`, `AppFooter`, `BifrostBrand`, `CharacterMenu`, helpers de navegação por abas e `usePopoverDismiss`. Não substituir essa infraestrutura por abstrações novas sem necessidade demonstrada.

## Cobertura dos grupos pedidos na seção 4.2

| Grupo | Avaliação e encaminhamento |
| --- | --- |
| Botões | Elementos nativos e classes existentes já compartilham medidas na fundação. Ações, links, submits e estados ocupados têm contratos diferentes; nenhum wrapper universal proposto |
| Inputs, selects e checkboxes | Manter semântica nativa, associação de labels, validação e exceções por tipo. Tokens de campos já existem; não confundir uniformização visual com contrato único de formulário |
| Cards | Cards de loja, XP, participação, calendário e trocas incluem regras e ações distintas. `.card` em comum não justifica extrair esses domínios para um componente genérico |
| Modais | Preservar `Modal` e os helpers `trapDialogFocus`/`closeOnBackdrop`, já reutilizados por dialogs nativos de recompensa e loja |
| Abas | Estilos e estados compartilhados e helper de teclado já existem; navegação, seleção de composição e filtros continuam com contratos próprios |
| Tooltips | A inspeção do shell encontrou atributos `title`; não foi demonstrada uma família duplicada de tooltip customizado. Não criar uma nova por antecipação |
| Menus | `CharacterMenu`, menus nativos de details e `usePopoverDismiss` existem. Os mecanismos de abertura, refs e foco diferem; eventual unificação exige testes montados antes |
| Notificações e indicadores de status | `NotificationCenter` representa dados e publicação; avisos inline representam resultados de uma ação local. Preservar essa diferença; extrair primeiro apenas os cinco avisos idênticos |
| Cabeçalhos e containers | `WorkspaceHeading`, `SettingsNav`, shell e `PageNavigation` já estabelecem fronteiras. Não envolver todos os layouts em um container novo |
| Estados vazios | Textos, ações disponíveis e contexto pertencem aos domínios. Não foi comprovado benefício de um novo componente universal nesta rodada |
| Skeletons | `ContentSkeleton` e `BifrostLoading` já fornecem layouts de conteúdo, sistemas, perfil e formulário. Reutilizar antes de acrescentar outro |
| Mensagens de erro | Semânticas de anúncio diferem entre domínios. Não converter todo erro para `alert` ou `status` como parte de uma extração de apresentação |
| Confirmações destrutivas | Modal de arquivamento, confirmação textual/e-mail e operações de conta têm requisitos distintos. Manter regras e validação locais; não criar confirmação genérica nesta rodada |

## Diferenças confirmadas a preservar

`Modal` usa `showModal()` e gerencia foco e busy. `MessagesPopup` usa `show()` para manter o contexto da página disponível. Converter este último em `Modal` mudaria comportamento.

`PageNavigation` fecha um `<details>` e devolve foco ao `summary`. `usePopoverDismiss` controla estado booleano, usa ref de div, devolve foco a um botão e evita Escape quando há dialog modal. Não trocar um pelo outro apenas para remover linhas repetidas.

Na gestão, exclusão de sistema requer confirmação do nome e envio de link por e-mail. Isso não é equivalente ao simples aceite do modal de arquivamento. A extração proposta não toca nesses fluxos.

## Duplicação comprovada: aviso inline de status

Sete arquivos possuem um parágrafo cuja classe depende de `messageIsError`. A inspeção AST e o texto do JSX mostraram que **somente cinco** são idênticos:

```tsx
{message && <p className={`notice${messageIsError ? ' error' : ''}`} role="status" aria-live="polite">{message}</p>}
```

| Consumidor incluído | Responsabilidade que permanece local |
| --- | --- |
| `daily-login/daily-login-card.tsx` | Seleção e resgate de recompensa |
| `daily-login/daily-login-admin-card.tsx` | Configuração do calendário |
| `experience/experience-admin-card.tsx` | Regras de XP |
| `system-membership/system-membership-card.tsx` | Participação e permissões |
| `trading/trading-card.tsx` | Coordenação da interface de trocas |

Dois casos ficam fora: conta usa `role={messageIsError ? 'alert' : 'status'}` e perfil não declara o mesmo `aria-live`. Essas diferenças foram confirmadas, não classificadas como defeitos. Uma mudança de anúncio requer especificação e testes próprios.

## Contrato proposto

Criar somente `frontend/src/features/shell/status-notice.tsx`, com `StatusNotice({ message, isError })`, recebendo `message: string | null` e `isError: boolean`.

- Retornar ausência de markup para `null` e string vazia, preservando o guard atual; não aplicar trim ao texto.
- Renderizar um único `p`, com classe `notice` ou `notice error`, `role="status"` e `aria-live="polite"`.
- Manter o conteúdo textual e seu escaping padrão do React. Não adicionar ícone, botão, wrapper, dismiss, efeito ou mudança de foco.
- Substituir apenas os cinco avisos listados; os estados `message`/`messageIsError`, textos e decisões de cada domínio ficam onde estão.

Não criar variantes de alerta, toast ou notificação sem consumidor aprovado, nem alterar o CSS. O nome explicita que este componente preserva o contrato de status existente, inclusive quando a classe visual indica erro.

## Proposta para aprovação

| Item exigido pelo plano | Proposta concreta |
| --- | --- |
| Problema | Mesmo markup de feedback de status mantido separadamente em cinco consumidores |
| Evidência | JSX e guard `message &&` idênticos confirmados por AST e verificação de texto; conta e perfil excluídos por diferenças reais |
| Arquivos | Novo `shell/status-notice.tsx`, os cinco consumidores listados, teste focado do contrato e relatório |
| Causa | Feedback local repetido antes da consolidação das primitivas de apresentação |
| Solução | Componente pequeno no shell existente, sem lógica de domínio ou novos estilos |
| Alternativas | Manter as cinco cópias. Uma API genérica de avisos/alerts foi descartada por exigir variantes e semânticas fora do recorte |
| Riscos | Mudar anúncios de erro, renderizar aviso vazio, alterar texto/escaping ou remover guard diferente de algum consumidor |
| Dependências | React, TypeScript e testes existentes; sem biblioteca, infraestrutura ou CSS novo |
| Verificação | Testes do contrato para sucesso/erro/null/vazio/escaping; comparação de markup anterior e novo; AST dos consumidores preservando handlers; testes focados dos quatro domínios e typecheck frontend |
| Aceite | Cinco avisos usam a primitiva; markup, atributos e textos equivalentes; conta/perfil e regras de negócio intactos |

## Verificação desta avaliação e limites

O inventário e a seleção de cinco candidatos foram gravados em `docs/superpowers/shared-components-assessment-2026-12-04/`, área ignorada. Foram salvos hashes dos cinco consumidores para detectar mudanças antes de uma eventual implementação.

Comando executado:

```text
npm test --workspace @rpg/frontend -- test/daily-login-render.test.ts test/experience-render.test.ts test/system-membership-render.test.ts test/trading-render.test.ts
```

Resultado: **4 arquivos e 34 testes aprovados**, saída 0. Eles verificam os cenários existentes desses domínios; ainda não provam o contrato de um componente novo. Não houve build ou navegador nesta avaliação, nem teste de todos os componentes da seção 4.2.

`git diff --check` e `git diff --cached --check` aprovados. Nenhum código de produto, CSS, API, Auth, banco, dependência ou infraestrutura foi alterado. Sem deploy, commit ou push. Os trabalhos anteriores e as 111 remoções staged permanecem; o inventário privado não foi lido.

Reversão desta avaliação: remover apenas este relatório e os artefatos locais correspondentes, se desejado. O diagnóstico cobre os grupos da seção 4.2, mas o piloto ainda depende de aprovação e não representa conclusão de toda a seção.
