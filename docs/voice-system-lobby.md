# Lobby e mesas de voz

Todo sistema abre o saguão com Chat e Mesa ao selecionar um personagem. O botão **Abrir saguão de voz** leva à lista de mesas, e **Voltar ao sistema** retorna ao saguão principal. As mesas usam a mesma página do personagem com `?mode=voice&tableId=...`, permitindo voltar ao lobby pelo histórico e pelos controles da tela.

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

## Migração e validação

Migração local: `supabase/migrations/20261203234709_voice_system_lobby.sql`; espelho em `database/migrations/052_voice_system_lobby.sql`.

Aplicada e validada em **rpg-security-staging** (`fdtdmvuetaebhwsulzop`), versão `20261203234709`. O teste `supabase/tests/053_voice_system_lobby.test.sql` passou 29 verificações e removeu todas as suas fixtures por rollback. As asserções geram exceção ao falhar, inclusive no executor SQL que só retorna o último resultado. O advisor não acrescentou alertas de segurança às duas classes de avisos intencionais já documentadas no rollout de segurança.

Correção posterior: produção (`rpg_db`) recebeu a migração autônoma `053_voice_lobby_legacy_compatibility.sql`, que instala o lobby com helpers privados próprios, sem depender de `private.active_user_id()` ou `private.consume_write_quota(text)`. O lobby foi verificado na sessão de navegador do usuário em produção. O rollout global de segurança continua pendente. Não reaplicar 052 isoladamente em produção nem copiar o bootstrap de homologação; os objetos do lobby já foram instalados por 053 e o histórico deve ser reconciliado antes de uma atualização global. Veja `docs/voice-lobby-production-repair.md`.

Verificações locais da implementação: testes focados de API, lobby, cena e regressão do saguão de texto; typechecks de frontend/backend; build Next.js. O build exigiu execução fora do sandbox para gravar arquivos gerados em `.next`. Após a correção de compatibilidade, o lobby carregou na sessão autenticada do navegador do usuário em produção; o fluxo completo de jogo no navegador não foi revalidado. Nenhum deploy da aplicação, push ou publicação no Sites foi realizado por esta implementação/correção.

## Responsividade da mesa

O problema dos campos foi reproduzido no navegador de produção: os inputs dos dados mediam 71,5 px, com apenas 42 px internos, e o mapa aberto chegava a 741 px de altura, esticando a coluna de conversa para 1.262 px. A correção amplia a lateral dos dados e seus inputs, limita a altura do mapa ao viewport, separa a rolagem das mensagens e organiza cenário/estado/imagem em uma grade própria. Abaixo de 1.100 px o chat vai para a linha seguinte; abaixo de 760 px as áreas empilham.

Na prévia local com os componentes React reais e dados de teste, as larguras 320, 375, 768, 1024 e 1600 px apresentaram zero excesso horizontal e zero campos fora da largura visível, incluindo o modificador `-100`. Os 14 testes focados dos componentes e o compilador TypeScript passaram.

Publicado em produção a pedido do usuário em 3 de dezembro de 2026 (America/Sao_Paulo): deployment `dpl_43rQxG8gpALA6rpZJQoXFVeP8NJR`, estado READY, domínio https://rpg-web-jet.vercel.app. O pacote usa a versão de produção `31118111e0219b13e8e8af310b6447fd846ecf61`, substituindo somente `voice-lobby.css` e `voice-table-view.tsx` pelos ajustes responsivos. Build concluído e `/healthz` respondeu 200. `/readyz` respondeu 503 tanto na versão anterior quanto na nova; a falha preexistente não foi alterada neste deploy. O navegador exibiu a tela de login após recarregar, impedindo a revalidação visual autenticada da mesa. Nenhum push Git ou publicação no Sites foi necessário.
