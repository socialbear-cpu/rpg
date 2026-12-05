# Fundação visual — avaliação de medidas dos controles

Data: 2026-12-04. Continuação da seção 4.1 após o primeiro piloto de cores e fontes. Escopo desta entrega: diagnóstico e proposta; nenhuma alteração de CSS.

## Recorte recomendado

Centralizar as medidas de seis regras de controles já equivalentes entre workspace e overlays. A proposta envolve **12 declarações existentes**, quatro tokens novos e o reaproveitamento do token de raio já criado. Preservar todos os valores, seletores, exclusões, especificidades e overrides atuais.

| Token proposto | Valor atual a preservar | Consumidores do recorte |
| --- | --- | --- |
| `--bifrost-control-min-height` | `44px` | Controles gerais de workspace e botões de overlays |
| `--bifrost-field-min-height` | `48px` | Campos de workspace e overlays |
| `--bifrost-field-padding` | `11px 14px` | Padding dos mesmos dois grupos de campos |
| `--bifrost-action-min-height` | `48px` | Grupos existentes de ações principais de workspace e overlays |
| `--bifrost-control-radius` — já existe | `5px` | Campos e grupos de ações principais nos dois contextos |

Campos e ações recebem tokens distintos apesar da mesma altura atual: são papéis diferentes e não precisam evoluir juntos. O padding permanece uma medida composta, consumida integralmente pelos campos; não criar duas variáveis sem consumidores independentes.

## Evidência e limites exatos

O PostCSS identificou os seguintes grupos, com correspondência por seletor e propriedade, sem substituição global de números:

| Folha | Regra | Declarações candidatas |
| --- | --- | --- |
| `shell/workspace.css` | `main.bifrost-workspace :is(input:not([type='checkbox'], [type='radio'], [type='color']), select, textarea)` | `min-height: 48px`, `padding: 11px 14px`, `border-radius: 5px` |
| `shell/workspace.css` | `main.bifrost-workspace :is(button, summary)` | `min-height: 44px` |
| `shell/workspace.css` | Grupo existente de `.button`, `.character-primary-button`, `.character-secondary-button`, `.lobby-character-record-action` e `.lobby-settings-link` | `min-height: 48px`, `border-radius: 5px` |
| `shell/overlays.css` | Campos dos quatro tipos de dialog, excluindo checkbox/radio no seletor atual | `min-height: 48px`, `padding: 11px 14px`, `border-radius: 5px` |
| `shell/overlays.css` | Botões dos quatro tipos de dialog | `min-height: 44px` |
| `shell/overlays.css` | Grupo existente de botões do modal exceto fechar, `.daily-login-popup .button` e `.store-admin-item-dialog .button` | `min-height: 48px`, `border-radius: 5px` |

Os quatro tipos de dialog são `.bifrost-modal`, `.daily-login-popup`, `.store-admin-item-dialog` e `.chat-float-popup`. A lista exata de seletores, propriedades, linhas e valores foi guardada em `docs/superpowers/control-metrics-assessment-2026-12-04/candidates.json`, com hashes dos três arquivos envolvidos. São seis regras e 12 declarações confirmadas por asserção local.

### Diferenças a preservar

- O seletor de campos do workspace exclui `type='color'`; o de overlays exclui somente checkbox e radio. Não alinhar essas exclusões por conveniência durante a extração.
- Controles gerais de 44 px e ações de 48 px coexistem pela cascata. Preservar a ordem e os overrides específicos, inclusive controles menores do editor de ficha.
- O padding das ações do workspace é `11px 18px`, diferente do padding de campos; não aplicar o token de campos aos botões.
- Raios de dialogs, popovers, mensagens, avatares e cards não pertencem ao recorte, mesmo quando coincidem numericamente com algum controle.
- Cabeçalho com mínimo de 84 px, conteúdo com máximo de 1184 px, margens adaptativas e condições de mídia permanecem como estão. Não há necessidade demonstrada de incluí-los neste piloto de controles.

## Alternativas avaliadas

Manter as cópias atuais evita uma edição, mas conserva medidas equivalentes em dois locais. Extrair somente as alturas deixa padding e raio dos mesmos grupos ainda duplicados. Recomenda-se o conjunto pequeno da tabela, que reúne as três categorias solicitadas sem ampliar a edição para todo o CSS.

Uma escala genérica de espaçamentos com substituição de todos os valores 8/16/24/32 px não é proposta: a inspeção encontrou papéis diferentes, shorthands e ajustes responsivos. Igualdade numérica isolada não demonstra que esses usos devem compartilhar um token.

## Proposta concreta para aprovação

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Medidas equivalentes de campos e ações são mantidas separadamente entre workspace e overlays |
| Evidência | Seis regras e 12 declarações identificadas por AST, com valores 44/48 px, padding `11px 14px` e raio de 5 px |
| Arquivos | `frontend/app/design-tokens.css`, `frontend/src/features/shell/workspace.css`, `frontend/src/features/shell/overlays.css`; relatório e verificadores locais |
| Causa | Regras visuais locais foram consolidadas por contexto antes da fundação compartilhada |
| Solução | Acrescentar quatro tokens consumidos e substituir somente as 12 declarações, reutilizando o raio existente |
| Alternativas | Manter cópias ou extrair apenas alturas; não adotar escala global nesta rodada |
| Riscos | Confundir campos e ações, mudar exclusões de inputs, alterar overrides ou impor altura a elementos pequenos do editor |
| Dependências | Ferramentas e CSS existentes; sem dependência nova, infraestrutura, Docker, banco ou Auth |
| Verificação | Baseline posterior ao piloto anterior; equivalência AST após expansão dos tokens; build Next; testes focados de UI e editor; fixture com campos, ações, exceções de input e overrides pequenos em mobile/desktop |
| Aceite | Quatro tokens novos consumidos; 12 declarações delimitadas; medidas e estilos computados equivalentes; seletores, cascata e exceções preservados |

A fixture deve comparar antes/depois em 320, 390 e 1440 px, incluindo campos de texto, textarea/select, checkbox/radio, input de cor, ação principal, botão geral e controle de prévia com override de tamanho. Verificar campos e ações tanto no workspace quanto nos dialogs. Não usar a fixture como prova de equivalência de todas as telas ou de acessibilidade completa.

## Verificação desta avaliação

O inventário atual foi analisado com PostCSS. O verificador do primeiro piloto foi executado novamente: quatro folhas equivalentes ao seu baseline após expansão dos 17 tokens atuais. `git diff --check` e `git diff --cached --check` passaram.

Não foram executados novos testes de aplicação, build ou navegador para esta entrega documental. Os resultados de 37 testes e 252 comparações do piloto anterior permanecem evidências daquela execução; não são resultados de uma implementação deste segundo recorte.

Nenhum CSS, TSX, contrato, dependência, banco ou infraestrutura foi alterado. Os trabalhos anteriores e as 111 remoções staged foram preservados. O inventário privado não foi lido. A seção 4.1 continua com categorias pendentes, incluindo sombras, camadas, breakpoints e animações; esta proposta não presume sua conclusão.

Reversão desta avaliação: remover apenas este relatório e o inventário local correspondente, se desejado. A implementação proposta depende de aprovação, conforme o plano mestre.
