# Lobby e mesas de voz

Sistemas somente de voz abrem o novo lobby ao selecionar um personagem. Sistemas híbridos mantêm o saguão de texto e oferecem o botão **Saguão de voz**. As mesas usam a mesma página do personagem com `?mode=voice&tableId=...`, permitindo voltar ao lobby pelo histórico e pelos controles da tela.

O lobby usa a capa e o ponto focal reais do sistema, com fade para o fundo, e o cabeçalho padrão. Ficha, loja e inventário abrem as ferramentas existentes. Não há mesas, participantes ou mensagens de demonstração na aplicação.

## Dependências

- `voice_tables`: estado da sessão e cenário, vinculados às salas existentes.
- `voice_table_tokens`: posição de cada personagem participante; excluída quando o personagem deixa a mesa.
- `system_lobby_messages`: chat geral do sistema independente de qualquer mesa.
- RPC `voice_lobby`: acesso por personagem ativo, criação por dono/moderador, listagem, entrada/saída, cenário/tokens e rolagens compartilhadas.
- API em `/api/v1/game-systems/:systemId/characters/:characterId/voice-lobby` e cliente tipado em `frontend/src/api.ts`.
- Nenhum pacote npm adicional.

As vagas reutilizam a admissão serializada das salas existentes. Donos/moderadores podem consultar uma mesa completa sem ocupar uma vaga; escrever e rolar dados continuam exigindo participação. Mesas encerradas permitem consulta por participantes autorizados e reabertura por gestores. A conversa por voz permanece em outro aplicativo.

O chat geral atualiza a cada oito segundos; mesas e mensagens atualizam a cada cinco segundos, suspendendo consultas quando a página fica oculta. O servidor gera os resultados dos dados e os salva na conversa da mesa. O cenário aceita as opções internas ou uma URL HTTPS de imagem. Não há envio de arquivos de cenário nesta versão.

Na implementação local da Fase 2.4, voltar à aba ou recuperar a rede solicita uma leitura imediata, sem reenviar ações. Os indicadores distinguem atualização confirmada, reconexão e ausência de rede. Falhas temporárias mantêm contexto e rascunho; ações ficam bloqueadas até nova leitura válida. Os resultados e limites estão em [Validação das sessões](room-session-validation.md). Essa implementação ainda não foi publicada.

## Migração e validação

Migração local: `supabase/migrations/20261203234709_voice_system_lobby.sql`; espelho em `database/migrations/052_voice_system_lobby.sql`.

Aplicada e validada em **rpg-security-staging** (`fdtdmvuetaebhwsulzop`), versão `20261203234709`. O teste `supabase/tests/053_voice_system_lobby.test.sql` passou 29 verificações e removeu todas as suas fixtures por rollback. As asserções geram exceção ao falhar, inclusive no executor SQL que só retorna o último resultado. O advisor não acrescentou alertas de segurança às duas classes de avisos intencionais já documentadas no rollout de segurança.

Produção (`rpg_db`) não recebeu esta migração: ainda faltam `private.active_user_id()` e `private.consume_write_quota(text)`, dependências das migrações de segurança cujo rollout permanece pendente em `docs/security-release-status.md`. Não aplicar este arquivo isoladamente no schema legado, nem copiar o bootstrap de homologação para produção.

Verificações locais: testes focados de API, lobby, cena e regressão do saguão de texto; typechecks de frontend/backend; build Next.js. O build exigiu execução fora do sandbox para gravar arquivos gerados em `.next`. O fluxo autenticado completo no navegador ainda não foi verificado nesta execução. Nenhum deploy, push ou publicação no Sites foi realizado.

## Reconciliação em 04/12/2026

A compatibilidade standalone de voz já consta nos dois históricos remotos. Seu SQL foi recuperado sem alterações na migração 053 e na cópia autoritativa Supabase; versões remotas distintas estão registradas no manifesto. Isso não significa que 052 ou o hardening geral foram aplicados em produção. A integração aditiva 054 foi validada somente com rollback: ver [validação da Fase 1](phase-1-security-validation.md).
