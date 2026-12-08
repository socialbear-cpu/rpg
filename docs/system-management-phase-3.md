# Gerenciamento — diagnóstico e proposta da Fase 3

Data: 2026-12-07. Fase 2 aceita pelo usuário. Status desta fase: **implementação autorizada pelo usuário em 2026-12-07**, com 3A–3D implementados e verificados; continuidade autorizada e correções CSS concluídas. Consulte [o relatório final](system-management-phase-3-delivery.md). As decisões abaixo foram aprovadas. Migrações e fixtures somente no banco local descartável ou em ensaios de staging com rollback, sem persistência remota.

## Objetivo e abordagem

Evoluir Jogo, Loja e Ficha usando os componentes, contratos e operações existentes. Implementar sequencialmente quatro entregas revisáveis: 3A progressão/XP, 3B recompensas, 3C loja/economia e 3D ficha. Cada entrega terá testes focados e revisão antes da integração da seguinte. O plano técnico está em [2026-12-07-system-management-phase-3.md](superpowers/plans/2026-12-07-system-management-phase-3.md).

A evolução incremental é apropriada porque já existem modelos de XP, ledger monetário, compra transacional e construtor visual. Os formatos novos terão adaptadores compatíveis e validação no backend e SQL. Manter fundo, navegação, estética e registro de rascunhos das fases anteriores. Sem nova dependência externa planejada; uma biblioteca só será considerada mediante necessidade concreta e justificativa.

## Diagnóstico do código atual

| Área | Já existe e será reaproveitado | Lacuna da Fase 3 |
| --- | --- | --- |
| Jogo | Seção extraída, carga sob demanda, rascunhos/erros; regras lineares e fontes daily_login/mission/fight/custom; ativação por fonte e limites numéricos | Navegação interna Progressão/Experiência/Recompensas, curvas progressiva/personalizada, simulador e versões de regra |
| Progressão | `character_xp_ledger` registra eventos e total; consulta calcula nível pela divisão pelo `xp_per_level` atual | Alterar o valor global muda imediatamente níveis calculados de personagens antigos; falta política de aplicação e análise de impacto |
| Recompensas | Calendário de sete dias, editor modal, prévia de item/moeda, ativação, validação, claim com controle diário | Item e quantidade são obrigatórios em contrato/UI; falta recompensa só monetária, cópia entre dias e validação clara de dias incompletos |
| Loja | Inventário visual, criação de itens, moeda, preço/disponibilidade e autosave protegido; imagens e infraestrutura de carteira/ledger | Lista administrativa, busca/filtros, categorias/raridades locais, edição completa/duplicação, estoque, promoções e histórico administrativo paginado |
| Compra | `purchase_store_product` trava carteira com `FOR UPDATE`, verifica saldo e grava compra, inventário e ledger na transação | Acrescentar concorrência de estoque e preço promocional na mesma transação; preservar snapshots e regras de acesso da Fase 2 |
| Ficha | Componentes com chaves, campos obrigatórios, etapas/composições, canvas, arraste, propriedades de dimensão e condições; renderer e testes existentes | Três painéis, tela cheia, histórico de comandos, duplicação/modelos, valores padrão, fórmulas restritas, teste e publicação com versões/impacto |
| Compatibilidade da ficha | Definição atual `version: 1`, valores/chaves existentes e adaptadores legados | `version` indica formato, não histórico editorial. PUT atual substitui a definição; não há fluxo separado de rascunho/publicação. A rota monta `{version, steps}` e precisa preservar também `layout_mode` ao evoluir o contrato |

Fontes principais: `frontend/src/features/system-management/sections/management-game-section.tsx`, `experience/experience-model.ts`, `daily-login/daily-login-calendar-model.ts`, `store/store-admin-card.tsx`, `system-creation/{system-sheet-editor,character-sheet-builder,sheet-model}.tsx/ts`; módulos backend `experience`, `daily-login`, `store`, `game-systems`; contratos correspondentes; migrações canônicas 011, 013, 015–018, 026, 030–033, 039–043 e novas proteções de participação da 059.

O diagnóstico foi estático no worktree, sem consultar produção. Não implica nova aprovação dos comportamentos atuais nem execução de novos testes funcionais nesta etapa documental.

## Decisões propostas para aprovação

### Progressão sem alteração retroativa

Preservar XP, ledger e a regra atual dos personagens existentes. Registrar uma versão legada equivalente ao `xp_per_level` vigente e associá-la aos personagens existentes. Uma publicação posterior vira padrão de novos personagens; os atuais continuam evoluindo pela versão vinculada. Nenhum recálculo ou conversão dos atuais será executado nesta fase sem aprovação específica.

Curva linear: custo fixo por nível. Progressiva: custo inteiro `base + incremento × (nível - 1)`. Personalizada: marcos de XP acumulado estritamente crescentes, iniciando no nível 1 com zero. Depois do último marco configurado, repetir o último intervalo positivo, com essa regra explicitada na prévia. Validar limites e overflow; não usar fórmula livre para XP. O simulador consulta a regra rascunho sem gravar XP ou personagens.

As fontes de XP existentes continuam com IDs estáveis, ativação individual e limites atuais de 0 a 1.000.000 por evento; fonte ativa exige valor positivo. Publicar uma fonte não cria concessões retroativas nem inventa eventos para fontes personalizadas. Novas quotas diárias não serão presumidas: dependeriam de política própria.

### Calendário

Cada dia pode conceder item, moeda ou ambos, sempre com pelo menos uma recompensa positiva. Sem item, `item_id` será nulo e quantidade zero. Calendário ativo exige sete dias completos. Rascunho inativo pode ficar incompleto; publicação ativa valida tudo atomicamente. Alterações valem para resgates futuros; claims anteriores permanecem inalterados. Copiar dia para outros aplica somente ao rascunho e mantém dia de destino e histórico.

### Loja e economia

Separar Catálogo, Ofertas e Economia, com alternância inventário/lista em Catálogo. Categoria e raridade pertencem ao sistema; itens existentes começam sem classificação. Duplicação gera novo ID e não copia estoque/transações. Arquivar item preserva inventários e histórico; excluir item referenciado será recusado.

Estoque nulo significa ilimitado, preservando ofertas atuais; estoque finito será inteiro não negativo. Preço promocional será valor fixo com início/fim, calculado no servidor durante a compra; nenhuma moeda real, cupom ou percentual implícito. Valores monetários continuam decimais de duas casas, sem cálculo financeiro autoritativo no navegador. Ajustes de estoque serão auditados; não será criado editor arbitrário de saldo.

Upload reutilizará o fluxo de imagem existente após conferir bucket/políticas, escopo por sistema, MIME/tamanho e leitura autorizada. Não ampliar acesso de sistema privado por usar uma URL pública. Preservar referências legadas válidas com adaptador.

### Ficha, fórmulas e publicação

Separar chave imutável do campo de seu rótulo. Renomear rótulo ou mover elemento preserva dados. Duplicar gera novas chaves e remapeia referências internas da cópia. Modelos reaproveitam definições do próprio sistema, sem nova galeria externa.

Rascunhos persistidos no servidor serão separados da versão publicada. Publicar exige revisão de base e análise de impacto atual; conflito entre dois editores retorna 409. A primeira versão editorial preserva a definição legada. Restaurar uma versão cria nova publicação; não apaga versões intermediárias nem reescreve respostas dos personagens.

Personagens existentes ficam vinculados à versão compatível; novos usam a publicada. Remover campo com dados, trocar tipo, retirar opção utilizada ou tornar obrigatório sem valor padrão válido produz bloqueio de publicação para a população afetada até haver uma migração explicitamente aprovada. Não executar migração de respostas nesta fase. Campo novo opcional e mudanças visuais continuam permitidos; impacto será mostrado antes de publicar.

Fórmulas serão expressões restritas: números, referências a campos numéricos, `+ - * /` e funções `min`, `max`, `floor`, `ceil`. Sem JavaScript, `eval`, acesso a objetos, rede ou código SQL dinâmico. Limitar tamanho, profundidade e quantidade de operações; rejeitar ciclos, referência inválida, divisão por zero e resultado não finito. Validação/evaluação autoritativa no servidor/RPC; modo de teste isolado de personagens reais. Valores padrão não sobrescrevem respostas existentes.

## Riscos e dependências

- XP: mudança global hoje é retroativa por cálculo. Versionar antes de oferecer publicação de novas curvas.
- Ficha: todos os leitores/criadores/editores precisam resolver a versão do personagem; mudar apenas o construtor é insuficiente.
- Ficha: preservar chaves de campo e valores estáveis de opções; `layout_mode`, condições e composições não podem ser descartados por adaptadores.
- Economia: bloquear concorrência de carteira, oferta e estoque na mesma ordem; uma falha posterior deve reverter toda a operação.
- Recompensas monetárias exigem remover a obrigatoriedade de item de contratos, tabelas, RPCs, triggers e notificações, preservando a unicidade diária e o XP.
- As migrações 058/059 das fases anteriores permanecem locais. Ensaio em staging precisa aplicar overlays na mesma transação e reverter tudo; nenhuma aplicação persistente está autorizada.
- Duas falhas preexistentes em `character-home-layout.test.ts` continuam registradas. Suporte de navegação fora do Chromium permanece pendência da Fase 1.

## Aceitação e verificação

3A: três modos de curva, simulador consistente com o nível do backend, personagens antigos inalterados e fontes existentes preservadas. 3B: sete dias, duplicação e recompensas monetárias com claim atômico. 3C: catálogo/ofertas/economia completos, filtros/edição/duplicação e concorrência sem saldo/estoque negativos. 3D: editor com três áreas, teste/undo/redo/modelos/fórmulas restritas e publicação/histórico que preservam dados.

Testes de modelo/contratos, HTTP autenticado, SQL/RLS e concorrência, além de Playwright a 360/768/1440 px. Reutilizar testes atuais de XP, calendário, loja e ficha; adicionar regressões das novas políticas. Nenhum Docker, commit, merge, deploy ou alteração persistente em banco remoto.

**Aprovação pendente:** sequência 3A–3D e políticas acima, especialmente versões de progressão/ficha para personagens existentes. A seção 8 do pedido original exige aprovação do planejamento de cada fase antes de implementar.
