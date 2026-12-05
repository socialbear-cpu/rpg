# Fase 9 — performance, portabilidade e escalabilidade

Atualização posterior ao pedido de implementação: contratos, controle de concorrência, CI e homologação executados; ver [validação consolidada](quality-completion-validation.md). A avaliação abaixo registra o diagnóstico anterior. Restore, revisão jurídica e publicação mantêm seus limites próprios.

Avaliação local em 05/12/2026. Nenhuma migração de fornecedor, alteração de infraestrutura ou otimização especulativa foi executada. O pedido de continuidade automática autoriza esta avaliação; as restrições sem Docker, Astra, custos adicionais e deploy permanecem.

## 9.1 Medições e próximos alvos

Medição reproduzível: `node docs/superpowers/phase-9-2026-12-05/measure.cjs`. Resultado local em `artifact-metrics.json`, no mesmo diretório ignorado. Fonte atualizada: build final aprovado das fases7/8 em 05/12/2026. A medição anterior foi preservada em `artifact-metrics-phase7.json`.

| Artefatos | Arquivos | Bytes | Gzip, bytes |
| --- | ---: | ---: | ---: |
| JavaScript estático total | 50 | 1.407.618 | 434.236 |
| CSS estático total | 27 | 297.796 | 65.723 |
| Entradas compartilhadas rootMainFiles | 4 | 449.670 | 133.171 |

O gzip é calculado por arquivo. Os totais incluem arquivos de várias rotas e runtimes; não equivalem ao download inicial, cache efetivo ou transferência de uma visita. A linha de entradas compartilhadas também não inclui todos os recursos de uma rota. O build final mantém os mesmos bytes de JavaScript e acrescenta 568 bytes de CSS bruto (134 gzip) em relação à medição anterior. Trata-se do custo das alterações de apresentação, sem alegação de ganho de desempenho; não houve otimização nesta avaliação.

Achados por fonte:

- Amigos atualiza a cada 15s quando visível e ao retornar o foco. Isso é frequência configurada, não contagem de requisições observada.
- Saguão de voz usa intervalo de 8s; mesa usa 5s. Medir concorrência de clientes, duração e carga antes de substituir por presença/realtime ou aumentar intervalos.
- Busca de mensagens tem debounce de 250ms e cancelamento de aplicação de respostas antigas. Inbox reúne dados e depois busca históricos por conversa/grupo e por sala acessível. O número de chamadas cresce com essas coleções. Instrumentar contagem e duração por carregamento antes de propor endpoint agregado, cache ou paginação; preservar autorização de cada contexto.
- CSS importa fontes externas e a UI aceita imagens remotas. A transferência depende de cache, origem e imagens reais. A fixture local não representa essas latências. Avaliar fontes e dimensões/lazy loading por rota após capturar waterfall real.

Faltam métricas de navegação autenticada, LCP/INP/CLS, consultas/EXPLAIN, memória durante sessão, volume de presença e paginação com coleções representativas. Não foram lidos dados reais nem executados ensaios de carga remotos. A próxima medição deve usar ambiente de teste isolado, dados sintéticos, três repetições por rota e registrar versão, viewport, cache e distribuição dos tempos antes de qualquer otimização relevante.

## 9.2 Dependência do Supabase

O acesso de negócio do frontend passa por módulos em `frontend/src/api/`, e o backend separa rotas/esquemas/repositórios. A criação do cliente autenticado está em `backend/src/clients/supabase.ts`; sessão de servidor em `frontend/src/server/auth-session.ts`; Auth do navegador em `frontend/src/supabase-auth.ts`.

O isolamento é parcial: repositórios recebem SupabaseClient e usam Data API/RPC; Auth, storage de capas, schemas auth/storage e funções de identidade/papéis fazem parte do contrato. O núcleo relacional e transações SQL são PostgreSQL, mas um restore em PostgreSQL convencional não substitui automaticamente Auth, Storage, grants ou RLS dependente da identidade do provedor.

Manter fornecedor atual. Em uma futura prova de portabilidade, começar com um adaptador de leitura pequeno e teste de contrato, sem criar uma interface genérica para cada chamada antecipadamente. Uma exportação recuperável precisa incluir SQL, grants/políticas/funções, objetos de Storage e configuração de identidade, além de ensaio de restore. O procedimento existente em `docs/security-operations.md` mantém essas exigências; RPO/RTO e capacidade de recuperação não podem ser afirmados sem ensaio. Nenhum destino sensível foi lido ou reproduzido neste relatório.

## 9.3 Migrações

`node database/verify-migrations.mjs` passou: **63 canônicas / 66 Supabase**. `node --test database/tests/migration-map.test.mjs` passou: **1 teste**, incluindo detecção de espelho alterado ou migração sem registro.

O histórico executável já é `supabase/migrations/`, documentado em `database/README.md`. Preservar arquivos aplicados e manifesto com hashes; não executar ambos os históricos. Para novas migrações, manter uma autoria no histórico executável via CLI e sincronizar a cópia canônica/manifesto pelo procedimento existente. Não apagar duplicidades históricas nem renumerar arquivos aplicados. Nenhum SQL foi executado nesta fase.

## 9.4 Infraestrutura

`vercel.json` mantém um serviço Next.js; a aplicação chama Fastify no mesmo processo, conforme `AUTH_AND_STACK.md`. Não há medição de saturação, cold start ou disponibilidade que justifique separar serviços. Preservar o deploy único. Não houve nova infraestrutura ou mudança de configuração da Vercel.

## 9.5 Proposta de integração contínua

Não foi encontrado `.github/workflows/` neste checkout. Os scripts existentes permitem a seguinte sequência, proposta sem ativação de serviço externo:

1. Node 24 e `npm ci`, preservando o lockfile.
2. `npm run typecheck` para ambos os workspaces.
3. `npm test` para backend e frontend.
4. `node database/verify-migrations.mjs` e `node --test database/tests/migration-map.test.mjs`.
5. `npm run build` para build de produção.
6. Verificação de dependências com política de severidade definida, sem atualizações automáticas não revisadas. A situação de vulnerabilidades atuais não foi consultada nesta avaliação.
7. Regressão visual e navegação em fixture sintética no job existente que puder executar navegador, começando por login/perfil/mensagens/editor. Converter os harnesses locais em testes portáveis antes de exigir o gate; hoje parte das evidências está em diretórios ignorados e não pode ser reproduzida em CI apenas pelo clone.

Não foi criada pipeline ativa nem contratado serviço. Os testes de banco real/restore devem ficar em job isolado futuro, sem Docker conforme a decisão do usuário, e depender de ambiente autorizado existente.

## Estado da validação final

Fase 6: 79 testes frontend, build final e 16 cenários browser aprovados. Fase 7: 85 testes frontend, 82 backend e quatro cenários browser aprovados. Fase 8: dois testes SSR, comparação de texto, revisão independente, typecheck e oito cenários browser aprovados. O build final das fases7/8 passou na retomada, incluindo TypeScript e geração das páginas. Navegação por teclado até contato também verificada.

As pendências locais de build e browser institucional foram concluídas após o retorno da revisão automática, sem contorná-la. Esta avaliação não representa certificação de produção, desempenho, segurança jurídica ou recuperação de dados. As pendências operacionais de fases anteriores continuam nos respectivos relatórios; medições autenticadas, restore isolado e revisão jurídica permanecem dependentes das condições descritas neles. Nenhum deploy foi realizado.
