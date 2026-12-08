# Gerenciamento — diagnóstico e proposta da Fase 4

## Restrição financeira — custo zero

Requisito explícito do usuário: o sistema não deve ter nenhum custo financeiro. Não introduzir serviços pagos, assinaturas, APIs tarifadas, upgrades automáticos ou recursos que gerem cobrança por uso. Toda solução de hospedagem, banco, armazenamento e demais integrações deve ser compatível com operação sem cobrança; quando houver limite gratuito, respeitá-lo sem contratar excedentes automaticamente. Uma dependência de recurso pago exige substituir a solução e reapresentar o planejamento, sem contratação.

Esta regra não certifica o faturamento das contas de infraestrutura já existentes, que não foi auditado nesta alteração.


Data: 07/12/2026. Continuidade autorizada pelo usuário (“siga e corrija as falhas no css”). A correção CSS foi concluída: 640/640 testes frontend e oito larguras verificadas no Chromium. Plano e políticas aprovados pelo usuário em 07/12/2026 (“sim”); implementação autorizada e iniciada.

## Objetivo e abordagem

Transformar Eventos em agenda administrativa e Comunidade em ferramentas da campanha. Reutilizar a aplicação, contratos, notificações, localidades, inventário, carteira, XP e proteção de rascunhos existentes. Executar sequencialmente agenda → participação/recorrência → recompensas → comunidade em três etapas; um aceite para o plano da fase, sem novas confirmações rotineiras entre tarefas.

A alternativa de iniciar somente pelo mural oferece resultado editorial mais cedo, mas adia a parte de agenda solicitada. A recomendação é começar pelos eventos: seu ciclo de vida e histórico também servirão às presenças, recompensas e registros narrativos.

## Diagnóstico confirmado no código

| Área | Implementação atual | Lacuna e reaproveitamento |
| --- | --- | --- |
| Eventos | `SystemEventsCard`, módulo backend `system-events`, contratos e tabela `game_system_events`; cadastro, edição, exclusão e início por `started_at` | Não há agenda mensal/semanal, status completo, recorrência, RSVP, capacidade, localidade ou presença validada. Reutilizar IDs, datas e apresentação compacta do saguão. |
| Escritas de eventos | Repositório grava a tabela diretamente sob RLS | Novos limites, revisão e efeitos precisam de RPC transacional; caminhos legados não poderão ignorar as novas regras. |
| Datas | Instantes com offset; formulário/apresentação usam fuso do navegador | Falta fuso IANA explícito por evento e política para recorrência em transições de horário. |
| Administração | `manageSettings` permite Owner/Admin; Mod mantém privilégios locais já delimitados | Preservar a separação; não criar novos cargos ou ampliar automaticamente o Mod. |
| Visão geral | RPC administrativa agrega a linha inteira do evento e valida `systemEventSchema` estrito | Alterar schema/tabela exige alinhar também overview, saguão, estatísticas e tipos HTTP, evitando falhas por campos extras. |
| Notificações | Caixa persistente por usuário; renderizadores de cargo e anúncio | Reutilizar a infraestrutura e acrescentar payloads tipados/deduplicação para eventos; nada de e-mail/push nesta fase. |
| Recompensas | Carteira, inventário e ledger de XP; progressão por versão | RSVP ainda não prova presença. O helper de XP recebe personagem/fonte/chave e lê o valor da fonte; não aceita um valor arbitrário por chamada. Planejar snapshot sem alterar fonte global nem regra vinculada. |
| Comunidade | Seção reservada na administração | Faltam mural/regras, enquetes, sugestões, entrada e diário. Criar módulos do sistema, preservando isolamento e rascunhos. |
| Entrada | Convites existentes com aprovação do Owner; acesso público/senha já implementado | Pedidos espontâneos não são a mesma coisa que convites. Reutilizar as verificações de admissão e evitar dois caminhos que reativem usuários sancionados ou concedam cargos. |

## Políticas propostas para aprovação

1. **Eventos antigos:** preservar IDs, instantes e `started_at`. Sem início registrado, permanecem programados; com início, em andamento. Não inferir presença, finalização ou recompensa apenas porque a data passou. Mostrar atraso de agenda quando aplicável.
2. **Ciclo de vida:** programado → em andamento → finalizado; cancelamento preserva histórico e inscrições. Exclusão física somente sem histórico/vínculos. Ações usam revisão esperada; restauração/alteração não desfaz recompensa já registrada.
3. **Fuso e recorrência:** fuso IANA explícito, mantendo os instantes dos eventos antigos. Séries diárias/semanais/mensais finitas, até 52 ocorrências em até 12 meses, com prévia antes de criar. Dia mensal inexistente é pulado; horário local inexistente/ambíguo exige escolha explícita, sem ajuste silencioso. Editar ocorrência ou futuras exige delimitação clara e preserva ocorrências iniciadas/passadas.
4. **Participação:** confirmação opcional por evento. Quando habilitada, capacidade de 1–500 (padrão inicial 20); uma inscrição por usuário e ocorrência, vinculada a um personagem ativo do mesmo sistema. Troca de personagem/cancelamento só antes do início. RSVP não abre a localidade, não altera ocupação atual e não concede recompensa.
5. **Presença e recompensas:** Owner/Admin valida presença e finaliza. Item, moeda e/ou XP são opcionais; plano e nomes são congelados em snapshot ao iniciar. XP usa fonte existente habilitada, com helper privado que respeita o snapshot e o ledger. Fonte desabilitada/sanção ou falha de limite impede concessão, com mensagem e sem crédito parcial. Uma concessão por personagem/ocorrência; repetir ou concorrer não duplica efeitos. Nenhuma progressão antiga é convertida.
6. **Localidades:** vínculo opcional e do mesmo sistema; conferir existência, arquivo e restrições. Vínculo não significa reserva exclusiva nem autorização para entrar em uma sala.
7. **Notificações:** internas ao aplicativo para publicação/reagendamento, início, cancelamento e decisões de participação. Deduplicadas por destinatário, ação, evento e revisão. Lembretes agendados, e-mail e push ficam fora desta proposta.
8. **Mural, regras e narrativa:** Owner/Admin publica/fixa/arquiva; membros ativos leem. Texto seguro, rascunho separado, revisão e histórico. Diário/acontecimentos reutilizam publicação, com referências opcionais a evento/localidade do mesmo sistema. Sem feed social, curtidas ou novo chat.
9. **Enquetes/sugestões:** uma escolha por usuário ativo, alterável enquanto aberta; opções bloqueadas após abertura; resultados agregados após encerramento, sem expor identidade dos votantes. Sugestões ficam vinculadas ao autor; administração acompanha status/resposta e histórico.
10. **Entrada:** usuário externo pode solicitar acesso com quota e uma solicitação pendente por sistema. Apenas Owner/Admin decide; aprovação cria somente participação `user`, por caminho único auditado. Nunca elevar cargo, reativar sancionado ou contornar outra restrição automaticamente. Modalidades de privacidade da Fase 5 não são alteradas.

Os limites e escolhas acima são propostas explícitas, não requisitos presumidos nem código já implementado.

## Arquivos e serviços afetados

- Frontend: `features/system-events/`, nova `features/system-community/`, `system-management-page.tsx`, seção de overview, `character-home`, `lobby-stats`, `notification-center`, APIs de eventos/comunidade e testes.
- Backend: ampliar `modules/system-events/`, criar `modules/system-community/`, registrar rotas e alinhar o contrato de overview/entrada. Reutilizar autenticação, limites de requisição e mensagens sanitizadas.
- Contratos: `system-events.ts`, novos contratos de comunidade/participação, correspondentes HTTP, tipos gerados e consumidores.
- Banco: novas migrações **propostas** 065–070, com espelhos e migration-map; nenhuma alteração nos arquivos históricos. Eventos/series/inscrições/histórico/concessões, publicações/revisões, enquetes/votos/sugestões e solicitações de entrada. FKs e unicidade por sistema, RLS e escritas por RPC.
- Serviços existentes: notificações, membros/convites, localidades, carteira, inventário e XP. Sem novo provedor, framework ou serviço externo previsto.

## Riscos e validação

- Fusos/horários duplicados: casos de transição, limites de série, prévia determinística e comparação servidor/cliente.
- Última vaga: duas conexões reais, uma confirmação; redução de capacidade abaixo das inscrições é rejeitada.
- Finalização/recompensa concorrente: uma concessão; injetar falha após carteira/XP e provar rollback de todos os efeitos.
- Compatibilidade: ensaiar upgrade com eventos/personagens anteriores; overview e saguão continuam funcionando; caminhos legados não burlam revisão ou preservação de histórico.
- Isolamento: Owner/Admin/Mod/User, visitante, anonimato, suspensão/remoção, IDs de outro sistema, quotas e votos de terceiros; nenhuma identidade de voto exposta por leitura direta.
- Conteúdo: escape de texto, limites e referências válidas; troca de sistema e respostas tardias não sobrescrevem rascunhos.
- UI: 360/768/1440 px, calendário por teclado, lista alternativa, vazio/erro/conflito, navegação e o carregamento oficial.
- Infraestrutura: PostgreSQL portátil local já validado, sem Docker; staging somente com overlays/rollback e postflight. Sem produção, commits, merges ou deploys.

O detalhamento de tarefas e verificações está em [plano técnico proposto](superpowers/plans/2026-12-07-system-management-phase-4.md). Implementação aprovada pelo usuário em 07/12/2026, como exige o pedido original: **“7. Aguardar aprovação. 8. Implementar.”**
