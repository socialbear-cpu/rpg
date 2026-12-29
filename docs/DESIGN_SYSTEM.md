# Design system do Bifrost RPG

A identidade usa superfícies escuras, acentos lilás e uma linguagem visual de fantasia rúnica. A plataforma usa neutros azulados. As áreas imersivas de RPG usam neutros violetas. Preserve o contexto da rota e use seus aliases semânticos.

| Referência | Como aplicar |
| --- | --- |
| [`design-tokens.css`](../frontend/app/design-tokens.css) | Paletas `--bifrost-platform-*` e `--bifrost-rpg-*`. DM Sans no corpo, Outfit nos títulos. Reuse tokens de raio, altura, padding, foco, sombra, movimento e camadas. |
| [`globals.css`](../frontend/app/globals.css) | Base tipográfica, Noto Sans Runic para glifos, tokens `--bifrost-tab-*` e estados compartilhados de abas. |
| [`layout.tsx`](../frontend/app/layout.tsx) e [`features/shell/`](../frontend/src/features/shell/) | Estrutura global, estilos de workspace e overlays. Estilos específicos ficam com o domínio em [`features/`](../frontend/src/features/). Preserve os breakpoints locais e confira as transições de largura afetadas. |

## Peças reutilizáveis

| Necessidade | Use |
| --- | --- |
| Marca, navegação e hierarquia | `BifrostBrand`, `AppHeader`, `AppFooter`, `PageNavigation`, `WorkspaceHeading` e `UiIcon` em [`shell/`](../frontend/src/features/shell/). |
| Formulários extensos no Códice | [EditorList e ManagementEditorPanel](../frontend/src/features/system-management/management-editor-panel.tsx) mantêm filtros e paginação ao editar eventos, publicações, chats, mapa de chats, itens e promoções. O foco vai ao título na abertura, ao aviso em caso de erro e ao acionador ao fechar. Encaminhe Fechar e Escape à proteção de rascunhos. |
| Modal, popover e abas | [`Modal`](../frontend/src/features/shell/modal.tsx) gerencia foco, retorno ao acionador e estado ocupado. Reuse [`usePopoverDismiss`](../frontend/src/features/shell/use-popover-dismiss.ts) e [`tab-navigation.ts`](../frontend/src/features/shell/tab-navigation.ts) quando a interação for equivalente. |
| Carregamento e feedback | `BifrostLoading` e `ContentSkeleton` em [`loading/`](../frontend/src/features/loading/). [`StatusNotice`](../frontend/src/features/shell/status-notice.tsx) para avisos inline. No Códice, use `ManagementState` com `focusError` para avisos de edição. Ofereça nova consulta em falhas de leitura e mantenha os valores preenchidos quando o salvamento falhar. Estados vazios, erros e confirmações de negócio pertencem ao domínio. |

Use controles nativos com rótulos associados, semântica coerente de botão, link ou aba e foco visível. Preserve teclado, Escape e retorno de foco onde aplicáveis. Em telas alteradas, confira carregamento, vazio, erro, sucesso e estado ocupado. Valide sobreposição, texto longo e ausência de rolagem horizontal indesejada em larguras relevantes.

Consulte [fundação visual](visual-foundation-status.md) para decisões de tokens e [componentes compartilhados](shared-components-assessment.md) para fronteiras de comportamento.
