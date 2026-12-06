# Saguão unificado

O personagem entra no mesmo saguão nos sistemas de texto, voz e híbridos. O cabeçalho apresenta capa, nome e descrição cadastrados, seguido dos atalhos do personagem. O cabeçalho global, o rodapé e o botão flutuante de mensagens pessoais continuam sendo os componentes existentes do layout.

## Localidades, arena e mesas

As localidades aparecem em grupos de quatro, priorizando os destaques definidos pelo owner. O painel **Ver todas** pesquisa todos os nomes sem diferenciar acentos. Arenas ficam separadas e abrem chats de combate. Mesas são identificadas como **Texto** ou **Voz**; as de texto informam como mestre o dono da sala, e as de voz preservam os participantes, vagas, fases e cenário existentes. O áudio continua fora do Bifrost.

O owner cria e organiza localidades na seção **Localidades** do gerenciamento do sistema, escolhendo tipo e destaque. O atalho de ajustes do saguão abre essa seção; o saguão mantém a lista e o acesso às conversas. Mesas continuam sendo criadas no saguão. A gestão de localidades reutiliza um personagem ativo do próprio owner, exigido pela API; caso não exista, apresenta acesso à página de personagens. Salas novas de texto ficam restritas ao owner por padrão; o formulário permite liberar explicitamente visualização, entrada e escrita aos membros. Permissões e vagas podem ser ajustadas na página de salas. Salas legadas começam como localidades, sem classificar nomes como “Arena” automaticamente. Mesas de voz não são incluídas no diretório de localidades.

O chat selecionado permanece montado ao ampliar/recolher e abrir ficha, inventário ou loja. As consultas de mensagens e permissões são renovadas a cada atualização do saguão (oito segundos); sem permissão de visualização, o painel esconde o histórico imediatamente a partir do estado atualizado do diretório. Rascunhos são separados por personagem/sala e não são apagados ao entrar em outra sala.

Ocultar **Loja** nas configurações oculta os atalhos tanto no saguão quanto na sessão de voz. As configurações são carregadas antes de liberar a página; se não puderem ser consultadas, a loja fica oculta. Ocultar **Chats** oculta o chat geral inicial; selecionar uma localidade ou mesa de texto ainda abre sua conversa. A apresentação nova usa a organização aprovada, preservando as opções de visibilidade e destaque, sem reproduzir a antiga disposição das seções.

## Missões

**Em preparação.** O usuário confirmou que os modelos serão cadastrados pelo owner e a validação será automática, mas pediu definir as condições depois. Sorteio, validação e concessão de recompensas não foram implementados nesta entrega.

## Banco e rollout

- Migração: `supabase/migrations/20261206004220_unified_system_lobby.sql`.
- Espelho: `database/migrations/056_unified_system_lobby.sql`.
- Teste transacional: `supabase/tests/055_unified_system_lobby.test.sql`.

A migração cria metadados privados de classificação e o RPC `system_lobby`, com validação de conta ativa, associação ao sistema e propriedade do personagem. O chat geral reutiliza `system_lobby_messages` e funciona também em sistemas somente de texto. A criação exige owner; nenhuma permissão de sala é ampliada ao reclassificar salas existentes.

Ela depende das tabelas e permissões de voz já instaladas. A preflight confirmou dois contratos: homologação possui `private.active_user_id` e `private.consume_transaction_quota`; produção possui os guards compatíveis `private.voice_lobby_user_id` e `private.voice_lobby_consume_quota`. Dois adaptadores privados do saguão reutilizam o contrato disponível, sem alterar sua autorização ou reproduzir as migrações antigas de segurança. A migração falha antes de criar objetos se nenhum contrato estiver disponível.

Aplicação autorizada pelo usuário e concluída em ambos os projetos:

- `rpg-security-staging` (`fdtdmvuetaebhwsulzop`): versão `20261206004158`.
- `rpg_db` (`yuapdmkyixmhuhkoscbl`), produção: versão `20261206004220`.

O arquivo local acompanha a versão de produção. A diferença do identificador em homologação está registrada aqui para evitar reaplicar a mesma migração. O conteúdo aplicado é idêntico nos dois ambientes. Nenhum push ou deploy de aplicação foi executado.

## Verificação

Testes focados de API, diretório, chat, eventos, ferramentas e voz; typechecks frontend/backend; build Next.js. O teste SQL transacional foi executado e aprovado tanto em homologação quanto em produção, com rollback de todas as fixtures. A consulta posterior confirmou zero contas de teste restantes, negação de acesso anônimo ao RPC e helper de identidade privado. O advisor de produção não acrescentou avisos WARN; a tabela privada sem grants diretos aparece como uma informação de RLS sem políticas, conforme a arquitetura por RPC.

Resultados desta execução: **45 testes frontend e 38 backend aprovados**, typechecks sem erros e build de produção concluído. A revisão independente identificou e permitiu corrigir permissões iniciais, atualização de acesso, isolamento de rascunhos e capacidade da mesa de voz.

Antes do merge solicitado, a suíte completa também passou: **351 testes backend e 273 frontend (624 no total)**. A navegação autenticada completa no navegador não foi verificada nesta execução.

Ao integrar os sete commits novos da `origin/main`, os contratos do saguão foram movidos para `packages/contracts`, mantendo a API por domínio, a renovação de sessão e a reconexão de chats da versão atual. Os ícones e o modo embutido da ficha foram conciliados. A migração foi incluída no mapa de integridade com o espelho canônico `056` e o teste SQL foi renumerado para `055`, sem alterar o SQL aplicado. Após a integração: **383 testes backend e 561 frontend (944 no total)** aprovados; contratos HTTP, mapa de migrações e build de produção validados.
