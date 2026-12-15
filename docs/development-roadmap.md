# Roadmap de conclusão do gerenciamento

Registro histórico das avaliações de 10 e 14/12/2026. O [plano mestre vigente](MASTER_PLAN_STATUS.md#checkpoint-vigente) reúne prioridades, dependências, estado e retomada. As restrições abaixo descrevem as rodadas que produziram este registro.

Referência: `system-management-checklist.md`, selecionado pelo usuário em 10/12/2026.
Base: `5725038`, checkout inicialmente limpo. Execução autônoma autorizada pelo protocolo anexado.

## Plano técnico

1. Validar proteção de rascunhos com Navigation API indisponível: voltar/avançar, hash, saída da rota, permanecer, descartar e falha ao salvar. Acrescentar regressões em `tests/e2e/management-navigation-fallback.spec.ts`; corrigir apenas `use-management-navigation.ts` se houver falha reproduzida.
2. Confrontar os itens de layout do saguão com as correções e testes existentes. Executar regressões funcionais e responsivas locais do gerenciamento e dashboard.
3. Executar contratos, tipos, testes, verificação de migrações, build e orçamento (`npm run quality`). Investigar falhas antes de marcar itens como concluídos.
4. Registrar evidências atuais e limites nos documentos de progresso, dívida técnica e validação; reconciliar o checklist sem apagar o histórico.

## Critérios e restrições

Preservar rascunhos, contratos e identidade visual. Não instalar dependências, criar serviços pagos, exportar registros reais ou alterar produção. Testes usam o provider sintético local existente; isso não certifica RLS remoto. A política mínima validada nesta rodada será Chromium com API presente e ausente; suporte a outros motores requer execução própria e não será inferido.

## Revisão

Conferir especialmente histórico anterior sem índice, mudanças diretas de hash, rota externa ao gerenciamento, salvamento rejeitado e preservação do histórico ao permanecer. As fases 1–5 já implementadas não serão refeitas. Itens transversais são critérios de validação, sem autorização para redesenho indiscriminado.

## Evolução universal do Bifrost — 14/12/2026

Referência do [anexo original da evolução](plano-mestre-original.md). Auditoria local na base `5725038`. Os números abaixo seguem o anexo.

| Fase | Base encontrada | Trabalho e dependências |
|---|---|---|
| 0 · Estabilidade | Recompensas com RPC por personagem, fichas com revisão e cálculo em TS/SQL | Correções de leitura e resgate diário e de validação de fórmulas registradas no progresso. Auditoria mais ampla de fichas em aberto. |
| 1 · Motor de regras | Parser estruturado, aritmética, padrões e persistência de resultados | Comparações, referências a escolhas, recursos e progressão, modificadores permanentes, condições com duração em minutos e ativação por nível, saldo de recursos, valor base de atributo ou descanso. Recursos podem recuperar saldo ao descansar. Duração por turnos e rodadas segue em aberto. |
| 2 · Fichas | Editor visual e por etapas, composições, seleções, análise de impacto e histórico | Em aberto. Acrescentar permissões por campo no backend e integrar os componentes novos à definição versionada. Depende dos contratos da fase 1. |
| 3 · Ações e habilidades | Rolagem de mesa no saguão de voz com resolução via RPC | A ficha permite publicar ações com custo, limite de usos por descanso, rolagens configuráveis e condições de sucesso ou falha no próprio personagem. O jogador pode consultar o histórico privado e compartilhar uma rolagem na mesa de voz. Alvos e concessões de habilidades seguem em aberto. |
| 4 · Equipamentos | Inventário, comércio entre personagens, catálogo e estoque | Em aberto. Integrar slots e equipar/desequipar com cálculo e efeitos da fase 1. |
| 5 · Criação e progressão | Criação orientada pela ficha, fontes de XP e regras versionadas de progressão | Em aberto. Integrar escolhas, marcos, recursos e concessões às fases 1–4. |
| 6 · Combate | Salas e mesas, úteis como contexto de sessão | Em aberto. Encontros e estado transacional de participantes, turnos e rodadas. Depende de ações, condições e eventos. |
| 7 · NPCs e criaturas | Catálogo e entidades de sessão existentes, sem módulo dedicado encontrado | Em aberto. Criar definições reutilizáveis e instâncias com visibilidade e integração ao combate. |
| 8 · Economia | Moeda por sistema, carteiras, estoque, loja e histórico | Em aberto. Estender para múltiplas moedas sem reescrever os saldos existentes. |
| 9 · Missões | Agenda, participação, planos de recompensas e publicações da campanha | Em aberto. Criar objetivos, progresso, permissões e entregas de recompensa vinculados a ações e localidades. |
| 10 · Localidades | Administração de salas, permissões, presença, arquivo e restauração | Em aberto. Integrar NPCs, lojas, encontros e missões reaproveitando as entidades existentes. |
| 11 · Biblioteca | Histórico e restauração de definições de fichas | Em aberto. Exportar/importar definições versionadas com remapeamento de referências e proteção de dados da campanha. |
| 12 · Administração | Flags de módulos, papéis, sanções e auditoria | Em aberto para os módulos novos. A aplicação de permissões, isolamento e regras de auditoria é parte de cada fase. |

As validações registradas nesta rodada usaram processos nativos, PostgreSQL descartável em loopback e provedor sintético de navegador. A matriz tradicional, narrativa e autoral estava pendente ao fechar a rodada.

## Correspondência com o anexo original

O anexo foi recuperado em 15/12/2026 da conversa Codex **Evoluir plataforma Bifrost RPG**, na mensagem inicial com o arquivo `Texto colado.txt`. A [cópia versionada](plano-mestre-original.md) conserva o texto com finais de linha LF. SHA-256 da cópia `f76baa9e02ba902c67ca9421c26b121969881a28e34d507d237f46d84aae3e8e`.

Os 47 IDs são unidades do [plano vigente](MASTER_PLAN_STATUS.md). O anexo define fases e requisitos por seção. A coluna final identifica condições que a descrição curta do ID não explicita. Consulte essas condições no trecho do anexo antes de aceitar a fase. A correspondência é documental. Os estados e as evidências continuam no plano vigente.

| Fase e prioridade no anexo | Seção | IDs e requisitos a consultar no aceite |
| --- | --- | --- |
| 0 · Crítica | §7 | `F00-01` (§7.1) inclui distinguir os estados de recompensa. `F00-02`, `F00-03` (§7.2) incluem obrigatoriedade, remoção e troca de tipo de campo. `F00-04`, `F00-05`, `F00-06`, `F00-07`, `F00-08`, `F00-09` detalham ocorrências locais sob §7.3. |
| 1 · Crítica | §8 | `F01-01` (§8.1, §8.3) inclui referências a modificadores, limites, permissões, histórico e visualização de recursos. `F01-02` (§8.2–8.4) cobre modelo de valores e efeitos, incluindo prioridade, acumulação, origem, alvo e efeitos periódicos. `F01-03`, `F01-04`, `F01-06` (§8.5) cobrem gatilhos, com limites de execução e proteção contra ciclos. `F01-04`, `F01-05` (§8.4–8.5) cobrem durações por eventos, turnos e rodadas. |
| 2 · Alta | §9 | `F02-01` (§9.2) inclui permissões por papel, momento e tipo de alteração. `F02-02` (§9.1, §9.3, §9.5) inclui os componentes listados, pesquisa, edição em massa e visualização de dependências. `F02-03` (§9.4) inclui as apresentações de evolução e gerenciamento pelo mestre. |
| 3 · Alta | §10 | `F03-01` (§10.1, §10.3–10.4) cobre a definição e a rolagem. Confira metadados, fórmulas e permissões de ação. `F03-02` (§10.3) cobre histórico, chat e visibilidade pública ou privada. `F03-03` (§10.1, §10.4) cobre usos, desfechos e efeitos. `F03-04` (§10.1, §10.4) entrega o primeiro recorte de alvo. `F03-05` (§10.2) inclui origens de concessão e separação do estado individual. `F03-06`, `F03-07` (§10.1, §10.4) cobrem pré-requisitos e recarga. |
| 4 · Alta | §11 | `F04-01` (§11.1) inclui ocupação multisslot e requisitos. `F04-02` (§11.1, §11.4) inclui conjuntos, concessões e transferência de equipamento com remoção de efeitos. `F04-03` (§11.2–11.3) inclui efeitos e ações de consumíveis e propriedades tipadas opcionais. |
| 5 · Alta | §12 | `F05-01` (§12.1) inclui orçamentos, distribuição e custo de pontos, modelos, concessões e aprovação opcional. `F05-02` (§12.2) inclui progressão manual e por pontos, limite ou extrapolação de nível, ramificações e aprovação opcional. |
| 6 · Alta | §13 | `F06-01` (§13.1, §13.3) inclui ciclo completo do encontro, histórico e controles do mestre. `F06-02` (§13.1–13.4) inclui iniciativa configurável ou ausente, combate manual, interface sincronizada, revisão e reconexão. |
| 7 · Alta | §14 | `F07-01` (§14.1) inclui ficha, inventário, habilidades, efeitos e recompensas. `F07-02` (§14.2) inclui criação em lote, duplicação, independência de estado e arquivamento. |
| 8 · Média | §15 | `F08-01` (§15.1) inclui precisão, conversão, desativação e histórico por moeda. `F08-02` (§15.2) inclui preços, acesso, estoque independente, serviços e promoções. |
| 9 · Média | §16 | `F09-01` (§16.1–16.3) inclui tipos de missão, etapas, prazos e transições. `F09-02` (§16.2–16.3) inclui conclusão automática ou por aprovação e recompensa única. |
| 10 · Média | §17 | `F10-01` inclui hierarquia sem ciclos, conexões, mapas, regras de acesso e deslocamento e sigilo. `F10-02` inclui vínculos com eventos locais além das demais entidades. |
| 11 · Média | §18 | `F11-01` (§18.1–18.2) inclui visibilidade, clonagem, formato versionado e exclusão de dados privados por padrão. `F11-02` (§18.2–18.3) inclui comparação, análise de impacto e atualização controlada de derivados. |
| 12 · Transversal | §19 | `F12-01` (§19.1) inclui desativação sem perda de dados nem quebra de operações ativas. `F12-02` (§19.2–19.3) inclui papéis, permissões individuais e ferramentas administrativas conforme a necessidade. |
| Validação e continuidade | §§20–32 | `VAL-01` (§§20–26, §31) inclui os seis fluxos integrados e os três perfis com as configurações do §25. `VAL-02` detalha verificações de banco e integridade (§22, §24.4, §27). `VAL-03` detalha continuidade e fechamento (§§27–29, §§31–32). Publicação segue condicionada à autorização. |

A ordem operacional atual é a do checkpoint. A classificação por tarefa é local. O anexo classifica a Fase 1 como crítica, a Fase 7 como alta e permite ajustar a ordem conforme dependências justificadas (§30).

Para consultar um recorte, busque pelo título ou número da seção e leia até o próximo título pertinente. Exemplo para o piloto: `rg -n '^# 10\.|^## 10\.[14]\.' docs/plano-mestre-original.md`. Para evidências, busque o ID no status e o nome do incremento, teste ou migration no relatório histórico.
