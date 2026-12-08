# Bifrost RPG — Fase 5: configurações avançadas

Data: 07/12/2026. Status: desenho aprovado pelo usuário (“Aprovado”); implementação autorizada.

## Objetivo e restrições

Evoluir acesso, modularidade, auditoria e operações críticas sem perder dados ou contornar as autorizações existentes. A autorização “ok, siga para fase 5” encerra a espera da Fase 4 e autoriza este diagnóstico/proposta; a implementação segue a aprovação da proposta prevista no pedido original. Execução inline no worktree codex/management-phase-1, preservando as Fases 1–4 não commitadas.

Custo financeiro zero: sem novos serviços pagos, assinaturas, APIs tarifadas, upgrades ou excedentes automáticos. Não introduzir serviços externos de flags, auditoria, backup ou envio de convites. Notificações internas e e-mail de confirmação já existente são reutilizados. Não foi auditado o faturamento da infraestrutura existente e não se presume gratuidade ilimitada. Sem Docker, commits, merges, deploy, produção ou alteração persistente remota.

## Diagnóstico no código

| Requisito | Existe | Falta nesta fase |
| --- | --- | --- |
| Público/senha | is_public e hash privado; tentativa de senha limitada; editor e RPC legados | Política única de quatro modos, revisão e compatibilidade |
| Convites | rpg_invitations, aprovação do responsável, destinatário, aceite/cancelamento e fluxo social | Validade, revogação administrativa por sistema e listagem paginada |
| Aprovação | system_admission_requests da Fase 4; quota, revisão, User, auditoria e reconciliação | Fazer o modo de acesso controlar pedidos/entradas sem bypass por personagem ou RPC antiga |
| Módulos | Funcionalidades separadas por domínio; configurações pontuais como daily_login_enabled | Matriz de dependências e bloqueio comum no banco, RPCs, leituras e interface |
| Auditoria | private.system_administration_events e históricos próprios de cada domínio | Diferenças relevantes sanitizadas e consulta administrativa filtrada/paginada |
| Transferência | request/accept/cancel e confirmação recente de e-mail em conta | Expor o mesmo fluxo nas configurações do sistema, revalidando titular/destinatário e sanções |
| Zona de perigo | Desativar/reativar e excluir com nome digitado + link por e-mail | Separação visual e consequências explícitas, sem enfraquecer confirmação |
| Exportação/backup/restauração | Não localizei recurso administrativo por sistema | Plano operacional e critérios de segurança; item 5.4 pede planejar, sem autorizar restore automático |

Arquivos de base: database/migrations/020–022,035,036,041,059,060–070; backend/src/modules/{game-systems,social,account,system-administration,system-community}; frontend/src/features/system-management/sections/management-settings-section.tsx; frontend/src/features/account/account-settings-page.tsx; packages/contracts/src/{game-systems,social,system-administration}.ts.

Há documentação antiga intitulada “Fase 5” referente a outro plano de interface (subseções 5.1–5.8). Ela não define esta Fase 5 de gerenciamento (subseções 5.1–5.5); manter os históricos separados.

## Abordagem proposta

Reutilizar as tabelas, autenticação, RPCs, papéis e componentes atuais. Não há motivo para substituir a arquitetura: isso duplicaria autorização, históricos e infraestrutura. Ocultar apenas componentes não atende ao bloqueio de API; criar plataforma de plugins ou serviço externo de flags também não se justifica. A proposta usa configuração tipada por sistema e verificações nos limites existentes de cada domínio.

As decisões abaixo foram apresentadas na proposta e aprovadas pelo usuário.

## 1. Privacidade e acesso

Adicionar access_mode com public/password/invite_only/approval e revisão otimista de configurações. Migrar sistemas atuais public→public e privados→password, preservando membros, personagens, senhas e sanções. Relaxar a constraint antiga “privado sempre exige hash” somente para os dois novos modos; hash nunca retorna ao cliente. Ao sair de password, apagar o hash por segurança; voltar a password exige configurar nova senha.

| Modo | Descoberta por usuário autenticado externo | Ingresso novo |
| --- | --- | --- |
| Público | Metadados atuais do catálogo | Caminho público existente; participação somente User |
| Senha | Metadados e indicação de senha | Senha válida com limite de tentativas existente |
| Convite | Apenas membro, destinatário de convite válido ou Admin | Convite nominal aprovado pelo responsável e aceito pelo destinatário |
| Aprovação | Metadados e ação de solicitar | Pedido e decisão Owner/Admin |

Leitura de metadados não concede acesso a conversas, dados pessoais ou administração. Membros ativos existentes mantêm acesso após trocar o modo. Sistemas desativados e membros suspensos/removidos continuam bloqueados; Admin mantém somente suas capacidades administrativas já existentes.

Convites aprovados pelo Owner/Admin são uma admissão explícita e podem ser aceitos em qualquer modo; sugestões de convite por membros continuam exigindo aprovação do responsável. Preservar a regra social atual de amizade, sem criar links públicos, tokens compartilháveis ou envio externo de e-mail. Convite de sala não concede permissão adicional de ver/entrar/escrever: manter checagens atuais.

Proposta de validade: novos convites vencem em 7 dias por padrão, editáveis entre 1 hora e 30 dias antes do aceite. Convites já aceitos permanecem aceitos; pendentes antigos recebem 7 dias a partir da migração, explicitados no upgrade. Expiração é conferida no aceite e na leitura, sem cron. Revogação só afeta convite pendente; não expulsa membro já admitido. Owner/Admin lista por status/destinatário, revoga e pode reenviar criando novo registro; ajustar unicidade atual para permitir novo convite depois de expiração/revogação sem duplicar convites válidos.

Novos pedidos são oferecidos somente em approval. Pedidos pendentes anteriores à migração são preservados e continuam decidíveis como admissão explícita administrativa; não gerar aprovação automática. Depois da migração, trocar de approval para outro modo apresenta a quantidade de pendências e exige confirmar seu cancelamento auditado com motivo “modo de acesso alterado”, sem manter quotas presas. Não alterar limites 3/sistema/24h,10 totais/24h,5 pendentes.

Uma mesma política privada deverá ser usada por join_game_system_with_password, aceite de convite, decisão de pedido e criação direta de personagem/membership. Separar ver metadados de poder criar personagem. INSERT direto na Data API não pode produzir ingresso em invite_only/approval. Atualização legada de is_public não poderá trocar silenciosamente um modo avançado: devolver conflito e orientar o editor atualizado. Troca de modo, aceite/revogação, admissão e sanção serializam no sistema; revisar primeiro a ordem dos locks legados de convites/transferências, hoje nem todos começam pelo sistema.

## 2. Modularidade

Novos sistemas e sistemas migrados começam com os módulos atualmente disponíveis habilitados; manter os habilitadores específicos existentes (por exemplo, agenda de recompensa ainda precisa de ativação própria). Um módulo habilitado não publica rascunhos nem cria regras/itens automaticamente. Reativar conserva dados e configurações sem pagamentos retroativos.

| Módulo | Proposta e dependências |
| --- | --- |
| Localidades | Essencial, sempre ativo: é o espaço de jogo em texto/voz. Organizar salas e restringir sala individual continua possível |
| Inventário | Opcional; necessário para Loja e Trocas, e para recompensas configuradas com item |
| Economia | Opcional; necessária para Loja, Trocas com moeda e recompensas monetárias |
| Loja | Opcional; exige Inventário + Economia, conforme compra atual |
| Trocas | Opcional; exige Inventário, e Economia se houver moeda na oferta |
| Experiência/Progressão | Um controle conjunto nesta fase; preservar versões e regras atuais, evitando semântica nova de nível com XP desligado |
| Recompensas diárias | Opcional; exige dependências dos prêmios efetivamente configurados: Inventário/ Economia/Experiência |
| Eventos | Opcional; seus planos de recompensa exigem as dependências dos prêmios efetivos |
| Comunidade | Opcional; mural/regras/diário/enquetes/sugestões. Pedidos de ingresso são acesso essencial e independem deste módulo |

Contas, autenticação, papéis, sanções, personagens/ficha, leitura administrativa dos dados preservados, auditoria, acesso e zona de perigo não podem ser desligados. Não haverá interruptor independente de Progressão até existir política distinta de XP aprovada.

A mudança apresenta prévia com módulos dependentes e bloqueios, sem desligamento em cascata silencioso. Salvar uma combinação inválida retorna conflict com motivos e não altera nada. O usuário pode selecionar explicitamente um conjunto válido. Operações de configuração exigem revisão; verificações efetivas no servidor usam a configuração atual, não cache de interface/JWT.

Antes de desligar Trocas ou suas dependências, exigir que ofertas pendentes sejam canceladas/recusadas/concluídas; antes de desligar Eventos ou dependências de seus prêmios congelados, exigir finalizar/cancelar eventos em andamento. A prévia mostra contagens reais e os caminhos de resolução. Não cancelar operações financeiras ou editar snapshots automaticamente. Configurações de prêmios programados/diários que dependam de um módulo impedem desligá-lo enquanto o módulo consumidor continuar ativo; editar o plano ou desligar explicitamente o consumidor primeiro.

Quando desligado, ocultar ferramentas do jogador e recusar novas operações de domínio por HTTP/RPC/REST direto; não apagar dados nem invalidar histórico. Owner/Admin conserva leitura administrativa para inspeção/configuração e reativação, sem executar operações financeiras sob exceção de Admin. Cancelamentos/recusas de pendências permanecem permitidos como manutenção segura; aceitações/contrapropostas não. Notificações antigas podem ser lidas, sem reativar ações bloqueadas. Eventos com dados preservados não impedem o saguão de carregar.

Aplicar gates no helper privado de cada domínio e políticas restritivas/grants onde houver tabela exposta. Não depender apenas de middleware HTTP: RPCs SECURITY DEFINER e triggers podem executar internamente. Mapear leituras/escritas, grants indiretos de XP/item/moeda, mensagens/presença e projeções de dashboard/saguão antes de adicionar cada gate. Não adicionar jobs, cron, broadcast ou armazenamento remoto para flags.

## 3. Auditoria

Ampliar system_administration_events com resource_type, resource_id, alteração relevante em JSON sanitizado e versão de formato. Preservar os eventos históricos sem inventar diferenças ausentes; a tela identifica registros antigos sem detalhes. Reutilizar históricos de domínio, sem copiar voto individual, texto de mensagens, fichas completas ou saldo completo de cada personagem.

Registrar apenas whitelist por ação: modo de acesso sem hash, módulos alterados, validade/status/destinatário de convite, troca de proprietário, disponibilidade, publicação/versionamento e alterações administrativas relevantes de pessoas/localidades/loja/jogo/comunidade. Senha/hash/tokens/chaves/cookies/códigos/link de confirmação/headers e payload bruto de requisição não podem aparecer. Para troca de senha, somente password_changed=true.

Consulta Owner/Admin paginada (20 padrão, até100), ordenação por occurred_at,id, filtros por ator, período, operação e recurso. Moderador continua vendo somente atividade pertinente às permissões atuais de pessoas/localidades, sem acesso à auditoria sensível das configurações. Registros append-only para clientes e inseridos atomicamente com a operação. Falha de transação não deixa auditoria de sucesso; repetição idempotente não duplica eventos de sucesso. Exclusão definitiva continua eliminando os dados do sistema conforme fluxo aprovado, sem novo arquivo externo secreto.

## 4. Dados e propriedade

O item5.4 pede planejamento. Nesta implementação, entregar documento operacional e integrar transferência já existente à zona de perigo; não criar endpoint de importação/restauração nem prometer backup completo por exportação parcial.

Plano de exportação: pacote manual versionado por sistema, manifesto de tabelas/contagens/versão e checksums; excluir Auth, credenciais, sessões, hashes de acesso e links assinados. Listar separadamente dados operacionais e dados pessoais que demandam autorização própria. Owner não recebe automaticamente conversas privadas, votos individuais, sugestões privadas alheias ou dados globais. Arquivos/mídias precisam de cópia própria autorizada: referência de Storage sozinha não é backup de mídia. Definir esquema de exportação e limites antes de oferecer botão de download.

Plano de backup: dump PostgreSQL manual com ferramentas locais existentes e armazenamento local escolhido pelo usuário, sem serviço pago nem agendamento novo. Dump completo é operação técnica do administrador da infraestrutura, não privilégio do Owner dentro do aplicativo; pode conter dados pessoais e segredos e exige controles de acesso próprios. Não executar dump remoto real nem escrever credenciais nos documentos.

Plano de restauração: somente ensaio em banco descartável compatível, validar manifesto/hash/versão, referências/IDs/roles e migrações; não reexecutar ledgers, notificações ou concessões para “reconstruir” saldo. Comparar contagens e invariantes antes de qualquer adoção; substituição de sistema ou produção exige outra autorização e estratégia própria. Não mesclar arquivos arbitrários em sistema existente.

Transferência: reutilizar request_my_system_owner_transfer/accept_system_owner_transfer/cancel_system_owner_transfer, com listagem por sistema autorizada. Só o titular atual solicita; destinatário deve ser membro ativo elegível, aceita com a confirmação de e-mail existente; Admin não assume propriedade silenciosamente. Revalidar usuário/sistema/sanções e titular após lock. Solicitar não muda o Owner; aceite atômico troca Owner e reduz o anterior a User, sem alterar demais membros. Cancelar pedido pendente preserva titular. Mesmas telas de conta continuam funcionando.

## 5. Interface e zona de perigo

Manter a seção Configurações e componentes/tokens existentes, sem uma segunda navegação geral. Áreas internas: Acesso e convites; Módulos; Auditoria; Dados e propriedade; Zona de perigo. Layout de formulário/lista, com paginação, busca, estados vazio/erro/conflito e carregamento oficial. Reutilizar proteção de rascunhos da Fase1 e componentes de seleção de membro da Fase2.

Na zona de perigo, separar desativação temporária (preserva dados), reativação, transferência (exige aceite) e exclusão permanente (nome + link por e-mail, mesmo navegador/fluxo atual). Roxo para configuração, vermelho só destruição, verde para confirmação. Avisar sobre dependências antes da ação; foco/teclado e retorno após modal. Não inserir detalhes de SQL, SDK ou infraestrutura paga no fluxo de jogador.

## Arquivos e banco previstos

- Contratos: ampliar game-systems/social/account/system-administration e novos system-settings/system-modules/system-audit; HTTP type-only, schemas gerados e consumidores alinhados.
- Backend: ampliar game-systems/social/account e criar módulos system-settings/system-modules/system-audit; integrar gates em store/trading/daily-login/experience/events/community/chats conforme a matriz.
- Frontend: seções de configurações e APIs; indicadores de acesso/entrada no dashboard/CharacterEntry; convite social e transferência em conta; projeções de saguão respeitando módulos.
- Banco: migrações novas após070, criadas pela CLI disponível no momento da implementação, com espelhos e hashes. Grupos propostos: política de acesso/convites; módulos/gates; auditoria/propriedade. Não modificar migrações históricas nem preencher IDs/timestamps fictícios.
- Documentação: este diagnóstico, plano técnico após aprovação, ledger/relatório/checklist; estratégia de dados separada. Arquivos existentes das Fases1–4 preservados.

## Sequência e critérios de aceitação

1. Política de acesso e convites: contratos/RPC/RLS/backend/frontend. Upgrade preserva os dois modos legados, sanções e ingressos atuais, e valida os novos modos; vence/revoga corretamente e não admite via INSERT de personagem.
2. Módulos: inventário dos pontos de entrada, preview/revisão/matriz, gates por domínio e projeções UI. Desligar e reativar não altera saldos, XP, itens, mensagens ou respostas de ficha.
3. Auditoria: whitelist, histórico antigo, filtros/paginação, permissões e rollback; segredos nunca aparecem nos testes nem respostas.
4. Propriedade/zona de perigo: integração dos RPCs existentes e ensaio de corridas; documento de exportação/backup/restauração sem executar operações remotas.
5. Integração: tipos/contratos/mapa; regressão proporcional às superfícies alteradas; Chromium360/768/1440px e CSS8larguras; upgrade em PostgreSQL portátil descartável sem Docker; relatório de resultados, revisão independente única ao final e espera antes da próxima fase.

Testes primeiro quando práticos: público/senha/convite/aprovação × Owner/Admin/Mod/User/externo/anônimo/suspenso/removido; chamadas diretas HTTP/RPC/REST; modo trocado enquanto ingresso espera; aceite versus revogação/expiração; duas admissões; desligamento versus compra/claim/finish/troca; transferência versus remoção do destinatário e mudança de proprietário; ausência de efeitos parciais e de novos privilégios. Frontend cobre conflito mantendo rascunho, dependências e telas sem módulos, ambos os modos de jogo e deep links.

Baseline registrada na Fase4: backend478,frontend651,Chromium48,SQL060–083,corridas reais e upgrade passaram. Esses resultados não equivalem a testes da Fase5. PostgreSQL e servidores temporários estão parados. Staging recusou as últimas chamadas por falta de permissão; não repetir em loop nem declarar validação remota. Novo ensaio remoto somente quando acesso estiver disponível, estritamente BEGIN/ROLLBACK e postflight, sem COMMIT/persistência; produção não é alvo.

## Pontos de aprovação

Aprovar em conjunto: quatro modos e descoberta; convite nominal com amizade/validade7dias(1h–30d); membros mantidos; política de pedidos legados/troca de modo; Localidades essenciais e XP/Progressão agrupados; dependências/bloqueios sem cascata; planejamento (sem implementação de restore) em5.4; transferência pelo fluxo existente. Caso algum desses pontos não represente a intenção do usuário, corrigir o desenho antes do plano técnico e código.

## Referências consultadas

- Pedido original anexado nesta conversa, Fase5 itens5.1–5.5 e sequência análise/proposta/aprovação/implementação.
- [Supabase changelog](https://supabase.com/changelog.md): revisão das mudanças pertinentes, sem adoção de serviço novo, upgrade ou recurso de backup/versionamento.
- [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security.md) e [funções](https://supabase.com/docs/guides/database/functions.md): separar grants/RLS das checagens dos caminhos privilegiados; privilégios mínimos e search_path fixo quando SECURITY DEFINER for necessário.

## Revisão de viabilidade

Revisão independente somente leitura phase5_design_check: “nothing important left”. Sem execução de testes, serviços ou alterações de produto nesta etapa. As propostas de produto acima foram aprovadas pelo usuário após a revisão.
