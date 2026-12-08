# Bifrost — checklist de evolução do gerenciamento

## Restrição financeira — custo zero

Requisito explícito do usuário: o sistema não deve ter nenhum custo financeiro. Não introduzir serviços pagos, assinaturas, APIs tarifadas, upgrades automáticos ou recursos que gerem cobrança por uso. Toda solução de hospedagem, banco, armazenamento e demais integrações deve ser compatível com operação sem cobrança; quando houver limite gratuito, respeitá-lo sem contratar excedentes automaticamente. Uma dependência de recurso pago exige substituir a solução e reapresentar o planejamento, sem contratação.

Esta regra não certifica o faturamento das contas de infraestrutura já existentes, que não foi auditado nesta alteração.


Atualizado em 2026-12-07. Referência: pedido e planejamento aprovados nesta conversa. Uma caixa marcada indica entrega de código e validação local descrita no relatório; não autoriza publicação ou avanço de fase.

## Fase 1 — estabilidade e arquitetura

- [x] Contexto administrativo específico por sistema, independente de personagens e recompensas.
- [x] Capacidades compartilhadas preservando Admin global e Owner/Mod/User.
- [x] Seção ativa na URL; acesso direto e normalização de hash inválido.
- [x] Atualização, voltar e avançar entre seções e rotas no Chromium.
- [x] Navegação administrativa responsiva e identificada para tecnologias assistivas.
- [x] Registro de rascunhos em memória, sem persistir senhas em armazenamento local.
- [x] Salvar e continuar, descartar e permanecer; erro de salvamento bloqueia saída.
- [x] Proteção de identidade, configurações, ficha, XP, recompensas, cargos, eventos, salas e loja.
- [x] Confirmações locais não descartam rascunhos de outros formulários.
- [x] Aplicação de editores filhos antes da gravação do formulário pai.
- [x] Descarte congela todos os debounces antes de aguardar gravações em andamento.
- [x] Autosave aguarda revisões em andamento e não duplica o envio da última revisão.
- [x] Proteção de saída pelo cabeçalho e pelo botão de encerrar sessão.
- [x] Aviso nativo para recarga e fechamento da aba.
- [x] Extração de Jogo, Configurações, contexto, navegação, seções e rascunhos.
- [x] Carregamento de componentes sob demanda e XP/calendário somente em Jogo.
- [x] Isolamento por sistema e descarte de respostas antigas nos contextos alterados.
- [x] Sincronização das listagens de salas e organização após alterações.
- [x] Padrões compartilhados de carregamento, erro, vazio, confirmação e salvamento.
- [x] Exclusão de evento exige confirmação; exclusão do sistema mantém confirmação por e-mail.
- [x] Frontend/API de localidades administrativas sem personagem; participação preservada.
- [x] Migração aditiva e cenários SQL preparados, sem aplicação remota.
- [x] Testes HTTP de autenticação, autorização, escopo e preservação de privilégios.
- [x] Testes de navegador e inspeção visual a 360, 768 e 1440 px.
- [x] Executar nova migração e testes SQL em staging existente, isolados em transações com rollback e sem Docker.
- [ ] Validar a política de suporte e o fallback em navegadores sem Navigation API.
- [ ] Encerrar aceite da fase considerando as duas falhas preexistentes de layout do saguão.
- [x] Aceite do usuário recebido; autorizado preparar diagnóstico e planejamento da Fase 2. Implementação da Fase 2 autorizada separadamente pelo usuário e registrada no relatório próprio.

## Fase 2 — páginas administrativas

- [x] Aceite da Fase 2 recebido em 2026-12-07; autorizado avançar ao diagnóstico e planejamento da Fase 3.
- [x] Visão geral: resumo, disponibilidade/visibilidade, jogadores, personagens e localidades.
- [x] Visão geral: próximos eventos, atividades, atalhos, pendências e prévia pública.
- [x] Separar informações administrativas da edição de identidade/apresentação.
- [x] Localidades: listagem e criação unificadas respeitando diferenças entre tipos.
- [x] Pesquisa, filtros por tipo/disponibilidade, ocupação, destaque e configurações compactas.
- [x] Ordenação personalizada, arrastar e soltar e alternativa acessível.
- [x] Editor: nome, descrição, imagem e tipo de espaço.
- [x] Editor: capacidade, permissões, restrições e cargos autorizados.
- [x] Editor: destaque, ordem e visibilidade.
- [x] Arquivamento, exclusão confirmada e participantes.
- [x] Pessoas: diretório, pesquisa por usuário/personagem, filtros e personagens vinculados.
- [x] Data de entrada, status, suspensão, remoção e histórico administrativo.
- [x] Avaliar Owner/Administrador/Mestre/Moderador/Jogador e cargos personalizados.
- [x] Política de permissões granulares, migração compatível e proteção do proprietário.

## Fase 3 — ferramentas de RPG

- [x] Diagnóstico e plano aprovados; implementação e verificações concluídas, aguardando aceite da entrega.
- [x] Separar Progressão, Experiência e Recompensas na seção Jogo.
- [x] Progressão linear/progressiva/personalizada, simulador e prévia de níveis.
- [x] Fontes de XP configuráveis, limites e validações alinhados ao backend.
- [x] Política explícita e aprovada para impacto sobre personagens existentes.
- [x] Recompensas: prévia, duplicação de dias, itens/moedas e exclusivamente monetárias.
- [x] Ativação, identificação de dias incompletos e validação antes de publicação.
- [x] Loja: inventário visual e listagem administrativa.
- [x] Pesquisa, filtros por categoria/raridade, ordenação, edição e duplicação.
- [x] Categorias/raridades personalizadas, upload e disponibilidade.
- [x] Separação clara de Catálogo, Ofertas e Economia.
- [x] Moeda, estoque, promoções e histórico de transações.
- [x] Preservar atomicidade financeira; testar simultaneidade, saldo, estoque e inventários.
- [x] Ficha: componentes à esquerda, canvas central e propriedades à direita.
- [x] Tela cheia, arrastar/redimensionar, prévia, desfazer/refazer e duplicação.
- [x] Modelos, obrigatoriedade, valores padrão, fórmulas restritas e campos condicionais.
- [x] Modo de teste, rascunhos, publicação e histórico/restauração de versões.
- [x] IDs estáveis, análise de impacto e detecção de incompatibilidades; conversão de respostas bloqueada até migração aprovada separadamente.
- [x] Impedir perda silenciosa de atributos de personagens e execução de código arbitrário.

- [x] Corrigir as duas regressões CSS preexistentes; frontend completo 640/640 e oito larguras Chromium.

## Fase 4 — eventos e comunidade

- [x] Diagnóstico, implementação e correções da revisão concluídos; aceite para avançar recebido em “ok, siga para fase 5”.

- [x] Agenda mensal, semanal e lista; filtros e recorrência.
- [x] Presença, capacidade, localidades, notificações, histórico e recompensas.
- [x] Estados programado/em andamento/finalizado/cancelado.
- [x] Validar datas, fusos, limites e permissões.
- [x] Comunidade 1: mural, publicações fixadas e regras.
- [x] Comunidade 2: enquetes, sugestões e solicitações de entrada.
- [x] Comunidade 3: diário, acontecimentos e histórico narrativo.

Validação local: backend478,frontend651,Chromium48,SQL060–083 e CSS8larguras passaram. Repetição remota final segue pendente por permissão do conector; detalhes no relatório da Fase4.

## Fase 5 — configurações avançadas

- [x] Diagnóstico comparado ao código e proposta salva em system-management-phase-5.md; revisão de viabilidade concluída.
- [x] Aprovação da proposta para implementar; quatro modos, dependências e estratégia de dados explicitados.

- [x] Público, senha, convite e aprovação; convites com validade e revogação.
- [x] Avaliar módulos Loja, Economia, XP, Progressão, Recompensas e Eventos.
- [x] Avaliar módulos Comunidade, Localidades, Trocas e Inventário.
- [x] Desativação preserva dados, bloqueia API e respeita dependências/funcionalidades essenciais.
- [x] Auditoria administrativa com ator, horário, sistema, operação, recurso e alterações relevantes.
- [x] Redação de segredos e minimização de dados de auditoria.
- [x] Exportação, backups, restauração e transferência de propriedade.
- [x] Autorização e confirmações específicas para operações críticas.
- [x] Zona de perigo: separar desativação, reativação, transferência e exclusão.
- [x] Explicar consequências e preservar confirmação de exclusão por e-mail.

Validação local concluída: backend497, frontend665, Chromium51, SQL060–094 e CSS8larguras. Item5.4 é planejamento de exportação/backup/restore; transferência implementada. Revisão independente única com3Critical/2Important corrigidos; três menores documentados. Migrações não aplicadas remotamente. Relatório: system-management-phase-5-delivery.md. Aguardar avaliação antes de avançar.

## Transversal às próximas fases

- [ ] Preservar fundo, identidade dark fantasy, navegação horizontal e menu administrativo.
- [ ] Reutilizar componentes/tokens e reduzir excesso de cards, decoração e títulos repetidos.
- [ ] Uniformizar espaçamento, campos, botões, seletores, modais, tabelas, menus e tooltips.
- [ ] Roxo para destaque, vermelho destrutivo e verde positivo; contraste e foco.
- [ ] Testes funcionais: criar/editar/salvar/excluir/arquivar, filtros, busca e recuperação de erros.
- [ ] Segurança: anonimato, autorização, IDs, isolamento, privilégios, entradas e concorrência.
- [ ] Regressão: dashboard, saguão, personagens/fichas/chats, loja/inventário/trocas, XP/recompensas/eventos e autenticação.
- [ ] Visuais: desktop/tablet/celular, vazio, listas extensas, carregamento, erro, modais e textos longos.
- [ ] Executar comandos disponíveis de tipos, contratos, testes e build; lint quando houver script.
- [ ] Relatório e aprovação separados para cada fase; sem commits, merges ou produção sem autorização.

ComplementoFase5(08/12/2026): três menores iniciais corrigidos com076; backend498/frontend667/SQL37/Chromiumfocado3 passaram. Free/Hobby confirmados; esquema criptografado e restauração local51tabelas/133funções/67políticas. Escopo mais recente: somente esquema/testeslocais, sem aplicação em produção ou exportação de registros. Ver system-management-phase-5-followup-delivery.md.


Complemento de pendências das revisões confirmado pelo usuário em08/12/2026: execução/validação em [system-management-polish-delivery.md](system-management-polish-delivery.md). O rollout anterior foi aplicado em produção, conforme [system-management-production-rollout.md](system-management-production-rollout.md). As notas antigas de somente-local são históricas e foram substituídas pela autorização posterior.
