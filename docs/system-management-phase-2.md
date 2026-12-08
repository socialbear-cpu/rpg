# Gerenciamento — Fase 2

Planejamento aprovado na conversa de 2026-12-07. Continuação do worktree codex/management-phase-1; preservar a entrega não commitada da Fase 1. Sem commits, merges, deploy ou alterações persistentes em banco remoto. Docker proibido. Ensaios em staging somente com rollback.

## Entregas

- [x] 2A: contratos e endpoints administrativos paginados; estado de membros e histórico por sistema.
- [x] 2B: visão geral com contagens, agenda, atividades, pendências, atalhos e prévia; identidade separada.
- [x] 2C: diretório e criação unificados de localidades/arenas/mesas de texto/voz, filtros e ordenação acessível.
- [x] 2D: editor com identidade, imagem, acesso, visibilidade e participantes; arquivamento; excluir somente sem histórico/vínculos destrutivos.
- [x] 2E: diretório de pessoas, busca usuário/personagem, cargos atuais, suspensão/remoção/reativação e histórico.
- [x] Verificação de tipos, contratos, testes, build, navegador, SQL transacional e revisão independente.

## Regras aprovadas

Suspensão e remoção preservam personagens/inventários/histórico, bloqueiam participação inclusive em sistemas públicos e não revogam direitos administrativos globais. Owner protegido. Owner/Mod/User preservados; desenho de Administrador/Mestre/cargos personalizados não concede novos privilégios nesta fase. Admin global sem Owner não ganha poderes sobre localidades; Mod mantém apenas configuração de acesso. Imagens privadas não vão para o bucket público de capas.

## Interface entre tarefas

Fonte: packages/contracts/src/http/system-administration.ts. RPC nova public.system_administration(p_action text,p_system uuid,p_resource uuid default null,p_payload jsonb default '{}') retorna {status:'ok',data:...} ou {status:'forbidden'|'not_found'|'invalid_input'|'conflict',error?:string}.

| Ação | Recurso/payload | data |
| --- | --- | --- |
| overview | sistema | AdministrativeOverview |
| members | AdministrativeListQuery | AdministrativeMemberPage |
| activity | p_resource opcional user_id | AdministrativeActivityPage |
| locations | AdministrativeListQuery | AdministrativeLocationPage |
| location | p_resource room_id | AdministrativeLocationDetail |
| save_location | p_resource null criar/UUID editar; AdministrativeLocationInput | AdministrativeMutation |
| reorder_locations | {ids:UUID[]} ordem completa das localidades; sem filtros ativos | AdministrativeMutation |
| archive_location / restore_location / delete_location | p_resource room_id | AdministrativeMutation |
| remove_participant | p_resource room_id; {user_id:UUID} | AdministrativeMutation |
| set_member_status | p_resource user_id; {status:MemberStatus} | AdministrativeMutation |
| set_member_role | p_resource user_id; {role:'mod'|'user'} | AdministrativeMutation |
| image | p_resource room_id | {image_path:string|null} após checar acesso de leitura |

REST (backend): prefixo /api/v1/owner/game-systems/:systemId/administration, GET /overview, /members, /activity?user_id, /locations, /locations/:roomId; POST /locations; PUT /locations/:roomId; PUT /locations/order; POST /locations/:roomId/:action (archive,restore,delete); POST /locations/:roomId/participants/remove; PUT /members/:userId/status e /role. GET /api/v1/game-systems/:systemId/localities/:roomId/image -> {url:string|null}, assinado por prazo curto. Upload usa REST Storage autenticado existente, bucket privado system-locality-images, caminho systemId/roomId/uuid.ext, somente Owner; backend salva referência validada.

## Responsabilidades paralelas

- Banco: migração nova e testes SQL; gates de participação em funções/policies, sem Docker nem execução remota. Nenhuma edição frontend/backend/contratos.
- Backend: schemas e endpoints novos, documentação de resposta, testes HTTP. Nenhuma edição de SQL/frontend.
- Principal: tipos HTTP, cliente API, UI, integração, geração de contratos, execução SQL com rollback e relatório.

## Verificação

Vitest focado por domínio. Testes de autorização diretos e SQL para sistema público, Owner protegido, isolamento, RLS/RPC, histórico, deleção restrita e imagens. Playwright: overview, filtros, rascunhos, editor, moderação, ordenação por teclado e layouts a 360/768/1440 px. Baseline conhecido: 2 expectativas CSS antigas em character-home-layout.test.ts falham também na base; não ocultar nem alterar saguão para satisfazê-las.

## Progresso e decisões

- Fase 2 aprovada pelo usuário. Mesmos direitos atuais como ponto inicial.
- Endpoints e SQL podem ser construídos independentemente após fixar o contrato acima; integração e ensaio remotos ficam com o principal.

## Entrega e revisão

Código concluído no worktree isolado, sem commits ou publicação. A revisão independente encontrou permissões administrativas excessivas para Mod, reabertura de voz arquivada, expiração de trocas com contraparte suspensa, divergência de capacidade, presença/convites legados e auditoria de cargo inconsistente. Os caminhos foram corrigidos e cobertos por regressões. O principal conferiu os arquivos e integrou as correções após a revisão.

A edição de imagem reconcilia uma resposta perdida com uma nova consulta autorizada antes de apagar o objeto enviado. Um arquivo de resultado desconhecido permanece disponível para nova tentativa. A criação com imagem fecha após concluir, e uma falha parcial conserva o ID criado para evitar duplicação. A confirmação administrativa bloqueia os campos até cancelar ou concluir. Uma nova busca durante uma mutação de pessoa não invalida o sucesso da operação nem permite repetir a confirmação.

A ordem persiste no banco e é usada nos diretórios de texto, voz e localidades. O arquivamento administrativo usa marca própria e preserva o estado de sessão de voz: restaurar uma mesa encerrada mantém a sessão encerrada, que pode ser reaberta pelo fluxo de jogo existente. Arquivar remove a mesa da listagem de voz e impede reativação pelo configurador legado.

## Permissões atuais e desenho de evolução

| Perfil | Entrega atual | Evolução a aprovar antes de implementar |
| --- | --- | --- |
| Owner | Identidade, localidades, permissões, pessoas e histórico; cargo protegido | Transferência com confirmação específica e auditoria |
| Administrador global | Gestão global existente e pessoas; sem poderes de localidade por ser Admin | Manter separado de qualquer cargo local |
| Administrador do sistema | Nenhum novo cargo concedido | Capacidades locais explícitas, concedidas e revogadas por Owner |
| Mestre | Sem novo privilégio automático | Capacidades limitadas à mesa/evento atribuídos |
| Mod | Diretório/detalhe de salas e configuração de acesso; sem moderação de membros ou histórico | Permissões adicionais somente por desenho e aprovação próprios |
| User/Jogador | Participação condicionada a vínculo ativo e regras de acesso | Preservar o comportamento atual na migração |
| Personalizado | Sem implementação nesta fase | Conjunto de capacidades permitido, sem wildcard, negar por padrão e sem editar Owner |

Uma evolução de cargos deve migrar Owner/Mod/User para conjuntos equivalentes sem aumento implícito de privilégios; validar no backend/RPC/RLS e nos consumidores. Exceções individuais de acesso já prevalecem sobre regras do cargo. Suspensão/remoção pertencem ao sistema, preservam dados e bloqueiam participação; direitos de administração global continuam separados. A mudança não altera users.is_active.

## Evidências finais

- Backend: 394/394 testes passaram.
- Frontend: 620/622 passaram. As duas falhas são as expectativas CSS preexistentes de character-home-layout.test.ts, já reproduzidas na base durante a Fase 1; não foram ocultadas nem corrigidas fora de escopo.
- Navegador Chromium: 12/12 cenários passaram, incluindo os sete da Fase 1 e os cinco novos; layouts 360/768/1440 px e capturas de visão geral/dialog.
- Typecheck backend/frontend e build Next.js passaram; build executado pelo servidor de aceitação Playwright.
- Contratos: 117 tipos HTTP verificados; cliente usa imports de contratos somente de tipo.
- Integridade: 67 migrações canônicas/70 Supabase, espelhos conferidos; migration-map e whitespace verificados.
- SQL 059: ensaio em rpg-security-staging, sempre BEGIN/ROLLBACK, com assertions e rejeições RLS para Owner/Mod/User/Admin, sistema público, isolamento, histórico, exclusão, imagens e caminhos legados. Regressões 055, 058 e 040 pgTAP também passaram com os overlays 058/059. O runner pgTAP verifica todas as linhas e falha em not ok antes do rollback.
- Postflight staging: RPC/tabela de auditoria/coluna de status/bucket novos ausentes; zero usuários/sistemas de fixture F2 e zero entradas das duas migrações no histórico remoto.
- Checkout principal limpo. Produção não acessada; sem Docker, commit, merge ou deploy.

## Limites e próximo aceite

As migrações 058/059 continuam locais e precisarão de uma etapa própria de aplicação antes de usar a funcionalidade em ambiente real. URLs privadas têm validade de 60 segundos e renovação no cliente; uma URL já emitida pode valer até expirar após revogação. A prévia mostra os dados de apresentação atuais, sem impersonar um visitante. O suporte alternativo de navegação fora do Chromium continua a pendência registrada na Fase 1.

Aceite da Fase 2 recebido do usuário em 2026-12-07 (“aceito”). A Fase 3 permanece sem implementação; seu diagnóstico e planejamento têm aprovação própria antes de qualquer alteração funcional.
