# Fase 3.3 — extração da criação de grupos

Data: 04/12/2026. Recorte aprovado após a [validação assíncrona de grupos](group-async-validation.md).

Os controles de administração foram separados em etapa posterior aprovada: [validação da apresentação de administração](group-administration-view-validation.md). O resultado abaixo registra a extração da criação.

## Separação realizada

`frontend/src/features/messages/use-group-creation.ts` passa a concentrar os seis estados específicos da criação: nome, participantes escolhidos, amigos disponíveis, carregamento, erro de carga e pedido de atualização. Também contém a leitura da lista de amigos, a submissão à API e seu token de operação.

O hook permanece montado dentro de `MessagesPanel`, mesmo quando o formulário não está visível. Isso preserva o rascunho ao voltar ou fechar o painel na mesma conta. Ao mudar de conta, nome, seleção e lista anterior são limpos. A leitura de amigos é explicitamente vinculada à conta e descarta respostas antigas.

O painel mantém visibilidade, navegação para o grupo criado, mensagens globais, inbox, conversas e administração de grupos. O bloqueio das demais ações é passado ao hook; seu busy de criação é agregado ao busy do painel. A administração continua usando o token e o tratamento de erros já existentes.

Não foi criado um controller genérico, contexto ou novo componente visual. `GroupCreationForm` e os estilos não foram alterados. Nenhuma dependência, contrato HTTP, regra de autorização ou código backend mudou.

## Verificação

| Verificação | Resultado |
| --- | --- |
| Baseline antes da extração | 4 arquivos, **30 testes aprovados** |
| Mesmos casos após a extração | **30 aprovados**, sem alterar expectativas |
| Dois casos adicionais | Rascunho/seleção ao reabrir na mesma conta e lista de amigos tardia de outra conta: aprovados |
| Rodada focada final | 4 arquivos, **32 testes aprovados**, incluindo 24 cenários montados de grupos |
| Typecheck frontend | Aprovado |
| Build frontend de produção | Aprovado, exit code 0, incluindo compilação, TypeScript e geração de páginas |
| Estrutura JSX do painel | Tags, nomes/valores estáticos de atributos e textos estáticos preservados; os bindings do formulário passam a usar o hook |
| Estado dentro do painel | 32 chamadas `useState` antes, 26 depois; são seis responsabilidades movidas, não remoção da necessidade de estado |
| `git diff --check` | Aprovado |
| Revisão independente somente leitura | Sem bloqueios; confirmou lifecycle, callbacks, busy compartilhado, conta e rascunhos |

Os 22 cenários montados anteriores continuam verificando criação, leitura/administração de grupo, envios duplicados, erros, respostas fora de ordem, troca de conta, fechamento do painel e retorno de uma operação antiga durante uma nova. Os dois novos casos reforçam os limites de ciclo de vida necessários à extração.

Comandos:

```powershell
npm test --workspace @rpg/frontend -- test/messages-groups-async.test.ts test/group-creation-form.test.ts test/messages-render.test.ts test/messages-popup.test.ts
npm run typecheck --workspace @rpg/frontend
npm run build --workspace @rpg/frontend
git diff --check
```

## Limites

Foi usada a regressão focada nas quatro unidades afetadas, sem repetir toda a suite frontend que passou na etapa anterior. A inspeção JSX e os testes DOM não substituem um ensaio visual em browser. O hook é chamado sob a fronteira cliente já existente do painel.

Typecheck/build e a rodada focada final foram concluídos fora do sandbox para evitar as limitações de gravação/encerramento de processos locais já observadas nas etapas anteriores.

Invalidar o token protege o estado da interface; não cancela uma requisição enviada ao servidor. Não há retry automático de criação ou alegação de idempotência global.

Sem mudanças de layout, API, banco, Auth, dependências ou infraestrutura. Sem dados reais, chamada remota de negócio, Docker, deploy, commit ou push. A administração de grupos ainda não foi extraída do painel.
