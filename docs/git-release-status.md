# Publicação pelo GitHub

05/12/2026. O usuário determinou que todas as alterações sejam commitadas no GitHub e consumidas pela integração Git da Vercel, sem upload direto de arquivos.

Uma tentativa de preview por upload direto havia sido iniciada antes dessa orientação. Foi cancelada em estado de build e não recebeu domínio de produção. Cancelar um deployment não é evidência de remoção imediata dos objetos já transferidos ao armazenamento interno do provedor. Não serão feitos novos uploads diretos.

Publicação autorizada diretamente na `main`, preservando as 111 exclusões staged aprovadas e excluindo ambientes, credenciais, artefatos locais e o inventário privado. A verificação de padrões de segredo nos candidatos não encontrou ocorrências; isso complementa o ignore e a revisão, sem constituir garantia absoluta de ausência de segredos.

O workflow de qualidade executa em pushes para `main`, `master` e `codex/**`. A Vercel deve publicar a aplicação a partir do commit remoto na `main` pela integração Git. Resultado de CI/build será verificado após o push.

Produção continua com gates de banco abertos: a inspeção atual confirmou ausência de readiness e identidade ativa do hardening. Backup/restauração isolada e reconciliação devem preceder a aplicação das migrações. A RPC de autenticação existente contém os campos `is_active`, `mfa_required` e `aal` usados pela aplicação. A publicação de código pela integração Git não executa SQL em produção; não representa conclusão do rollout de segurança do banco.
