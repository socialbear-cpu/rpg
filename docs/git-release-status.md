# Publicação pelo GitHub

05/12/2026. O usuário determinou que todas as alterações sejam commitadas no GitHub e consumidas pela integração Git da Vercel, sem upload direto de arquivos.

Uma tentativa de preview por upload direto havia sido iniciada antes dessa orientação. Foi cancelada em estado de build e não recebeu domínio de produção. Cancelar um deployment não é evidência de remoção imediata dos objetos já transferidos ao armazenamento interno do provedor. Não serão feitos novos uploads diretos.

Publicação autorizada diretamente na `main`, preservando as 111 exclusões staged aprovadas e excluindo ambientes, credenciais, artefatos locais e o inventário privado. A verificação de padrões de segredo nos candidatos não encontrou ocorrências; isso complementa o ignore e a revisão, sem constituir garantia absoluta de ausência de segredos.

O workflow de qualidade executa em pushes para `main`, `master` e `codex/**`. A Vercel deve publicar a aplicação a partir do commit remoto na `main` pela integração Git. Resultado de CI/build será verificado após o push.

Produção continua com gates de banco abertos: a inspeção atual confirmou ausência de readiness e identidade ativa do hardening. Backup/restauração isolada e reconciliação devem preceder a aplicação das migrações. A RPC de autenticação existente contém os campos `is_active`, `mfa_required` e `aal` usados pela aplicação. A publicação de código pela integração Git não executa SQL em produção; não representa conclusão do rollout de segurança do banco.

## Verificação após o push

O commit `eb33294531c8b9907e5dcdd77f789765c6503638` chegou integralmente à `main` (427 arquivos alterados, sem alterações locais restantes). A Vercel criou o deployment `dpl_FnZqBjWqyhgLtGX5xE8bgFxupyBz` com `source: git`, estado `READY`, ambiente de produção e aliases principais atribuídos. A página inicial respondeu HTTP 200 e `/healthz` respondeu HTTP 200 com `status: ok`. `/readyz` respondeu HTTP 503; a dependência de readiness do banco permanece pendente.

A primeira execução do CI (`47523728100`) passou instalação, contratos e typecheck, mas falhou em um dos 535 testes frontend: a fixture de horário assumia o fuso UTC-3, enquanto o runner usa UTC. O caso foi reproduzido localmente em UTC e corrigido para construir horários locais, conforme o comportamento do formatador. Os oito testes do arquivo passaram em UTC e `America/Sao_Paulo`. O pipeline completo precisa executar novamente após a publicação dessa correção.

A tentativa direta cancelada `dpl_4BkdXrRrhbXAm393PjSb9MQUH2hF` foi excluída pelo painel com autorização do usuário. A consulta posterior retornou HTTP 404. O painel informou recuperação por um dia antes da exclusão definitiva; isso não demonstra expurgo imediato dos objetos internos do provedor.
