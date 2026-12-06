# Fase 2.3 — negociações

Data: 04/12/2026. Correções locais; publicação e ensaio PostgreSQL concorrente pendentes.

## Comportamento corrigido

O resumo anterior usava `every` sobre o lado solicitado: uma seleção vazia também satisfazia essa condição e aparecia como presente. O resumo agora distingue explicitamente:

| Seleção | Resumo | Envio |
| --- | --- | --- |
| Nenhum item | Nenhum item selecionado | Bloqueado |
| Somente itens oferecidos | Presente | Permitido com quantidades e participantes válidos |
| Somente itens solicitados | Solicitação de itens | Permitido, conforme contrato existente do backend |
| Itens dos dois lados | Troca bilateral | Permitido com quantidades e participantes válidos |
| Contraproposta | Identificação própria, com a mesma classificação dos itens | Mesmas regras; mantém vínculo com a oferta original |

`frontend/src/features/trading/trade-composer.ts` revisa as linhas que efetivamente pertencem aos inventários exibidos. O resumo e o payload usam essa mesma revisão. Quantidades fracionárias, negativas, não finitas, acima do estoque ou do limite inteiro do backend são inválidas. Seleções obsoletas não entram nos totais e bloqueiam o envio. O limite de 100 linhas considera os dois lados juntos.

O formulário também bloqueia envio durante carregamento/submissão, sem sistema ativo ou com participantes inválidos. A submissão é protegida contra duplicação local. Os controles de composição ficam desativados durante o envio. Trocar sistema/personagem limpa os inventários anteriores; o carregamento de personagens preserva participantes válidos de uma contraproposta, inclusive em outro sistema. O caminho sem sistema encerra o indicador de carregamento mesmo quando uma consulta anterior foi cancelada.

Não houve mudança nas regras de produção do backend, na persistência ou no SQL de transferência. A aplicação continua enviando apenas IDs das pilhas e quantidades. O servidor continua responsável por validar identidade, propriedade, estoque e estado da oferta.

## Verificação automatizada

- Frontend: `npm test --workspace @rpg/frontend -- test/trading-render.test.ts test/trading-composer.test.ts test/api-request.test.ts` — **33 testes passaram**.
- Backend: `npm test --workspace @rpg/backend -- test/trading.schema.test.ts test/trading.routes.test.ts` — **29 testes passaram**.
- `npm run typecheck --workspace @rpg/frontend` e `npm run typecheck --workspace @rpg/backend` — passaram.
- `npm run build` — passou após a correção final da revisão, incluindo tipos e geração das páginas.
- `git diff --check` — passou.

As regressões do frontend falharam antes das correções. Cobrem as classificações, contraproposta, limites, participantes, carregamento, inventários obsoletos e ausência de reenvio automático após conflito de aceitação. Os testes de contrato preservam criação unilateral, rejeição de oferta/contraproposta vazia, recusa, cancelamento e mapeamento de estoque insuficiente, invalidação, expiração e oferta já respondida para HTTP 409.

Os testes de rotas simulam Auth/Data API. Eles verificam o contrato HTTP/RPC, sem executar transações ou bloqueios PostgreSQL.

## Verificação no navegador

```powershell
node frontend/test/serve-trading.mjs
# Abra http://127.0.0.1:3103; encerre com Ctrl+C.
```

A fixture usa o componente `TradingCard` real com API em memória, sem credenciais, contas ou chamadas remotas. A resposta de personagens é atrasada para exercitar transições. O script usa o esbuild já presente nas ferramentas de desenvolvimento.

Foram verificados: proposta vazia, presente, pedido unilateral, troca bilateral, quantidade maior que estoque, controles desativados durante envio, payload de pedido unilateral, contraproposta de outro sistema preservando personagens que não eram os primeiros da lista, conflito de aceitação sem mensagem de sucesso e oferta invalidada no histórico. O registro da API simulada mostrou uma chamada por envio/aceitação exercitado. Não houve erros no console.

A revisão independente identificou indicador preso ao retirar todos os sistemas durante `getTradeCharacters`. O caso foi reproduzido antes da correção e repetido depois: nenhum indicador de carregamento permaneceu na tela sem sistemas. Para repetir, troque o sistema e marque imediatamente “Sem sistemas disponíveis”.

## Integridade transacional e validação pendente

A leitura do SQL autoritativo `database/migrations/012_character_item_trading.sql` confirma que a aceitação bloqueia a oferta, rejeita estados não pendentes, bloqueia as pilhas de origem em ordem e revalida propriedade, item, características e quantidade antes dos débitos/créditos. A invalidação retorna antes das transferências. A criação também bloqueia as pilhas antes de gerar o snapshot. Essas rotinas não foram alteradas nesta etapa.

O arquivo existente `supabase/tests/012_character_item_trading.test.sql` cobre transferência bilateral, parcial, alterações de características, contraproposta, cancelamento, expiração e duas ofertas competindo sequencialmente pela mesma pilha. O cenário sequencial **não prova aceitação simultânea**. A suíte SQL não foi reexecutada nesta etapa, pois não há ambiente PostgreSQL isolado autorizado e Docker não será usado.

Antes de considerar a validação de banco completa, executar em banco descartável com duas conexões independentes:

1. Aceitar a mesma oferta simultaneamente: uma transferência; a outra chamada retorna oferta não pendente.
2. Aceitar ofertas diferentes que disputam o estoque: nunca transferir mais que o disponível; verificar totais, características e invalidação.
3. Alterar quantidade/características após envio: nenhum débito parcial quando a oferta for invalidada.
4. Recusar/cancelar e competir com aceitação: um único estado final válido e inventários coerentes.
5. Aceitar presentes opostos do mesmo item/características: investigar possível deadlock entre bloqueios das origens e atualização dos destinos pelo `ON CONFLICT`. Trata-se de risco preexistente inferido da leitura, não demonstrado nesta tarefa. Se ocorrer aborto, verificar rollback integral e mensagem recuperável; não introduzir repetição automática de mutações.

Não utilizar produção ou dados reais para esses ensaios. A revisão funcional identificou o risco de concorrência acima; não constituiu uma auditoria de segurança nem uma prova de integridade em execução real.

## Publicação e reversão

Sem Docker, nova dependência, deploy, commit, push ou alteração remota. Os servidores temporários foram encerrados. O Markdown privado de destinos continua ignorado pelo Git.

Para reverter, retirar somente as alterações de composição das negociações e seus testes/fixtures, preservando o trabalho anterior das Fases 1, 2.1 e 2.2. Não há migração ou transformação de dados a desfazer.
