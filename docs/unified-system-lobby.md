# Saguão unificado

Todo sistema oferece Chat e Mesa conforme as permissões da conta. No painel, **Jogar** abre a escolha de personagem. **Continuar** verifica a última sessão. **Gerenciar** abre o Códice sem exigir personagem. O cabeçalho **Início** retorna ao painel.

## Localidades, arena e mesas

Ao abrir uma sala, o endereço recebe `chatId`. O botão **Chat geral** remove esse parâmetro. Voltar e Avançar recuperam a conversa sem repetir o deslocamento do personagem. O link mantém as permissões da sala.

Na ficha, em **Em jogo**, use **Ficha compacta** para consultar os atributos numéricos visíveis. Escolher um atributo nas ações filtra as rolagens disponíveis. Confira o custo e use **Executar** para realizar a ação. Volte à ficha completa para editar os campos permitidos.

As localidades aparecem em grupos de quatro, priorizando os destaques definidos pelo owner. O painel **Ver todas** pesquisa todos os nomes sem diferenciar acentos. Arenas ficam separadas e abrem chats de combate. Mesas são identificadas como **Texto** ou **Voz**; as de texto informam como mestre o dono da sala, e as de voz preservam os participantes, vagas, fases e cenário existentes. O áudio continua fora do Bifrost.

No Códice, abra **Sessão → Comunicação** para gerenciar chats, vagas e permissões. O link anterior `#localities` continua válido. **Preparação → Mundo** reúne o bestiário e o mapa quando disponíveis. O atalho **Editar mapa** também fica na organização dos chats. Operadores restritos a salas continuam vendo apenas Chat. A criação de mesas permanece no saguão.

O chat selecionado permanece montado ao ampliar/recolher e abrir ficha, inventário ou loja. As consultas de mensagens e permissões são renovadas a cada atualização do saguão (oito segundos); sem permissão de visualização, o painel esconde o histórico imediatamente a partir do estado atualizado do diretório. Rascunhos são separados por personagem/sala e não são apagados ao entrar em outra sala.

Ocultar **Loja** nas configurações oculta os atalhos tanto no saguão quanto na sessão de voz. As configurações são carregadas antes de liberar a página; se não puderem ser consultadas, a loja fica oculta. Ocultar **Chats** oculta o chat geral inicial; selecionar uma localidade ou mesa de texto ainda abre sua conversa. A apresentação nova usa a organização aprovada, preservando as opções de visibilidade e destaque, sem reproduzir a antiga disposição das seções.

## Missões

Com o módulo habilitado, **Missões** abre a mesma lista no saguão e na ficha. Para configurar, use **Sessão → Campanha → Missões** no Códice. Recompensas diárias continuam separadas.

## Outros destinos no Códice

- **Preparação → Economia** reúne moedas, catálogo, ofertas, saldos e lojas.
- **Gestão → Pessoas** reúne membros, pedidos de entrada e convites.
- **Preparação → Regras** reúne progressão e experiência.
- A busca aceita nomes anteriores, como Jogo e Loja. Links diretos como `#game/currencies`, `#community/requests` e `#settings/invites` continuam válidos.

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
