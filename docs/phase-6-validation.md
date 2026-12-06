# Fase 6 — social, perfil, conta e mensagens

Data: 05/12/2026. Continuidade autorizada pelo pedido “siga”, com avanço automático entre seções.

## Entrega local

- **6.1 Amigos:** cabeçalho e cards mais compactos, ponte preservada, mensagem/convite pelos fluxos existentes e remoção em menu contextual nativo. Busca, pedidos e convites mantidos. Sem presença fictícia.
- **6.2 Perfil:** respostas e ações pendentes não substituem o contexto de outro username. A troca de perfil limpa os rascunhos. Atalhos abrem os diálogos existentes após confirmação de amizade, sem enviar automaticamente. O botão manual de mensagem continua disponível para não amigos. Capa, avatar, status, bio, interesses, mural e sistemas públicos preservados; personagens públicos opcionais não adicionados, para evitar ampliar a exposição de dados.
- **6.3 Conta:** navegação contextual indica a seção ativa por âncora e scroll; e-mail somente leitura recebe explicação visual. Confirmações, MFA e área destrutiva preservados.
- **6.4 Mensagens:** não lidas têm texto e destaque; uma data inválida não derruba a lista. Marcadores de leitura, grupos e carregamento permanecem no fluxo existente.
- Largura mínima corrigida nas três telas com rolagem vertical em viewport de 320 px, sem ocultar conteúdo ou alterar a regra global.

## Evidência

- 79 testes passaram em 14 arquivos focados de frontend, incluindo regressões de respostas antigas, rascunhos, composição, mensagem manual para não amigo, navegação e não lidas.
- Testes novos reproduziram falhas antes das correções. O build identificou um mock incompleto de IntersectionObserverEntry, corrigido com o contrato completo.
- Build de produção do frontend validado após correções de código; repetição final após CSS registrada no ledger.
- Navegador: 16 cenários em 320, 390, 760 e 1440 px, todos aprovados após corrigir o desbordamento em 320 px. Sem chamadas de escrita na fixture. Convite vazio também inspecionado: botão de envio desabilitado e fechamento funcionando.
- Revisão independente identificou a regressão de mensagem manual para não amigos; corrigida com teste dedicado. Nenhum outro achado acionável no recorte revisado.

## Limites e preservação

A fixture usa componentes reais de Amigos e Perfil; SettingsNav e MessageInboxList são exercitados em estruturas sintéticas com CSS real. API, autenticação e cabeçalho são simulados. Não substitui homologação com sessão e dados reais. Nenhuma alteração de contrato, autorização, banco, senha, MFA ou envio real foi executada nesta fase.

Baselines das dez fontes anteriores à fase, plano, fixture e resultados ficam em `docs/superpowers/phase-6-2026-12-05/` (artefatos locais ignorados). Para rollback, comparar/restaurar somente essas cópias e remover os novos FriendActions e testes desta fase, preservando alterações anteriores; não usar reset global.

As 111 remoções staged anteriores foram preservadas. O inventário sensível continua ignorado. Sem Docker, Astra, commit, push ou deploy. Fase 6 não representa conclusão das fases seguintes do plano mestre.
