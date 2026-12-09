# Complemento do gerenciamento — pendências das revisões

Data:08/12/2026. O usuário confirmou aplicar todas as pendências específicas registradas nas revisões das Fases3–5. Branch de execução: codex/management-polish, base e6b8668.

## Mudanças

1. Galeria: a criação carrega a definição de ficha vinculada ao personagem para mostrar seus campos de cartão sem recarregar. Respostas concorrentes preservam definições já carregadas. Falhas têm tentativas individuais por personagem.
2. Estoque: histórico expõe e mostra os snapshots anterior/posterior. Zero é saldo finito; null significa ilimitado; ausência legada informa indisponibilidade.
3. Eventos: agenda, calendário e apresentações do saguão indicam Início atrasado apenas para Programado cujo instante inicial passou. O status persistido e a apresentação no fuso escolhido são preservados.
4. Enquetes: novos snapshots editoriais omitem a escolha e a revisão do voto individual do ator. Históricos existentes, votos privados e resultados são preservados.
5. Substituições SQL: a077 exige oito precondições de ocorrência exata antes de alterar funções, abortando integralmente se houver divergência.
6. Paginação/isolamento: cobertura real de filtros antes da contagem e paginação, duas páginas, página vazia, filtros combinados e acesso bilateral entre dois sistemas.
7. RPC/HTTP: as configurações já correspondiam ao contrato estrito; os testes novos cobrem formatos e status reais sem transformação especulativa. O contrato de estoque foi ampliado com campos opcionais nullable, mantendo compatibilidade com respostas legadas.
8. Módulos: removido ramo inacessível; prévia bloqueada pode ser recalculada, e o salvamento continua exigindo confirmação separada.
9. Ensaio de esquema: documentação explicita confiança no DDL executável, limites da cópia sem registros e efeitos dos papéis globais no cluster local.

## Validação

Regressão anterior: backend518/518, usando o limite15segundos registrado nas entregas anteriores. Tipos backend/frontend,179contratos HTTP, mapa85canônicas/88espelhos e whitespace passaram. SQL:40arquivos060–099 passaram no caminho esquema legado→pacote reconciliado→077, além do ensaio de upgrade com três divergências que abortam atomicamente. A cópia local contém só esquema e os registros de teste são sintéticos.

Frontend:684/684 com dois workers (a execução padrão teve espera assíncrona instável em um teste antigo; o arquivo isolado7/7 e a suíte com menor contenção passaram). Build Next.js de aceitação e Chromium360/768/1440 passaram3/3, conferindo atraso em calendário/lista, saldos zero/ilimitado e ausência de overflow.

Revisão independente das fronteiras/contratos aprovada; revisão do conjunto apontou um caso de retry perdido na galeria. Corrigido com duas regressões RED→GREEN e revisão focada aprovada. Não houve novo refactor ou mudança de estado de eventos.

## Publicação

Migração077 aplicada em produção em08/12/2026 às21:09:34 de São Paulo, ledger20261209000934_system_management_polish. O espelho local foi renomeado para o timestamp efetivamente registrado, sem mudar SQL ou histórico remoto. Para permitir banco antes do push, os snapshots de estoque exigem include_stock_balances=true booleano no payload RPC. O backend novo solicita essa opção internamente apenas em transactions; chamadas antigas, false, string e null preservam o formato anterior. O parâmetro não foi exposto na query HTTP. As migrações históricas não foram reaplicadas.

Por pedido posterior do usuário, a077 foi aplicada e o código deve permanecer pronto para push manual. O conector Supabase retornou sucesso. Postflight: readiness=true, privacidade editorial e opt-in instalados; permanecem9sistemas,17personagens,14participações,11salas e0eventos. Não houve exportação de registros nem reescrita de histórico editorial. Ajuste de compatibilidade: RED→GREEN HTTP11/11, tipos backend, SQL099/upgrade097–099, três falhas atômicas e mapa passaram; revisão focada aprovada. A aplicação em produção permanece na versão anterior até o usuário executar o push. Nenhum push foi tentado nesta continuação.

## Decisões e limites

- Recortes independentes no mesmo worktree, com integração de SQL/contrato/UI do estoque; custo: coordenar a validação das três camadas.
- Escopo limitado às pendências específicas confirmadas, sem redesenho geral nem itens transversais genéricos do checklist; custo: esses itens não são novas funcionalidades desta entrega.
- Não reescrever auditoria histórica; custo: snapshots antigos preservam o conteúdo que já tinham.
- Não acrescentar normalização RPC/HTTP sem divergência reproduzida; custo: a evidência de compatibilidade está nos testes, sem alteração comportamental dessas rotas.
- Indicador de atraso recalculado nos renders, sem timer novo; custo: uma tela imóvel precisa de um novo render/atualização para refletir a passagem do instante.
- Sem Docker, novas dependências, recursos pagos ou exportação de dados reais.
