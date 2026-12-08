# Gerenciamento: aplicação em produção

Em 08/12/2026, o usuário autorizou explicitamente as migrações pendentes, substituindo a restrição anterior de executar somente esquema e testes locais para esta aplicação.

## Aplicação

Projeto Supabase: `rpg_db`. Histórico remoto: `20261208200044_reconciled_security_and_system_management_058_076`, aplicado às 17:00:44 de São Paulo. O conector retornou sucesso e o postflight confirmou readiness e os contratos novos.

O pacote contém 30 fontes verificadas pelo mapa/hash: presença de lobby `20261117013820`, resposta de XP diário 055, reconciliação de segurança 043–050 e 054, e gerenciamento 058–076. A reconciliação preserva a RPC de segurança já instalada, termina com MFA opcional e aproveita o instalador existente `database/security-rollout.mjs`. A migração histórica 052 não foi reaplicada: a compatibilidade 053 já a substituiu neste ambiente.

Gerador: `database/management-rollout.mjs --print`. Ele não conecta nem executa SQL. SHA256 do pacote aplicado: `90eff9e7c6666afb590f143022bd3c32dfee6410c4375dbc252395e31c5acea3`, 353240 bytes UTF-8. As fontes históricas e seus espelhos permaneceram intactos.

Foi usada uma única transação, com advisory lock, lock timeout de 5 segundos e statement timeout de 120 segundos. Constraints adiadas foram verificadas entre migrações para permitir os ALTER TABLE subsequentes. Fingerprints calculados e comparados dentro do banco verificaram a preservação de identidade/apresentação/acesso dos sistemas, personagens e atributos, participações, carteiras, contas e contagens de salas/eventos. Nenhum fingerprint ou registro foi exportado. Os novos vínculos de progressão/ficha, modos de acesso e módulos foram conferidos após o commit.

Contagens antes/depois: 9 sistemas, 17 personagens, 14 participações, 11 salas e 0 eventos. As migrações efetuam os backfills previstos, incluindo versões de fichas/progressão e a atualização de estados/prazos de convites existentes.

Não reparar o histórico remoto para simular timestamps individuais nem executar cegamente `db push --include-all`: as fontes acima estão cobertas pelo registro reconciliado, e outros arquivos históricos foram substituídos por compatibilidades já instaladas. Esta reconciliação vale para o esquema legado inspecionado; instalações novas continuam usando a sequência histórica normal.

## Verificação

- Ensaio sobre cópia local do esquema anterior: 51 tabelas, 133 funções, 67 políticas e zero registros de aplicação copiados.
- Dados sintéticos comprovaram preservação de saldo/acesso, bloqueio de conta inativa, MFA opcional, exigência de segundo fator para conta que o habilitou e leitura autenticada.
- 37 testes SQL de gerenciamento (060–096) passaram sobre o esquema atualizado; quatro testes do gerador/mapa/reconciliação também passaram.
- Preflight real confirmou pgcrypto disponível e nenhuma ficha inválida. Postflight confirmou todos os personagens vinculados às versões de ficha e progressão, módulos válidos, acesso legado preservado e RPC de configurações bloqueada para anon.
- Vercel: o deploy `dpl_5P97N8k7r38Xi37K1jRgqpT4Vhgu`, commit `e6b8668`, foi novamente promovido. O alias `rpg-web-jet.vercel.app` foi conferido apontando para ele.
- Navegador autenticado: listagem de sistemas, resumo administrativo e configurações novas carregaram; quatro modalidades de acesso, convites, módulos, transferência e auditoria foram exibidos. Nenhum erro de console foi capturado nessa verificação. Não foram enviados convites, alterados acessos ou efetuadas transferências para testar a interface.

## Limites e operação

Os advisors continuam emitindo avisos para RPCs SECURITY DEFINER e proteção contra senhas vazadas, além de informações de tabelas com RLS sem políticas. As novas RPCs administrativas têm guards e testes de autorização; o aviso de SECURITY DEFINER sozinho não prova exposição indevida. Nenhum recurso pago foi ativado. [Referência dos advisors](https://supabase.com/docs/guides/database/database-linter).

Não houve exportação de registros, credenciais ou mensagens, nem backup completo. A cópia criptografada anterior contém apenas o esquema e não equivale a uma recuperação dos dados reais. Docker não foi usado. Os testes usaram PostgreSQL portátil e interfaces locais mínimas de Auth/Storage; a verificação no navegador complementou esse ensaio, sem exercitar todas as escritas possíveis em produção.
