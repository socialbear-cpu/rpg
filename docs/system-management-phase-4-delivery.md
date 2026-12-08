# Entrega — Fase 4: eventos e comunidade

Data: 07/12/2026. Branch isolada: codex/management-phase-1. Revisão independente única concluída e correções importantes verificadas. Sem Docker, commits, merges, deploy ou produção.

## Status

**Status: parcial somente na validação remota. Implementação e validação local concluídas.** Repetição final do pgTAP em staging pendente: o conector recusou tanto a transação de ensaio quanto a consulta somente leitura com MCP -32600 (sem permissão). Não há autorização técnica disponível para confirmar o postflight remoto novamente. A execução anterior de 011/013/016/017/027/040 e o postflight anterior passaram, sem overlays/fixtures persistidos e com versão 20261206004158 inalterada. Nenhuma operação remota desta rodada foi executada com sucesso.

## Funcionalidades

- Agenda mensal/semanal/lista, contagem diária completa e leitura paginada; fuso IANA explícito, status, localidade e histórico de revisões.
- Séries finitas diárias/semanais/mensais, prévia, escolhas por ocorrência em horários repetidos/inexistentes e controle de revisão da série para impedir perda de edições concorrentes. IDs e inscrições preservados.
- Inscrição com personagem ativo, capacidade atômica, troca/cancelamento antes do início e validação administrativa de presença.
- Item/moeda/XP opcionais, snapshot congelado no início e finalização atômica exatamente uma vez. Plano vazio não cria concessão. Remoção de item referenciado é bloqueada.
- Mural/fixados/regras com rascunho separado, publicação, arquivo e histórico; diário, acontecimentos e linha cronológica reutilizam o mesmo modelo.
- Enquetes com escolha privada e resultado agregado após fechamento; sugestões privadas do autor/administração; pedidos de entrada com quota, aprovação User e reconciliação após outro ingresso autorizado.
- Integração ao gerenciamento, saguão real UnifiedSystemHome/voz e acesso externo a pedidos. Localidade é projetada conforme permissão atual e mostra o nome autorizado; vínculo não reserva nem abre automaticamente uma sala.

## Arquivos

| Área | Arquivos principais |
| --- | --- |
| Contratos | packages/contracts/src/{event-administration,event-participation,event-rewards,community-publications,community-participation,system-events,notifications}.ts e exports HTTP/tipos gerados |
| Backend | backend/src/modules/system-events/{events-administration,event-participation,event-rewards}.routes.ts, system-events.repository.ts; modules/system-community/{community-publications,community-participation,system-admission}.routes.ts; registro das rotas |
| Frontend | frontend/src/features/system-events/{events-agenda,events-calendar,event-editor,event-participants,event-rewards,event-locality-picker}; features/system-community/; APIs e integração ao gerenciamento/saguão/dashboard |
| Banco | database/migrations/065–070, espelhos supabase/migrations e database/migration-map.json |
| Verificação | supabase/tests/065–083 e 027 adaptado; database/tests/{phase4-upgrade,phase4-authorization-concurrency,event-participation-concurrency,event-community-concurrency,event-rewards-maximum}.mjs; testes HTTP/UI/Chromium |

O worktree também conserva as mudanças anteriores das Fases 1–3, sem commit. O checkout principal foi verificado limpo. PostgreSQL e servidores de teste foram encerrados, sem listeners nas portas55439/41900/41901.

## Banco e segurança

Migrações 065–070 acrescentam agenda, séries, registros privados, concessões e publicações/comunidade. FKs escopadas, RLS/grants restritos e RPCs SECURITY DEFINER com search_path fixo controlam as operações. IDs de localidades restritas não são expostos pelo JSON nem por SELECT direto da coluna. Publicação revalida vínculos e o histórico público respeita permissões atuais.

Autorizações são reavaliadas após o bloqueio do sistema, inclusive após transferência de propriedade ou arquivo. Sanções não são reativadas, admissão não eleva papéis e inscrição não equivale a presença. Conteúdo é escapado; trim Unicode e limites UTF-16 do banco são compatíveis com os contratos. Exclusão integral do sistema e exclusão pessoal de conta mantêm os caminhos existentes funcionando; resultados de enquetes fechadas são preservados.

Instalação nova e upgrade 064→070 preservaram eventos antigos, instantes com segundos/frações, started_at, progressão e carteiras; nenhum prêmio ou inscrição foi inferido.

## Testes observados

| Verificação | Resultado |
| --- | --- |
| Backend completo | 478/478,48 arquivos,maxWorkers1 |
| Frontend completo | 651/651,105 arquivos,maxWorkers2 |
| Tipos/contratos | Typecheck raiz,165 tiposHTTP e contratosAPItype-only passaram |
| Migrações | 78canônicas/81espelhos; teste do mapa1/1 |
| PostgreSQL nativo novo | SQL060–083 passaram, fixtures revertidas |
| Upgrade | 064→070 passou com preservação dos dados anteriores |
| Concorrência real | Última vaga/replay/finalização/sanção/voto/fechar/admissão e autorização após espera passaram |
| Carga máxima | 500 concessões,500XP,500itens,saldo500,00;2827ms;rollback |
| Chromium integral | 48/48 passaram (1,9min); foco dos2 cenários passou |
| Build | Harness Chromium constrói Next production local |
| CSS responsivo | 360/520/650/651/760/761/768/1440px passaram sem overflow; inspeção visual360 e1440px |
| Diff | git diff --check passou; checkout principal limpo |

A primeira execução Chromium desta rodada teve46/48: a fixture RSVP vencera pelo relógio real e a expectativa de3 futuras ignorava que o recorte começava na segunda. Relógio sintético fixado e expectativa corrigida; foco2/2 passou.

## Revisão e pendências

Os oito achados Important e três reclassificados por impacto no usuário foram corrigidos: exclusão integral, item referenciado, conflitos/DST em série, autorização após lock, privacidade/nome/revalidação de localidade, texto direto, pedido após outro ingresso, plano vazio, cronologia de regras e preservação de frações. Reproduções RED→GREEN detalhadas no [ledger](system-management-phase-4-progress.md). Sem segunda revisão.

Menores adiados: auditoria editorial privada da enquete ainda inclui a escolha do próprio ator ao fechar; evento programado vencido ainda não tem indicador de atraso. Nenhum expõe voto de terceiros ao público.

Risco/limitação de validação: não foi possível repetir a versão final do pgTAP027 nem o postflight remoto, pois o conector perdeu permissão. A alteração final do grant foi coberta localmente pelos testes de leitura/privacidade. Migrações seguem apenas no worktree; implantação requer ensaio e aprovação próprios.

## Decisões mantidas

As nove decisões e suas limitações constam integralmente no ledger: ferramentas Windows/ledger no diff; exclusão limitada com auditoria inicial; contagem diária global e consulta adicional; períodos candidatos com pulos explícitos; futuras preservam datas/IDs e frequência nova exige série nova; texto simples; quotas3/10/5; sugestões privadas; cascatas pessoais com agregados fechados preservados.

Aguardar aceite da Fase4 antes de iniciar a Fase5.

## Esclarecimento financeiro

O requisito vigente é custo financeiro zero. Os antigos termos “custo” nas decisões do ledger descrevem limitações técnicas/funcionais, sem representar preços ou cobranças. A conferência dos manifestos nesta alteração encontrou apenas exports internos adicionais no pacote de contratos, sem novas dependências externas. Não foi realizada auditoria do faturamento das contas de infraestrutura existentes.


Atualização08/12/2026: as pendências menores específicas desta revisão foram tratadas no complemento [system-management-polish-delivery.md](system-management-polish-delivery.md); este documento preserva a fotografia da entrega original.
