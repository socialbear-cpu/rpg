# Avaliação do backend — seção 3.4

Data: 2026-12-04. Escopo aprovado: diagnóstico local, sem implementação de services ou alteração de regras.

## Decisão

Preservar a arquitetura modular atual. Nos caminhos inspecionados, não foi identificada coordenação de regras de negócio na aplicação que justifique introduzir services agora. As mutações críticas estão concentradas em RPCs; criar uma camada que apenas encaminhe essas chamadas aumentaria a fragmentação sem benefício demonstrado.

Isso não significa que todas as fronteiras sejam uniformes ou que todos os contratos estejam completos. As diferenças confirmadas abaixo podem orientar recortes futuros, com proposta, testes e aprovação próprios.

## Mapa de responsabilidades

O inventário de `backend/src/modules/` contém 18 diretórios de domínio, sem camada de services. O domínio social inclui também o plugin de perfil público.

| Fronteira | Responsabilidade observada | Avaliação |
| --- | --- | --- |
| `register-app.ts` e `http/route-options.ts` | Registro de plugins, opções HTTP, autenticação e políticas transversais | Manter fora de services de domínio |
| Routes | Parsing de parâmetros/corpos, autorização da operação, status HTTP e mensagens | Coerente nos módulos estruturados; existem chamadas diretas de RPC |
| Schemas | Validação Zod e contratos de entrada/saída; JSON Schemas HTTP em sistemas | Preservar distinção entre validação em runtime e documentação HTTP |
| Repositories | Consultas, RPCs, composição de resultados e validação de respostas | Estrutura predominante, sem necessidade comprovada de outro intermediário |
| Funções SQL | Coordenação de mutações críticas, verificações e mecanismos transacionais | Preservar esta fronteira; não deslocar transações para Node |

Quatorze diretórios possuem arquivos de routes, schema e repository: chats, daily-login, experience, game-systems, lobby-presence, lobby-settings, notifications, profile, social, store, system-events, system-membership, trading e voice-lobby. Account, direct-messages, social-groups e health possuem apenas arquivo de routes. Ausência de repository em health não caracteriza problema; quantidade de arquivos não é critério de aceite.

## Caminhos avaliados

| Caminho | Evidência local | Consequência arquitetural |
| --- | --- | --- |
| Trocas | `trading.repository.ts` chama RPCs e valida resultados com Zod; rotas traduzem resultados para HTTP | Não há sequência de escritas na aplicação a ser coordenada por service |
| Loja | Compra por `purchase_store_product`; catálogo reúne consultas de leitura | Composição de catálogo não exige mover a compra para Node |
| Calendário | Repository reúne sistemas/personagens e estados; resgate por `claim_daily_login_reward` | Eventual extração da composição de leitura precisa de benefício concreto, como reuso; não demonstrado agora |
| Sistemas/fichas | Repository encapsula criação e perfil; rota de atualização da ficha chama RPC diretamente e valida saída | Inconsistência localizada de acesso a dados, sem evidência de necessidade de service |
| Eventos | Início usa um `UPDATE` condicionado a `started_at IS NULL`, seguido de leitura quando necessário | A mutação é condicional no banco; não é uma sequência desprotegida de leitura seguida de escrita |
| Perfil | Atualização por RPC seguida de leitura do perfil | Leitura após escrita não constitui coordenação de múltiplas mutações |
| Grupos sociais | Rotas selecionam ação e invocam `social_groups_action`; parsing de respostas fica local | Separação de arquivos pode ser avaliada por manutenção; não cria razão para service |
| Conta | Cada ação chama uma RPC e traduz status | Regras de transferência permanecem no SQL, apesar da concentração de contratos e transporte no mesmo arquivo |

## Operações críticas: evidência estática

As referências são ao histórico SQL local, não a uma consulta do catálogo implantado. Migrações posteriores podem envolver essas funções; a tabela não certifica quais versões estão ativas em qualquer ambiente.

| Operação | Referência | Mecanismo observado |
| --- | --- | --- |
| Aceitar troca | `012_character_item_trading.sql`, `respond_to_trade_offer` | Bloqueio da oferta e de inventário com `FOR UPDATE`, alterações dentro da função |
| Comprar produto | `018_system_store_economy.sql`, `purchase_store_product` | Bloqueio da carteira com `FOR UPDATE`, coordenação da compra na função |
| Resgatar recompensa | `034_daily_login_per_character.sql`, `private._claim_daily_login_reward` | Restrição única personagem/sistema/data e `ON CONFLICT ... DO NOTHING`, com alteração de inventário na função |
| Aceitar transferência | `035_account_settings.sql`, `accept_system_owner_transfer` | Bloqueio do pedido com `FOR UPDATE`, coordenação no banco |
| Alterar grupo social | `041_player_messages_and_room_permissions.sql`, `private.social_groups_action` | Bloqueio do grupo com `FOR UPDATE` nas ações correspondentes |

A migração local `055_daily_login_xp_response.sql` é preparação de outra etapa; sua presença não demonstra aplicação permanente. Nenhum SQL foi executado nesta avaliação. Inspeção de locks e restrições não substitui ensaio de concorrência, auditoria completa das funções ou validação do upgrade legado.

## Diferenças confirmadas e prioridade

1. **Validação de respostas de RPC desigual.** Trading valida resultados com schemas; direct-messages verifica apenas se a lista de conversas é array e espalha `data?.messages ?? []` sem validar os elementos ou o contêiner de mensagens. Account utiliza casts em resultados e public-profile retorna partes de payload sem validação equivalente. Isso limita a detecção de contratos divergentes. Não foi reproduzido retorno malformado de produção; é uma lacuna confirmada de validação, não um incidente comprovado.
2. **Acesso a dados em algumas rotas.** Account, direct-messages, social-groups, public-profile e a atualização de ficha em game-systems fazem chamadas de RPC diretamente. Uma extração futura deve preservar os status, campos, mensagens e autorização atuais. Mover chamadas mecanicamente para services não resolveria a lacuna de contratos.
3. **Políticas de autorização distintas.** Loja admite proprietário ou administrador da plataforma; criação de chat exige associação explícita de proprietário. Unificar esses helpers sem especificação poderia mudar permissões. Não propor um service genérico de autorização por mera semelhança.

A validação de respostas é candidata a um recorte futuro da frente de contratos da seção 3.2: primeiro caracterizar respostas válidas e status, depois testar payloads inválidos. Não foi implementada ou implicitamente aprovada nesta avaliação. A cobertura de OpenAPI continua uma pendência registrada no diagnóstico de contratos.

## Verificação e limites

Comando executado:

```text
npm test --workspace @rpg/backend -- test/trading.routes.test.ts test/store.routes.test.ts test/daily-login.routes.test.ts test/social-groups.routes.test.ts test/game-systems.routes.test.ts test/system-events.routes.test.ts
```

Resultado: **6 arquivos e 102 testes aprovados**, saída 0. O pretest também compilou o pacote de contratos. Os testes usam a infraestrutura local e doubles de Supabase; validam os cenários HTTP cobertos, não as transações reais. Não foi executada a suíte completa, nem foram produzidas novas evidências de concorrência, Auth real ou comportamento em produção. `git diff --check` aprovado após a inclusão deste relatório.

Não houve mudança de código, dependências, contrato, SQL, infraestrutura ou configuração. Sem Docker, banco remoto, deploy, commit ou push. O inventário operacional privado não foi lido nem incluído. Os gates operacionais das fases anteriores continuam sujeitos aos seus relatórios.

Aceite da avaliação: responsabilidades mapeadas, operações críticas rastreadas localmente, diferenças confirmadas separadas de hipóteses e nenhuma nova camada introduzida sem justificativa. Reversão: remover apenas este relatório; preservar todos os diffs anteriores da árvore de trabalho.

## Próxima proposta — avaliação da organização, seção 3.5

Complexidade: pequena para o inventário; qualquer limpeza será proposta separadamente.

| Item | Proposta |
| --- | --- |
| Problema | Identificar artefatos temporários, protótipos e análises que não devem acompanhar o produto |
| Evidência inicial | Há documentação e artefatos de apoio de etapas anteriores; utilidade e rastreamento precisam ser conferidos |
| Arquivos | Inventário de `.ua/`, `.superpowers/`, `work/`, temporários, protótipos, análises e regras do `.gitignore`, quando presentes |
| Causa | Acúmulo possível durante desenvolvimento; nenhum descarte presumido |
| Entrega | Classificação fundamentada de manter, ignorar ou propor remoção, com referências de uso |
| Alternativas | Manter tudo; ignorar apenas novos artefatos locais; remover materiais comprovadamente dispensáveis após aprovação |
| Riscos | Perda de referências úteis ou exposição de dados locais; não abrir o inventário privado nem reproduzir segredos |
| Dependências | Apenas árvore local e metadados Git; sem infraestrutura adicional |
| Verificação | Rastreio de referências, estado versionado/ignorado e regras de exclusão; não alterar arquivos ou histórico nesta avaliação |
| Aceite | Lista concreta e revisável, documentação útil preservada e propostas de `.gitignore` separadas de qualquer remoção |

O plano mestre exige aprovação antes de avançar. Esta proposta autoriza somente a avaliação quando aprovada; não constitui autorização de exclusão, limpeza de histórico ou implementação das sugestões acima.
