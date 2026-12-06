# Fase 5 — entregas locais das seções 5.4 a 5.8

Data: 2026-12-05. Execução contínua sob aprovação geral da seção 5 e instrução de seguir automaticamente para a próxima seção. Não houve interrupção para pedir aprovação entre estes recortes.

## 5.4 — Saguões de texto e voz

Estado confirmado: ambos já possuem capa com foco configurado, identidade do universo, personagem ativo, atalhos de ficha/loja/inventário e navegação específica. Texto mantém salas/conversas, presença e próximas sessões; voz mantém mesas, permissões, chat e controles próprios. Estados desabilitados existentes usam controles nativos. O layout de texto já prioriza salas e sessões, com presença compacta em resumo próprio.

Lacuna corrigida: descrições extensas apareciam inteiras. Novo `SystemDescription` compartilhado apresenta até 280 caracteres e permite ler o texto completo/recolher por botão de44 px, com relação `aria-controls` e estado `aria-expanded`. Textos curtos permanecem completos sem botão extra. Os dois saguões usam esse componente, preservando a capa e o contexto da sessão de voz.

Viabilidade de unificação: compartilhar apresentação e ferramentas é possível e já ocorre em ficha, loja e inventário. Uma única implementação do corpo do saguão exigiria conciliar salas/conversas de texto com admissão de mesas, áudio e permissões de voz. Não substituir essas implementações por uma abstração genérica neste recorte, pois não há necessidade confirmada que justifique remover suas diferenças funcionais. A melhoria compartilhada não requer unificar protocolo ou estado de sala.

Evidência de teste primeiro: componente simples de descrição completa falhou no caso de expansão; implementação passou junto das regressões de voz/layout. Não foi criada presença fictícia, nova contagem ou recurso de voz.

## 5.5 — Ficha do personagem

Corrigido o resumo de XP: `xp_to_next_level` é o restante; o total da etapa é `xp_in_level + xp_to_next_level`. A ficha agora exibe esse denominador e uma barra de progresso baseada nos valores reais. Sem experiência carregada, não inventa nível/progresso.

Composições continuam visíveis por padrão e ganham ampliação/redução com área rolável própria de960 px, sem alterar coordenadas ou dados personalizados. A visualização normal continua responsiva. No modal de voz, `embedded` remove o retorno interno redundante e compacta o cabeçalho; fechamento e Escape permanecem a cargo do modal existente. A ficha fora do modal mantém seu retorno.

Os dois casos de progresso/ampliação falharam antes da implementação e passaram depois; o teste também confirma ausência do retorno duplicado no modo embedded. Não foram retiradas bordas indiscriminadamente: o contêiner principal já não tinha moldura redundante e as seções existentes organizam campos/configurações.

## 5.6 — Inventário

A apresentação própria já tinha grade, imagem HTTPS ou ícone, quantidade, agrupamento, detalhes, descrição, atributos e metadata de pilha. Acrescentadas busca por nome/descrição/categoria, sem diferenciar acentos, e filtro pelas categorias efetivamente presentes nos dados. Prioridade da categoria configurada em `rules_data.category` preservada; não foram criados limites, raridades, equipamentos ou categorias novas.

O estado sem resultados oferece limpar filtros. Detalhes de um item fora do resultado deixam de ser projetados; limpar a busca pode recuperar a seleção ainda existente. O componente é remontado por personagem para não herdar filtros entre identidades. Cabeçalho distingue inventário da ficha.

Não foram inventadas ações de equipar/consumir: o contrato consultado oferece leitura, e os mecanismos existentes de loja/troca continuam responsáveis pelas respectivas operações. Teste montado falhou pela ausência de busca antes da implementação e passou verificando busca, detalhes, limpeza e categoria configurada.

## 5.7 — Loja

Saldo, moeda, preço, descrições e cards existentes preservados. O botão Comprar agora abre uma confirmação com produto, personagem e custo; apenas Confirmar compra chama o callback existente. Cancelar não envia compra. Mudança de personagem, preço, moeda, disponibilidade ou saldo invalida a projeção da confirmação anterior; busy também impede confirmar. A proteção de compra em andamento e o endpoint existentes permanecem.

Ofertas sem saldo suficiente ficam desabilitadas com explicação local. Disponibilidade continua vindo do sistema; não foi inventado estoque. O botão de oferta só prepara a revisão, sem gastar moeda. O servidor continua sendo a autoridade de saldo/compra e trata alterações entre revisão e confirmação.

Imagem já cadastrada no catálogo é incluída como `item_image_url` na resposta pelo mapeamento de `readCatalog`, que já selecionava `image_url`. Nenhuma consulta ou migração extra. Campo opcional no contrato cliente, com renderização de URL HTTPS e fallback; não requer cadastrar imagens novas. Tipos/categorias disponíveis continuam os do catálogo atual, sem adicionar taxonomia universal.

Dois testes montados falharam antes da mudança: saldo insuficiente e compra antes de confirmar. Passaram depois, incluindo cancelar e invalidar preço antigo. Três casos adicionais cobrem imagem HTTPS e fallback para URLs inválidas. Teste de rota confirma imagem do catálogo e uma única consulta de itens.

## 5.8 — Trocas

Já existiam dois lados, personagens, seleção por pilha, quantidades, resumo de presente/solicitação/troca bilateral, caixas recebidas/enviadas/histórico, contraproposta e estados expirado/invalidado. Esses mecanismos e regras foram preservados.

O primeiro envio agora abre revisão explícita de personagens, itens, quantidades e metadata; só Confirmar envio chama o mecanismo existente. Alterar sistema, personagens, seleções, pilhas ou contraproposta invalida a revisão. Editar proposta retorna ao estado sem confirmação; validação/loading/submitting continuam bloqueando propostas inválidas. Não houve reimplementação da negociação nem movimentação de itens no cliente.

As abas ganham associação ao painel, parada de Tab no item ativo e navegação por setas/Home/End. Atalhos com Alt/Ctrl/Meta não são interceptados. Teste montado mostrou envio prematuro antes da implementação e passou após a revisão, incluindo invalidação por quantidade alterada. Regressores de quantidades, estados, contraproposta e renderização passaram.

## Verificação final conjunta

Frontend: **13 arquivos,93 testes aprovados**, executados com `npm test --workspace @rpg/frontend -- test/system-description.test.ts test/character-record-interaction.test.ts test/store-purchase-review.test.ts test/trading-review.test.ts test/character-entry-render.test.ts test/voice-system-home.test.ts test/voice-lobby.test.ts test/character-home-chat.test.ts test/lobby-stats.test.ts test/store-render.test.ts test/store-scroll.test.ts test/trading-render.test.ts test/trading-composer.test.ts`.

Backend: `npm test --workspace @rpg/backend -- test/store.routes.test.ts test/store.schema.test.ts` — **2 arquivos,32 testes aprovados**. `npm run typecheck --workspace @rpg/backend` aprovado. Build de produção/TypeScript: `npm run build --workspace @rpg/frontend`, aprovado após correções finais. Diff-checks do trabalho e índice sem erros.

Revisão independente somente leitura dos deltas contra baselines não encontrou achados acionáveis. As regras finais de largura foram acrescentadas depois da revisão e verificadas por reprodução e matriz no navegador, sem pedir uma nova revisão.

## Navegador e limites

Fixture no Brave com SystemDescription, CharacterRecord, StoreCard e TradingCardView reais; APIs, dados, chamadas de compra/envio e ambiente de autenticação substituídos. **9 cenários aprovados**: cinco integrados em320/390/650/1024/1440 px e quatro isolados em320×220 px para descrição, ficha/inventário, loja e trocas.

Cobertura integrada: expandir/recolher descrição; busca sem acentos; detalhes; ausência de resultados e limpeza; categoria; XP; composição ampliada a960 px; saldo insuficiente; nenhuma compra antes de confirmar; uma compra após confirmação; revisão de troca antes de envio; uma chamada após confirmação; abas/painel; ausência de overflow horizontal e texto contido nos botões.

O primeiro ensaio integrado falhou apenas em320 px devido ao mínimo legado de320 px no body quando a scrollbar nativa ocupa espaço. Foram adicionadas regras `body:has(...) {min-width:0}` limitadas aos componentes desta entrega em suas respectivas folhas: descrição, ficha, loja e trocas. Nenhuma mudança no mínimo global de páginas sem esses componentes. Os quatro ensaios isolados removem os outros componentes do DOM e confirmam que um não mascara a largura do outro.

Teclado nativo no preview de390 px: Espaço expandiu descrição, busca filtrou Poção, End/Home/seta alternaram caixas de troca, composição ampliou/reduziu a960 px, Enter abriu confirmações e Espaço confirmou compra/envio. Callbacks sintéticos executaram uma vez; o painel de revisão de troca desapareceu após enviar. Contorno de foco foi inspecionado visualmente.

Limites: não foi feito teste autenticado contra uma implantação, compra real, chamada real de áudio ou movimentação real de inventário. O ensaio reúne componentes para testar suas interfaces; as integrações reais de saguão/modal são cobertas por fontes e regressões existentes, não por uma nova sessão de voz completa. URLs de imagens foram verificadas por contrato/testes, sem dependência de download externo no browser. Estes resultados não certificam todos os dados/configurações possíveis.

## Arquivos, preservação e reversão

Produto: `character-home.tsx`, `voice-system-home.tsx`, `character-record.tsx`, `characters.css`, novos `system-description.tsx/.css`, `store-card.tsx`, `store.css`, `trading-card.tsx`, `trading.css`, `frontend/src/api/store.ts` e `backend/src/modules/store/store.repository.ts`. Novos testes: system-description, character-record-interaction, store-purchase-review e trading-review; caso de imagem adicionado ao teste de rotas da loja.

Baselines dos dez arquivos existentes de produto, plano, ledger e resultados sintéticos em `docs/superpowers/phase-5-remaining-2026-12-05/`, área ignorada. Os dez mudaram nos recortes previstos. As111 remoções staged anteriores permanecem. O inventário privado não foi lido e continua ignorado. Nenhum token, dado real de conta ou destino operacional foi incluído no relatório.

Servidor temporário encerrado e aba de teste fechada. Sem Docker, dependência nova, nova infraestrutura, migração remota, commit, push ou deploy. A Astra continua adiada.

Reversão: reverter somente os deltas descritos usando `before/` como referência; remover o novo componente de descrição e seus consumidores antes de excluir o arquivo. A extensão de imagem é aditiva e pode ser revertida no mapeamento/contrato/UI juntos. Não restaurar HEAD ou a árvore inteira, pois há trabalhos anteriores não commitados.

## Estado da Fase5

As subseções5.1–5.8 receberam seus recortes locais e verificações, com comportamento existente preservado onde já atendia ao plano. Busca/filtros do dashboard continuam condicionais à necessidade; retratos de personagem dependem de fonte explícita não disponível no contrato consultado; a Astra permanece adiada. Não apresentar esses itens condicionais como recursos implementados, nem os testes locais como implantação em produção.
