# Fase 2.5 — reconciliação dos testes SQL

Data: 04/12/2026. Execução no staging existente, sem Docker ou alterações persistentes remotas. Não foram executadas consultas nem alterações no banco de produção nesta etapa.

## Resultado e escopo da evidência

O baseline dos 33 arquivos anteriores aos testes de voz 053/054 reproduziu **22 aprovados e os mesmos 11 arquivos com falhas** registrados na Fase 1. Os diagnósticos completos permitiram separar expectativas/fixtures antigas, drift do staging e um bug funcional.

Após as correções, a rodada integral executou **35 arquivos, com 35 aprovados e zero falhas**, carregando quatro migrações somente dentro de cada transação e descartando tudo por rollback. Isso valida as fixtures e o schema corrigido durante o ensaio; não declara o staging ou produção permanentemente atualizados.

Migrações temporárias utilizadas, nesta ordem:

1. `database/migrations/044_conditional_visual_compositions.sql` — evolução existente do validador de fichas.
2. `supabase/migrations/20261203123000_restore_character_sheet_conditions.sql` — remoção já prevista da constraint legada que proibia condições.
3. `database/migrations/054_security_voice_boundaries.sql` — integração de segurança da voz preparada na Fase 1.
4. `database/migrations/055_daily_login_xp_response.sql` — nova correção da resposta de XP.

Nenhuma delas foi instalada permanentemente. Não foi alterado o ledger remoto nem reescrito o conteúdo de migrações históricas.

## Classificação por arquivo

| Arquivo | Causa confirmada | Correção/resultado |
| --- | --- | --- |
| 005_daily_login_rewards | A operação é rejeitada pelo privilégio de coluna antes do trigger; o teste exigia a mensagem específica do trigger. | Mantido SQLSTATE 42501, sem exigir a camada que produz a mensagem. Os casos positivos de configuração/recompensa permanecem. |
| 006_user_hierarchy | Fixture cria sistema por INSERT direto, que o contrato atual proíbe. | Adicionada asserção de rejeição do INSERT que tenta escolher outro owner; criação pela RPC e verificação do Owner autenticado. |
| 011_character_experience | Bug real: o ledger recebe 25 XP, mas o wrapper devolve 0 na mesma chamada. | Expectativa de 25 preservada; migração aditiva 055 corrige a resposta. O teste falhou antes e passou com a correção temporária. |
| 012_character_item_trading | Fixture insere três variantes de um item e esperava duas. | Expectativa corrigida para três; transferências, invalidação e proteção contra gasto duplicado sequencial mantidas. |
| 013_system_character_sheets | Assinatura antiga usa modalidade escalar. | Assinatura e argumentos atualizados para text[], mantendo os casos negativos e a negação de escrita direta. |
| 016_character_sheet_visual_elements | Argumento de modalidade escalar incompatível. | Array tipado no lugar do escalar; asserções visuais preservadas. |
| 022_system_discovery_metadata | Modalidade escalar e coordenadas integer não correspondem à assinatura text[]/smallint; INSERT direto de cliente não é o caminho de criação. | Argumentos tipados, arrays esperados e teste de constraint por operador. Rejeição de tags pela RPC e negação de UPDATE direto continuam verificadas. |
| 027_system_events | Membership já existe por trigger; fixture também tenta inserir explicitamente id, coluna não concedida ao cliente. | Membership idempotente e INSERT nas colunas autorizadas, usando o id gerado. Negação ao membro e operações permitidas ao Owner/Admin mantidas. Nenhum GRANT de eventos foi ampliado. |
| 029_lobby_creator_tools_integrity | Membership duplicada, coluna antiga name e expectativas anteriores ao contrato de salas da migração 041. | character_name, fixtures idempotentes e contrato atual: criar sala não admite personagem automaticamente; argumento legado não anexa personagem inativo/alheio; Admin sem membership Owner não cria sala. |
| 034_system_lobby_presence | Membership explícita duplica a criada pelo trigger. | Fixture declara os papéis pretendidos com upsert, preservando isolamento e negação de escrita direta. |
| 052_conditional_visual_compositions | Drift: staging mantém validador anterior e constraint que proíbe condições. | Teste permanece inalterado. Passa com as duas migrações existentes de fichas carregadas temporariamente; reconciliação/publicação continuam pendentes. |

As correções de papéis são apenas fixtures sintéticas executadas pelo operador de testes. Não foram concedidos privilégios adicionais às tabelas da aplicação, removidas policies, desativado RLS ou tornado MFA obrigatório para todas as contas.

## Bug funcional de XP

O wrapper SQL/CTE da RPC fazia a claim e consultava o ledger dentro do mesmo statement. O trigger gravava corretamente a recompensa, mas a consulta da resposta usava o snapshot anterior. O diagnóstico mostrou `xp_awarded = 0`, embora a asserção posterior encontrasse exatamente um lançamento de XP.

A migração 055 troca somente o wrapper público por PL/pgSQL `VOLATILE`, `SECURITY INVOKER`, com `search_path` vazio: chama a implementação privada uma vez e consulta o lançamento em outro statement, filtrando sistema, personagem, fonte diária e id da claim. Isso segue o comportamento documentado de snapshots por consulta em funções voláteis. [PostgreSQL 17 — Function Volatility](https://www.postgresql.org/docs/17/xfunc-volatility.html).

Não duplica a concessão, não muda o trigger/valor configurado e não altera cotas, propriedade ou ACLs. As verificações existentes de XP opcional, valor 25, repetição da claim e ledger único passaram. O espelho autoritativo é `supabase/migrations/20261204123300_daily_login_xp_response.sql`.

## Captura dos diagnósticos

`database/tests/hosted-tap.mjs` **somente imprime SQL**, sem conectar ou executar. Ele conserva as asserções, coleta suas saídas em tabela temporária e lança erro para TAP com falha, plano incompleto ou ausência de asserções. Exige `finish()` e uma transação externa encerrada por rollback; migrações opcionais perdem seus BEGIN/COMMIT internos antes da composição. [Documentação pgTAP](https://pgtap.org/documentation.html).

Exemplo de geração, sem execução:

```powershell
node database/tests/hosted-tap.mjs supabase/tests/011_character_experience.test.sql database/migrations/055_daily_login_xp_response.sql
```

O código não é um runner Docker nem um mecanismo de deploy. O executor hospedado foi direcionado apenas ao staging confirmado. A marca final da saída foi conferida antes de enviar cada query, para recusar saída truncada. O parser cobre strings, identificadores, blocos dollar-quoted, comentários aninhados e strings PostgreSQL E com aspas escapadas. A finalização pgTAP detecta também falhas de novas funções de asserção ainda não listadas no capturador.

## Verificações locais e revisão

- Manifesto: **63 arquivos canônicos e 66 Supabase**, hashes e espelho 055 conferidos.
- Testes Node do manifesto, gerador, TAP e composição hospedada: **12 passaram**.
- Geração local dos 35 scripts conferida. O ajuste final do parser manteve idênticos os hashes dos 35 scripts-base de teste, sem os overlays de migrações.
- `git diff --check`: passou.
- Revisão funcional independente somente leitura: sem bloqueios na 055 ou nas nove fixtures. Confirmou os contratos atuais de salas e privilégios. A limitação de aspas escapadas apontada no parser recebeu teste que falhou antes, correção e nova validação local.

Não foi necessário repetir build ou testes frontend: esta etapa altera somente SQL, fixtures, manifesto e ferramenta de testes Node.

## Auditoria após rollback

Comparação do catálogo antes/depois da rodada integral:

| Evidência | Antes | Depois |
| --- | --- | --- |
| Entradas no ledger remoto de migrações | 12 | 12 |
| Hash da definição da RPC de claim | Original | Idêntico |
| Hash do validador de fichas | Original | Idêntico |
| Constraint legada de condições | Presente | Presente |
| Novas policies restritivas de voz da 054 | 0 | 0 |
| pgTAP instalado permanentemente | Não | Não |
| Usuários, sistemas e personagens das fixtures consultadas | — | 0 em cada classe |

Logo, a correção de XP, a evolução das fichas e a integração 054 continuam pendentes de publicação. A auditoria verifica os objetos e identificadores exercitados; não é backup/restauração nem comparação integral de todos os dados do projeto.

## Pendências e reversão

A rodada não prova instalação limpa, upgrade do legado, concorrência real entre conexões, recuperação de backup, callbacks reais de Auth ou sessões prolongadas. Esses gates anteriores permanecem abertos. O teste 012 cobre disputa sequencial; a concorrência de negociações continua descrita em `trading-validation.md`.

Sem commit, push, deploy, infraestrutura nova, serviço pago ou Docker. O inventário privado de destinos continua ignorado pelo Git e não foi incluído no relatório.

Antes de publicar, revisar as migrações pendentes e o catálogo do destino, concluir os gates operacionais e obter a autorização da aplicação remota. Não executar o histórico inteiro nem marcar migrações como aplicadas para eliminar drift. Para reverter este trabalho local, retirar somente a 055/seu espelho/entrada no manifesto, a ferramenta de diagnóstico e as correções de testes desta etapa, preservando as fases anteriores.
