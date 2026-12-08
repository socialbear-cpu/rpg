# Gerenciamento de sistemas — entrega da Fase 3

Data: 07/12/2026. Implementação 3A–3D entregue; continuidade autorizada pelo usuário, no worktree `codex/management-phase-1`. Não houve commit, merge, deploy ou aplicação persistente de migrações remotas. O checkout principal continua limpo. Fase 4 não iniciada.

## O que mudou

| Área | Comportamento entregue |
| --- | --- |
| Jogo | Progressão, Experiência e Recompensas em áreas próprias. Curvas linear, progressiva e personalizada; simulador e prévia de níveis. Publicações de progressão vinculadas por personagem. Fontes de XP e limites existentes preservados. |
| Recompensas | Item, moeda ou ambos; calendário exclusivamente monetário sem inventário fictício. Prévia e cópia para dias selecionados alteram o rascunho. Calendário inativo pode ficar incompleto; ativação exige sete dias válidos. |
| Catálogo | Inventário visual/listagem, busca, filtros, ordenação, paginação, edição, duplicação, arquivo e exclusão protegida por vínculos. Categorias/raridades locais e imagens privadas por sistema/item. |
| Ofertas e Economia | Autosave de moeda/preço/disponibilidade preservado. Estoque limitado/ilimitado, promoções por período, ajuste auditado e histórico paginado, incluindo compras gratuitas. Preço confirmado e repetição idempotente na compra. |
| Ficha | Paleta, canvas e propriedades; tela cheia, ordenação, movimento/redimensionamento visual, desfazer/refazer e duplicação. Modelos básicos e cópia de etapas/composições com referências remapeadas. Prévia e preenchimento de teste local. |
| Publicação da ficha | Rascunho separado, revisão editorial, análise de impacto, publicação, histórico e restauração como nova publicação. Defaults tipados, fórmulas restritas e condições preservadas. |

## Compatibilidade e integridade

- Personagens existentes mantêm suas versões de progressão e ficha, XP, nível, atributos, chaves e valores de opções. Novos personagens usam as versões ativas.
- Remover campo/opção respondida, trocar tipo usado ou acrescentar obrigatoriedade sem default válido bloqueia publicação/restauração. Conversão de respostas exige uma migração aprovada separadamente.
- Publicar usa revisão esperada e bloqueio no banco. Edição fica suspensa durante a revisão/confirmação de impacto; respostas antigas não substituem alterações locais posteriores.
- Fórmulas usam AST com números, referências numéricas, `+ - * /`, `min/max/floor/ceil`. Limites de 1.000 caracteres, profundidade 16 e 256 nós; referências desconhecidas, ciclos, divisão por zero e overflow são rejeitados. Não há `eval`, `Function` ou SQL dinâmico para expressões.
- SQL calcula defaults/fórmulas na versão vinculada e valida visibilidade, opções disponíveis e obrigatoriedade. O formulário aceita dependências de etapas posteriores sem bloquear o avanço inicial.
- Compra e claim mantêm os efeitos financeiros na mesma transação. Carteira, estoque, inventário, snapshots e ledger não ficam parcialmente atualizados após falha.
- As autorizações continuam no backend/RPC/RLS. Moderadores não recebem privilégios financeiros ou de publicação de ficha.

## Verificações observadas

| Verificação | Resultado |
| --- | --- |
| Backend completo, duas workers | **442/442 passaram**, 41 arquivos |
| Frontend completo, duas workers | **640/640 passaram**, 101 arquivos, após a correção CSS solicitada na continuidade |
| Playwright, aplicação/API com provedor local descartável | **30/30 passaram** |
| Repetição responsiva após o último ajuste CSS | **8/8 passaram**; 360/768/1024/1440/1920 px conforme cenário |
| Typecheck backend/frontend | Passou |
| Contratos HTTP e imports do cliente | 132 tipos verificados; cliente usa contratos somente de tipo |
| Build Next.js | Passou no servidor de aceitação Playwright |
| Espelhos/migration-map | 72 migrações canônicas e 75 Supabase; hashes normalizados e teste do manifest passaram |
| Whitespace do diff | `git diff --check` passou |
| SQL 060–064 em PostgreSQL real local | Histórico aplicado do zero; todas as assertions passaram com rollback das fixtures |
| Upgrade 059→064 | Personagem criado antes das migrações manteve 250 XP, nível 3, atributos, layout e chaves; recebeu os dois vínculos de versão |
| Contenção real, três conexões PostgreSQL | Último estoque, carteira compartilhada, replay idempotente, falha após débito, claim duplicado e claim durante publicação do calendário passaram |
| Regressões pgTAP 011/013/016/017/040 em staging | Passaram com overlays e rollback; 017 repetido após as correções da revisão |
| Postflight remoto | Overlays de progressão/ficha/loja/expressões ausentes; bucket novo, usuários de fixture verificados e entradas das migrações novas com contagem zero |

No encerramento inicial, duas falhas de `frontend/test/character-home-layout.test.ts` já reproduzidas na base permaneceram registradas. Após a solicitação explícita de correção, foram resolvidas: os testes não dependem mais de um comentário removido e verificam também o tema efetivo; a grade de painéis e o breakpoint de 650 px do tema foram alinhados. O total passou de 638 para 640 testes porque os dois cenários agora cobrem os dois estilos. Resultado atual: 640/640.

Os testes de navegador usam estado sintético em loopback, passando pelos componentes e pela API reais. A integridade transacional foi provada separadamente em PostgreSQL real. Uploads HTTP contra Storage remoto não foram persistidos; limites e escopo permanecem no cliente, API e políticas SQL.

## Revisão independente e correções

Um revisor independente examinou a Fase 3 inteira, sem alterar arquivos. Não identificou críticos e apontou oito importantes. Foram corrigidos com reproduções em testes: ambiguidade SQL das ofertas; condições/defaults no SQL; dependência futura no formulário; fórmula inválida versus AST anterior; recursão antes da validação; revisão obsoleta; impacto estruturado de restauração; cópia completa de composições e reutilização de etapas.

Omissão de compras gratuitas e comparação entre `selection_mode` implícito/`single` foram reclassificadas como importantes por afetarem reconciliação e publicação. Ambas tiveram testes que falharam antes e passaram após a correção. A passagem única de correção foi seguida pela regressão completa e pelo navegador; não foi contratada uma segunda revisão.

## Decisões tomadas e custos

- Usar ferramentas nativas Windows e o ledger em `docs/`, preservando o worktree existente. Custo: o registro permanece no diff sem histórico de commits, conforme a restrição do usuário.
- Separar cálculo puro de progressão dos schemas Zod. Custo: um export adicional do pacote, validado por tipos/testes.
- Preservar componentes de autosave e separar o editor avançado de estoque/promoção com revisão. Custo: dois editores de oferta com responsabilidades distintas.
- Separar publicação/vínculos (063) de valores/fórmulas (064). Custo: uma migração adicional, espelhada e ensaiada.
- Usar `double precision` nas fórmulas SQL para equivalência com JavaScript. Custo: arredondamento binário; esse cálculo não é usado nas operações financeiras decimais.
- Registrar um JSON Schema recursivo nomeado para a AST. Custo: um schema explícito adicional junto aos contratos gerados.
- Reutilizar modelos pela cópia local de etapas completas e presets. Custo: não há biblioteca persistente compartilhada de templates.
- Incluir compras gratuitas no histórico a partir de snapshots. Custo: uma união adicional na consulta paginada, sem duplicar lançamentos cobrados.
- Normalizar seleção simples implícita/explícita na análise de impacto. Custo: comparação semântica adicional; mudanças reais para múltipla seleção continuam sendo detectadas.

## Pendências menores registradas

1. Após criar um personagem, a galeria pode omitir seu campo de cartão até recarregar. O vínculo, a ficha e as respostas persistidas continuam corretos.
2. O histórico de ajuste entre estoque ilimitado/finito não exibe os saldos anterior/posterior. Esses snapshots continuam preservados na auditoria privada.

## Estado para o próximo aceite

As migrações 058–064 permanecem locais. Usar as novas funcionalidades em ambiente real exige uma etapa própria de aplicação; não houve acesso a produção. Ensaios de staging usaram exatamente uma transação com rollback obrigatório e nenhum commit. Uma revisão automática bloqueou inicialmente uma repetição por interpretar o script como persistente; a prova dos limites transacionais e o postflight permitiram a repetição autorizada, que passou.

O PostgreSQL portátil foi usado somente em `127.0.0.1:55439`, sem Docker ou serviço Windows. Fixtures locais foram removidas e o servidor foi encerrado; zero listeners na porta ao final. Binários, bancos e logs de teste permanecem em `.test-tools/`, ignorado pelo Git, para reprodução local.

Continuidade: diagnóstico e plano propostos da Fase 4 disponíveis em [system-management-phase-4.md](system-management-phase-4.md), aguardando aprovação antes de implementação.

## Correção CSS solicitada na continuidade

Alterados somente o layout do saguão em `frontend/src/features/shell/workspace.css` e a regressão de teste correspondente; criada verificação Chromium em `frontend/test/check-lobby-layout.mjs`. Salas/sessão ficam na primeira linha, recentes/mercado na segunda; os resumos empilham até 650 px. Não houve alterações de backend ou banco.

- Testes focados: 16/16.
- Frontend completo: 640/640.
- Chromium com cascata CSS real em fixture HTML representativa: 360/520/650/651/760/761/768/1440 px, posições computadas corretas e sem overflow horizontal.
- Capturas locais em `.test-tools/lobby-css-{360,768,1440}.png`.


Atualização08/12/2026: as pendências menores específicas desta revisão foram tratadas no complemento [system-management-polish-delivery.md](system-management-polish-delivery.md); este documento preserva a fotografia da entrega original.
