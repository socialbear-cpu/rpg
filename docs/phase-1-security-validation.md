# Fase 1 — segurança e estabilidade

Data: 04/12/2026. Base: 31118111e0219b13e8e8af310b6447fd846ecf61.
Implementação autorizada na conversa. Nenhum deploy, push, merge ou alteração persistente remota foi realizado.

Decisão do usuário: não usar Docker. Ainda não existe outro ambiente PostgreSQL isolado disponível para o ensaio completo. Nenhum banco, serviço ou infraestrutura adicional foi instalado ou criado.

## Entregas

- Manifesto reconciliado: 62 arquivos canônicos e 65 Supabase.
- SQL da compatibilidade de voz recuperado do ledger e comparado entre os dois ambientes: conteúdo normalizado idêntico, versões remotas distintas. Nenhum SQL histórico existente ou ledger remoto foi modificado.
- Migração aditiva 054 integra as tabelas de voz à identidade ativa/MFA opcional e às quotas compartilhadas por transação.
- Preflight de 054 exige o chamador compatível de 053 para evitar cobrança duplicada ao partir somente de 052.
- Gerador local monta 043–050 e 054 em uma transação e resolve a colisão da RPC instalada por 051 no artefato gerado. Os originais permanecem intactos. O gerador só imprime SQL: não conecta nem executa.
- Os comandos novos de execução via Docker foram retirados. O gerador SQL e a seleção do histórico legado continuam disponíveis sem dependência de containers; sua execução completa aguarda um ambiente isolado definido.
- Runner recusa saída sem asserções TAP. O novo teste emite TAP e lança exceção em falhas.

## Inventário privado

O inventário solicitado está em docs/destinos-fase1.md, explicitamente ignorado pelo .gitignore e fora do índice Git. Não copiar seu conteúdo para commits, PRs ou logs. Ignorar no Git não equivale a criptografar ou fazer backup.

## Verificações executadas

| Check | Resultado |
|---|---|
| Manifesto | 62/65; aprovado |
| Testes Node do manifesto, gerador e TAP | 5 aprovados |
| Teste SQL 054 | Falhou antes; passou com a migração temporária |
| Regressão SQL 053 | 29 verificações aprovadas com 054 temporária |
| Preflight negativo | Rejeitou chamador sem compatibilidade 053 |
| Suíte SQL completa em staging | 24 arquivos aprovados; 11 com falhas |
| Teste 052 sem a nova migração | Mesmas duas falhas; preexistente em staging |
| Upgrade legado e instalação limpa | Pendentes: ambiente PostgreSQL isolado indisponível; Docker fora do escopo |
| Concorrência após integração da voz | Pendente |

Os testes hospedados usaram dados sintéticos em transações com rollback, sem envio de e-mail. A suíte antiga recebeu finish(true) somente no texto enviado ao executor, preservando todas as expectativas; esse parâmetro faz pgTAP lançar exceção em falhas, evitando que o conector oculte resultados intermediários: https://pgtap.org/documentation.html.
Após a revisão, 054 foi fortalecida e reexecutada, assim como 053. Enviar mensagem antes de criar uma mesa comprova que mensagens não consomem o bucket de mutações.
Após rollback foram verificados zero fixtures desses testes e zero policies novas persistidas. 054 não foi instalada persistentemente em staging nem em produção.

### Falhas SQL retidas

Atualização da Fase 2.5: as causas e correções posteriores estão em [sql-reconciliation-validation.md](sql-reconciliation-validation.md). A rodada com schema temporariamente corrigido passou 35/35 arquivos, seguida de rollback verificado. Isso não instala as migrações nem encerra os demais gates operacionais desta Fase 1.

- 005_daily_login_rewards.test.sql
- 006_user_hierarchy.test.sql
- 011_character_experience.test.sql
- 012_character_item_trading.test.sql
- 013_system_character_sheets.test.sql
- 016_character_sheet_visual_elements.test.sql
- 022_system_discovery_metadata.test.sql
- 027_system_events.test.sql
- 029_lobby_creator_tools_integrity.test.sql
- 034_system_lobby_presence.test.sql
- 052_conditional_visual_compositions.test.sql

Os dez primeiros arquivos constavam no relatório histórico. Para 005, 011 e 012 o executor confirmou falhas de asserção, sem os diagnósticos completos; não se presume a causa somente com esse retorno. Os erros de array e memberships duplicadas foram retornados explicitamente nos demais casos históricos.
052 falha também sem 054: staging mantém a constraint que proíbe condições e não aceita a definição condicional testada. Reconciliar essa evolução de fichas separadamente antes de publicar código que dela dependa. Nenhum teste nem regra de RPG foi alterado para ocultar falhas.

## Ensaio pendente de ambiente isolado

Não requeremos nem usaremos Docker. Os testes transacionais já executados em staging continuam válidos, mas não substituem instalação limpa, upgrade completo ou restauração. O runner Docker preexistente é material histórico e não será utilizado nesta fase. O executor alternativo será definido quando houver um destino isolado disponível.

    node database/verify-migrations.mjs
    node --test database/tests/migration-map.test.mjs database/tests/security-rollout.test.mjs database/tests/tap-result.test.mjs

A seleção preparada para um futuro cenário legado usa o histórico local sem hardening, mais reparos compatíveis. Nenhum banco desse cenário foi criado. Não é uma cópia atestada do schema/dados atuais de produção.
Para inspecionar sem executar: node database/security-rollout.mjs --print. Não executar o artefato automaticamente em produção nem usá-lo como substituto da instalação limpa.

## Backup, restauração e alertas

Não foi exportado backup, copiado objeto Storage, criado destino de restauração de dados reais ou configurado canal de alerta. Não há evidência nova de RPO/RTO, retenção ou atendimento operacional.
Para completar:
1. Definir responsáveis, armazenamento protegido fora do Git e destino isolado autorizado.
2. Exportar banco, dependências Auth/Storage e bytes dos objetos de forma consistente; não copiar dados reais para staging.
3. Restaurar em isolamento com saídas externas desativadas. Verificar vínculo Auth, integridade, contagens, inventários, transações e permissões. Medir perdas e tempos.
4. Exercitar recuperação e rollback sem desativar RLS ou tornar MFA universal.
5. Definir e testar entrega de alertas para readiness, 5xx/429 e operações críticas, sem tokens ou payloads.
Nenhum serviço pago, upgrade de plano ou conta externa foi contratado.

## Publicação e rollback

A Fase 1 permanece parcial: faltam instalação limpa, upgrade legado, concorrência, reconciliação funcional das fichas e comprovação de recuperação/alertas.
Antes da publicação: revisar catálogo/ACLs atuais, verificar backup restaurável, concluir os testes de autorização e preparar versão mínima compatível e janela coordenada.
Não executar db push cegamente em históricos divergentes, copiar bootstrap de staging ou marcar arquivos antigos como aplicados sem evidência.
O readiness de produção observado na Fase 0 não é declarado corrigido.
Antes de aplicação remota, descartar o diff local reverte estas mudanças. Depois de publicação futura, usar correção aditiva revisada ou restauração previamente ensaiada, preservando os controles de segurança.

## Revisão

Revisão independente somente leitura encontrou preflight incompleto, teste sem TAP e isolamento insuficiente da classificação da quota. Corrigidos e verificados em uma rodada.
Continuam sem comprovação: preservação de dados/ACLs reais no pacote inteiro, concorrência do upgrade, hook PostgREST, restauração de produção e entrega de alertas.
