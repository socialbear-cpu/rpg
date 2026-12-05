# Fase 3.3 — consolidação da revisão de responsabilidades

Data: 04/12/2026. Esta rodada conclui a revisão priorizada e consolida os recortes já aprovados. Não acrescenta código de produto nem declara toda a Fase 3 ou a publicação em produção concluídas.

## Resultado por área

| Área priorizada | Resultado da revisão e trabalho realizado |
| --- | --- |
| Gerenciamento de sistemas | Edição de recompensas e montagem/validação do payload diário extraídas para modelo puro; efeitos e permissões continuam na página. [Validação](daily-calendar-model-validation.md) |
| Mensagens e grupos | Testes montados reproduziram e cobriram duplicação/respostas tardias; criação movida para hook focado e administração visual para componente sem estado. [Fluxos](group-async-validation.md), [criação](group-creation-extraction-validation.md), [controles](group-administration-view-validation.md) |
| Construtor de fichas | Edição/remoção de opções extraídas, preservando valores legados e limpeza de condições. Seleção e ponteiros continuam no componente. [Validação](sheet-option-commands-validation.md) |
| Rotas de sistemas | Nove JSON Schemas separados; handlers, Zod e OpenAPI preservados. [Validação](game-systems-http-schema-validation.md) |
| Trocas | Já possui `TradingCardView` e modelo puro de revisão da oferta. Não foi identificada necessidade de nova fragmentação nesta revisão. [Diagnóstico](component-responsibility-assessment.md) |
| Conta | Loader e campo de username já separados. Coordenação de confirmação, MFA, senha e transferências requer cobertura montada antes de uma eventual extração; nenhum refactor adicional feito. [Diagnóstico](component-responsibility-assessment.md) |
| Amigos | Helper de relação e componentes locais já existem; uma extração de carga/ações precisa primeiro cobrir atualização periódica e buscas sobrepostas. Mantido nesta rodada. [Diagnóstico](component-responsibility-assessment.md) |

O aceite desta revisão não depende de reduzir todos os arquivos abaixo de um limite de linhas. Foram separados os recortes com responsabilidade clara e verificação concreta; não há compromisso de executar todos os recortes opcionais sugeridos no diagnóstico inicial.

## Comandos restantes do builder

A inspeção posterior à extração de opções encontrou:

- `removeComponent` já seleciona funções puras do modelo (`removeSheetComposition` ou `removeSheetComponent`), aplica a limpeza existente e escolhe o aviso de UI. Sua fronteira atual é pequena e coerente.
- `changeType` conserva os campos comuns e troca o discriminador para `short_text`, `long_text` ou `number`. O seletor que o chama só aparece no JSX para esses campos; listas e composições têm apresentações próprias. Não foi reproduzido defeito nem demonstrado ganho suficiente para outra extração isolada agora.
- Comandos de inclusão escolhem IDs e seleção; ponteiros manipulam captura DOM e coordenadas. Separá-los exigiria outro recorte com testes de interação. As funções existentes continuam como estão.

Assim, não foi acrescentado outro helper ou hook apenas para deslocar a coordenação restante. Isso preserva os limites já estabelecidos entre dados e UI, sem remover código ou funcionalidades legadas.

## Regressão consolidada desta rodada

| Comando/verificação | Resultado atual |
| --- | --- |
| `npm test --workspace @rpg/frontend` | **60 arquivos, 390 testes aprovados** |
| `npm test --workspace @rpg/backend -- test/game-systems.routes.test.ts` | **26 testes aprovados** |
| `git diff --check` | Aprovado |

Os comandos usam a infraestrutura de testes existente e doubles locais; não houve consulta a ambientes hospedados, browser ou dados reais. Os logs do teste de proxy local não são acessos a produção. As execuções fora do sandbox evitam as limitações de encerramento/gravação documentadas anteriormente.

Os typechecks, builds, comparação do OpenAPI, revisão independente e verificações AST específicos estão nos relatórios de cada recorte. Não foram repetidos builds completos nesta consolidação documental; o último recorte do modelo de opções tem typecheck e testes próprios, sem mudança de markup ou ponteiros.

## Pendências e alcance

- Conta, buscas/atualização de amigos e interação completa do canvas continuam candidatos a testes montados antes de novos refactors.
- As verificações de DOM simulado não demonstram comportamento visual em todas as resoluções nem recuperações reais de Auth.
- Os gates operacionais e de banco das Fases 1/2 continuam abertos conforme seus relatórios. Esta revisão não é autorização de deploy ou aplicação de migrações.
- A cobertura de OpenAPI incompleta identificada na Fase 3.2 permanece; a extração de schemas preservou o documento existente.

Não houve novas dependências, mudanças de API, banco, Auth, infraestrutura, Docker, deploy, commit ou push nesta rodada. O inventário operacional privado não foi lido nem incluído.

## Reversão dos recortes

Cada relatório delimita os arquivos do respectivo recorte. Para reverter, aplicar a inversão desses diffs em ordem inversa de execução, especialmente onde `messages-panel.tsx` ou `sheet-model.ts` receberam várias mudanças sucessivas. Preservar as alterações anteriores que não pertencem ao recorte escolhido; a árvore de trabalho contém trabalhos ainda não commitados. As cópias locais em `docs/superpowers/` são apoio de comparação e não substituem histórico versionado. A consolidação atual é apenas este documento.

## Próxima tarefa proposta — seção 3.4 do plano mestre

**Complexidade:** pequena para o diagnóstico, com implementação posterior somente se justificada e aprovada.

| Item solicitado pelo processo | Proposta concreta |
| --- | --- |
| Problema a avaliar | Confirmar se alguma regra de negócio no backend mistura responsabilidades de rota, parsing e acesso a dados a ponto de justificar um service |
| Evidência atual | Estrutura modular `routes/schema/repository` já existe; a extração de JSON Schemas resolveu um acúmulo conhecido sem alterar handlers |
| Arquivos envolvidos | `backend/src/modules/`, `backend/src/http/route-options.ts`, registro da aplicação e testes dos módulos selecionados; leitura das migrações/RPCs apenas quando necessária para rastrear operações críticas |
| Causa | Não confirmada; tamanho ou repetição de tratamento HTTP, isoladamente, não justificam uma nova camada |
| Solução/entrega | Diagnóstico com mapa de responsabilidades, regras transacionais e achados priorizados; proposta de mudança apenas onde houver benefício demonstrado |
| Alternativas | Manter estrutura existente; extrair helper localizado; introduzir service apenas para coordenação real de regras de negócio |
| Riscos | Fragmentação artificial, alteração de contratos ou deslocamento de transações para a aplicação; avaliação inicial será somente leitura/documentação |
| Dependências | Código e testes locais existentes; nenhuma infraestrutura, serviço pago ou Docker |
| Verificação | Inspeção de rotas/schemas/repositories/RPCs e testes focados nos caminhos que sustentarem os achados, sem executar SQL remoto |
| Aceite | Fronteiras atuais explicadas, problemas confirmados separados de hipóteses, operações críticas mantidas no banco e ausência de mudança de produto nesta avaliação |

O plano mestre exige aprovação antes de avançar. Esta seção é uma proposta de avaliação, não autorização presumida para criar services ou alterar regras.
