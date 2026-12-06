# Fundação visual — validação das medidas dos controles

Data: 2026-12-04. Implementação do recorte explicitamente aprovado em [control-metrics-assessment.md](control-metrics-assessment.md).

## Resultado

Acrescentados quatro tokens em `frontend/app/design-tokens.css` e substituídas **exatamente 12 declarações de seis regras** em `shell/workspace.css` e `shell/overlays.css`. Os 17 tokens anteriores permaneceram intactos; a fundação agora contém 21 tokens consumidos.

| Token | Valor preservado | Papel |
| --- | --- | --- |
| `--bifrost-control-min-height` | `44px` | Controles gerais |
| `--bifrost-field-min-height` | `48px` | Campos |
| `--bifrost-field-padding` | `11px 14px` | Espaçamento interno dos campos |
| `--bifrost-action-min-height` | `48px` | Grupos existentes de ações principais |
| `--bifrost-control-radius`, reutilizado | `5px` | Raio de campos e ações nos dois contextos |

Campos e ações têm tokens distintos. As exclusões diferentes de tipos de input em workspace e overlays, a ordem das regras e os overrides específicos continuam iguais. Não houve substituição global de medidas, mudança de seletores ou alteração do CSS do editor de ficha.

## Verificações

| Verificação | Resultado |
| --- | --- |
| Gate local antes da implementação | Falha esperada: zero tokens novos em vez dos quatro previstos |
| Verificador deste recorte | Duas folhas equivalentes ao baseline; 12 declarações alteradas; quatro tokens novos consumidos; 17 anteriores preservados |
| Verificador acumulado do primeiro piloto | Quatro folhas equivalentes ao baseline original após expansão dos 21 tokens; seletores e ordem preservados |
| `npm test --workspace @rpg/frontend -- test/ui-render.test.ts test/app-header-render.test.ts test/system-creation-render.test.ts test/sheet-layout-regression.test.ts` | **4 arquivos, 39 testes aprovados**, saída 0 |
| `npm run build --workspace @rpg/frontend` | Aprovado, incluindo CSS, TypeScript e geração de páginas |
| Fixture no navegador | **486 comparações de elementos, zero diferenças** de estilos computados ou geometria |
| `git diff --check` e `git diff --cached --check` | Aprovados |
| Índice Git anterior | Mesmos 111 caminhos staged da organização do repositório; nenhuma inclusão deste piloto |
| Revisão independente | Aprovada, sem problemas acionáveis no recorte |

O verificador deste recorte compara a árvore CSS completa após expansão de tokens, rejeita mudanças fora da lista aprovada e confere as definições dos 17 tokens anteriores. A comparação acumulada também foi executada para detectar regressões no primeiro piloto.

A revisão independente confirmou os hashes dos baselines, a adição somente dos quatro tokens previstos em `:root`, a separação de campos e ações e a preservação das seis regras e exceções. Sua validação foi estática e por AST; não repetiu testes, build ou navegador.

## Fixture e limites

O ensaio local comparou 27 elementos em 320, 390 e 1440 px, com três alvos de foco e dois ramos CSS de movimento. Incluiu campos de texto, select, textarea, checkbox, radio, input de cor, controles gerais, ações principais e opção pequena da prévia de ficha.

Além da igualdade antes/depois, asserções confirmaram no cenário base: campo com mínimo de 48 px, ação com mínimo de 48 px, controle geral com mínimo de 44 px, checkbox do workspace com mínimo de 18 px, input de cor do workspace com mínimo de 44 px e opção pequena com mínimo de 0 e altura de 18 px.

A prévia foi inserida em um contexto separado `.system-creation-page`, como no código atual, sem acrescentar artificialmente a classe de workspace. As regras reais do editor foram carregadas na fixture. Isso verifica a preservação de uma exceção concreta de tamanho, sem afirmar que todos os fluxos de edição foram ensaiados.

O conteúdo era local, sem Auth ou dados reais. O servidor escutou apenas em `127.0.0.1` e foi encerrado após a coleta; a aba também foi fechada. As fontes externas foram removidas dos dois lados da fixture. O ramo reduzido foi exercitado pela transformação das condições CSS, sem modificar a preferência do sistema operacional. Essas comparações não substituem testes completos da aplicação, auditoria de acessibilidade ou integração de `matchMedia`.

Os verificadores, o baseline posterior ao primeiro piloto, os candidatos e o resultado do navegador estão em `docs/superpowers/control-metrics-pilot-2026-12-04/`, área ignorada. O plano local fica em `docs/superpowers/plans/2026-12-04-control-metrics-pilot.md`.

Não houve alteração de TSX, funcionalidades, contratos, dependências, Auth, banco, infraestrutura, Docker, serviço hospedado, deploy, commit ou push. Os demais trabalhos anteriores foram preservados; o inventário privado não foi lido.

## Reversão e continuidade

Para reverter somente este recorte, restaurar `design-tokens.css`, `workspace.css` e `overlays.css` ao baseline deste segundo piloto, preservando a fundação de 17 tokens do primeiro. Conferir mudanças posteriores antes de restaurar. Não usar reset geral ou o baseline anterior à criação da fundação.

Este recorte consolida medidas de controles; **não encerra toda a seção 4.1**. Sombras, camadas, breakpoints e animações permanecem com as definições atuais. Próxima proposta: avaliar esses grupos e os estados já tokenizados, procurando equivalências concretas e mantendo exceções de contexto. Qualquer implementação posterior depende de proposta e aprovação conforme o plano mestre.
