# Fase 3.3 — fluxos assíncronos de grupos

Data: 04/12/2026. Escopo aprovado: testar os fluxos de criação/administração antes de separar responsabilidades do painel de mensagens. Nenhuma extração de componente/hook foi feita nesta etapa.

A extração de criação foi aprovada e realizada em etapa posterior: [relatório da separação](group-creation-extraction-validation.md). Os resultados abaixo registram a validação anterior à extração.

## Testes montados

`frontend/test/messages-groups-async.test.ts` monta o `MessagesPanel` real com `createRoot` e `act`, em ambiente DOM local. Componentes, hooks, formulários, estado, filtros e rascunhos não são simulados. As APIs e a agregação externa do inbox têm respostas/promise controladas, sem chamar serviços reais.

O jsdom **29.1.1** foi adicionado como dependência exclusiva de desenvolvimento, fixada no lockfile. Essa versão suporta Node >=24; a versão 31 consultada exigiria pelo menos Node 24.15 na linha 24. A configuração DOM fica restrita ao arquivo de teste, preservando o ambiente dos testes existentes. Referências: [jsdom](https://github.com/jsdom/jsdom), [React act](https://react.dev/reference/react/act).

Os **22 cenários** cobrem:

- Carga de amigos, bloqueio durante carregamento, falha e retry explícito.
- Nome/seleção de participantes, payload de criação, abertura do grupo criado e preservação do formulário após erro.
- Dois submits ou cliques na mesma rodada, antes do próximo render.
- Criação concluindo com sucesso/erro após voltar ao inbox, fechar o painel ou trocar a conta.
- Operação antiga concluindo enquanto uma criação mais nova está pendente.
- Leitura fora de ordem, renomeação, adição/remoção de membros e transferência de administração.
- Controles de proprietário ausentes para outro membro e saída do grupo atual.
- Saída/erro do grupo anterior após selecionar outro ou trocar de conta e abrir o mesmo ID.
- Erros 403/404 removendo a conversa e o rascunho atual, sem repetir a mutação ao atualizar a leitura.

## Falhas reproduzidas e correção

A primeira rodada identificou três falhas em 11 testes. A cobertura ampliada reproduziu **nove falhas em 20 cenários**, antes de qualquer correção:

1. A criação não verificava se seu formulário/conta ainda eram os atuais. Uma resposta tardia podia reabrir o grupo, exibir erro em outra tela ou reaparecer na conta seguinte.
2. `busy` só surtia efeito no próximo render; dois eventos síncronos podiam emitir duas mutações de criação ou alteração de membership.
3. A administração verificava apenas a chave da conversa, insuficiente quando outra conta abria o mesmo ID. A resposta antiga podia fechar a conversa nova ou mostrar o erro da conta anterior.
4. Uma operação abandonada mantinha busy, impedindo uma nova criação; sua conclusão podia disputar o estado com operações posteriores.

O painel agora mantém um identificador da mutação de grupo em curso, atualizado sincronicamente. Só essa operação pode aplicar sucesso, erro ou finalização. O identificador é invalidado quando muda o formulário, conta, conversa ou estado aberto/fechado do painel, liberando o busy pertencente à operação abandonada. O formulário de grupo e sua lista/seleção de amigos são limpos ao trocar de conta.

O JSX retornado pelo painel permaneceu idêntico na comparação com a versão anterior. Não houve alteração de endpoints, payloads, regras Owner, Auth, componentes de apresentação ou políticas de banco. As verificações de autorização continuam no backend; os controles visuais testados não substituem essa autorização.

## Verificação

| Verificação | Resultado |
| --- | --- |
| Novos testes montados | **22 aprovados** após a correção |
| Suite frontend completa | **59 arquivos, 371 testes aprovados** |
| Typecheck frontend | Aprovado após explicitar o tipo de props no helper de montagem |
| Build frontend de produção | Aprovado, exit code 0, incluindo TypeScript e geração das páginas |
| Comparação do JSX antes/depois | Idêntico |
| `git diff --check` | Aprovado |
| Revisão independente somente leitura | Sem bloqueios nos tokens, isolamento de operação, testes e dependência DOM |

Comandos principais:

```powershell
npm test --workspace @rpg/frontend -- test/messages-groups-async.test.ts
npm test --workspace @rpg/frontend
npm run typecheck --workspace @rpg/frontend
npm run build --workspace @rpg/frontend
git diff --check
```

A primeira verificação de tipos/build encontrou uma inferência incorreta de props no helper React do teste, corrigida com tipo explícito, sem cast que desabilite a verificação. A repetição do typecheck passou. Verificações fora do sandbox foram usadas para concluir processos locais, seguindo as limitações de filesystem/encerramento já registradas nas etapas anteriores.

## Limites

Invalidar callbacks de UI **não cancela uma requisição já enviada ao servidor**. Ela pode concluir no backend; a correção impede que seu resultado obsoleto altere o contexto atual e não realiza retry automático de mutações. Não há alegação de idempotência global ou concorrência transacional comprovada.

Os testes usam DOM simulado, sem ensaio visual em browser, dados reais ou chamadas de negócio externas. Não cobrem integralmente os fluxos de mensagens diretas/salas, que mantêm suas verificações anteriores. Não houve modificação backend, Docker, infraestrutura, deploy, commit ou push.

A criação/administração ainda permanece dentro de `MessagesPanel`. A cobertura adicionada permite propor sua separação como próximo recorte, sem misturar a extração com estas correções de comportamento.
