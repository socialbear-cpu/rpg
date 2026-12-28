# RPG-7 — evolução do Bifrost

Tarefa complexa em `codex/codice-redesign`, base `861f2fc`. Entrega para a main. Migrações 142–158 aplicadas em produção no rpg_db e conferidas por SHA-256. Mantidos o alinhamento anterior da 141 e o relatório QA-141. Os pares de migrações ficam em `database/migrations` e `supabase/migrations`, com hashes em `database/migration-map.json`.

## Ordem e escopo

1. **Criação e QA.** Acesso público, por convite, por aprovação ou por senha já na criação. A função da migração 142 desfaz a criação se a política falhar. Ajustes de rótulos, contratos e testes, incluindo as permissões de ficha e de eventos.
2. **Entrada do dono.** A migração 159 retira a narração e as pausas do antigo saguão. O dono entra diretamente em Chat no gerenciamento, sem personagem. A opção de jogar com personagem permanece. Personalização e arbitragem ficam em **Comandos → Ambiente e duelos do chat**. Mensagens anteriores são preservadas.
3. **Chat.** As sugestões de / e @ usam o chat selecionado. A lista mostra iniciais, nomes, cargos e atividade nos últimos 90 segundos. O servidor envia sinais SSE sem conteúdo e a leitura repete a autorização. Servidores diferentes sincronizam por consulta periódica. Migrações 144 e 156, `frontend/src/server/chat-updates.ts`, `frontend/src/fastify-request.ts` e `frontend/src/features/chats`.
4. **Regras de comando.** O editor permite restringir por chat, cargo, nível e classe (atributo classe ou class), definir intervalo, custo, dado, chance e resultados. Uma tentativa válida com resultado negativo consome o custo. Falha de execução desfaz a transação. XP exige uma fonte personalizada ativa. Migrações 145 e 150.
5. **Arena.** O duelo imediato preserva as duas vagas. No duelo com aceite, o convite dura cinco minutos. Há ações livres ou alternadas, escudo, PV e PM próprios da arena, desistência, término por derrota, ranking opcional e arbitragem pelo mestre. O painel lista até 50 partidas por chat. Pontos de aposta não são conversíveis em moeda e começam em 100 por personagem. As duas partes confirmam o mesmo valor antes do ataque. Equipes de 2 a 4 por lado usam uma arena imediata com PV comuns, sem apostas ou turnos. Migrações 146, 149, 151 e 152.
6. **Integrações.** Execução de missões públicas, fala de NPC visível, entrega de itens, economia, viagem e recursos. Migrações 147, 150 e 155. O servidor respeita os módulos ativos e mantém dados privados de NPCs fora da mensagem.
7. **Personalização e comunidade.** Tema, regras, aviso fixado, busca no histórico, perfis privados por padrão, galeria, grupos abertos por nome de guilda, conquistas e reputação derivadas das missões públicas e vitórias classificadas. A galeria aceita até seis URLs HTTPS. O perfil guarda os últimos 20 registros de biografia, guilda e visibilidade. Missões semanais renovam segunda-feira UTC. Bestiário pesquisável, visão de requisitos de habilidades, materiais, ferramentas, lojas com NPC, leilões condicionais de uma hora, eventos aleatórios, desbloqueio de chat e avisos de desafio. PWA com página de reconexão sem cache de dados privados. Migrações 148 e 153–158.

Contratos em `packages/contracts/src`, rotas em `backend/src/modules/{chats,game-systems,missions,store}` e documentação em `backend/src/http/response-documentation.ts`. Outras telas em `frontend/src/features/{missions,notifications,store,entity-library,characters,system-lobby}`. Testes em `backend/test`, `frontend/test`, `tests/e2e` e `supabase/tests`.

## Guia rápido

No gerenciamento do chat, escolha **Comandos**, configure o efeito e salve. As respostas admitem `{alvo}`. Com regras, também admitem `{personagem}` e `{dado}`.

| Exemplo | Configuração |
| --- | --- |
| `/x1 @Luna Azul` | Arena 1×1 com aceite. Responder no chat de origem com `/aceitar @Nome` ou `/recusar @Nome`. |
| `/grupo @Aliado \| @Rival A \| @Rival B` | Arena 2×2. Os aliados vêm primeiro e cada personagem precisa pertencer a uma conta distinta. |
| `/treinar` | Fonte personalizada de XP e intervalo de 3600 segundos. |
| `/descansar` | Duas linhas na sequência, `restaurar vida 10` e `restaurar mana 5`. As chaves devem existir na ficha. |
| `/curar @Luna Azul` | Sequência `curar vida 8` e custo de mana configurado no editor. |
| `/forjar` | Uma linha por ação, `material ferro`, `ferramenta martelo` e `item espada`. Use os identificadores dos itens do sistema. |
| `/explorar` | `evento Neblina\|Chuva\|Sol`, chance, texto de falha e uma missão pública opcional. |
| `/viajar` | Sequência `viajar Porto`. Para conceder acesso, configure primeiro `revelar UUID_DO_CHAT`. É uma permissão para a conta, preservando as restrições individuais já existentes. |

Em um duelo com aceite, use `/atacar`, `/magia`, `/defender`, `/placar`, `/desistir` e `/apostar 10`. O comando `/ranking` é do chat de origem. No leilão, uma pessoa precisa selecionar **Concluir leilão** após o prazo. A oferta não reserva fundos ou itens. A conclusão verifica novamente ambos e cancela a venda se faltarem.

## Verificações

Logs locais em `.test-tools`. QA inicial com nove arquivos SQL e oito cenários Chromium corrigidos (saída 0, phase-1a e phase-1e2e). Os ajustes dos testes de configuração e concatenação de JSON aparecem em phase-4a e phase-4b (saída 1), seguidos de phase-4c (saída 0). O envio simples voltou a omitir regras vazias após falha no teste do editor, coberto em phase-7settings (saída 0). O primeiro Chromium amplo encontrou duas expectativas antigas de navegação em templates e uma omissão de ambiente (phase-release-e2e, saída 1). A correção dos padrões de URL precisou de um ajuste de sintaxe (rpg7-chromium, saída 1). O teste com PostgreSQL descartável foi habilitado e passou (phase-rolls, saída 0).

### Validação da entrega

- `npm run contracts:generate`, `npm run typecheck` — saída 0 em rpg7-types.log. A checagem de contratos informou 337 tipos HTTP verificados em rpg7-contracts.log, sem código de saída retornado pelo terminal até o registro.
- `node database/verify-migrations.mjs`, `node --test database/tests/migration-map.test.mjs`, `node scripts/quality/check-client-contracts.mjs` e `git diff --check` — saída 0.
- `node .test-tools/bifrost-pgtap.mjs` no PostgreSQL local — 134/134 arquivos, saída 0 em phase-verified-sql.log. Verificações adicionais de comerciante, desgaste e desbloqueio nos arquivos 142 e 055 passaram (phase-merchant-proof.log e phase-tool-proof.log). Os testes com exceções SQL usam asserções além das contadas pelo leitor TAP.
- `vitest run --maxWorkers=2` em frontend — 715/715, saída 0 em phase-verified-ui.log. Mesmo comando em backend — 720/720, saída 0 em phase-verified-api.log.
- `npm run test:e2e -- --reporter=list -g …` repetiu nove cenários no build atualizado. Oito passaram, incluindo os dois de templates. O servidor sintético perdeu o estado de pausa ao receber a atualização SSE (rpg7-browser.log, saída 1). Com persistência por sistema no provedor de teste, `node .test-tools/bifrost-native-e2e.mjs -g …` passou nos quatro cenários de mestre com recarga, manifesto, importação e clonagem (rpg7-recheck.log, saída 0). Os 112 cenários têm evidências de sucesso em execuções combinadas. O conjunto completo não foi repetido em uma única execução final.

### Limites e continuidade

A escolha de perfil publicado não expõe campos da ficha privada. As guildas são agrupamentos abertos sem hierarquia. A árvore representa os requisitos e as ações da ficha existente. A presença indica atividade recente. A sincronização imediata de SSE é local ao processo e a PWA exige rede para jogar. Os testes de interface usam provedor sintético, exceto o cenário isolado de rolagens que usa o PostgreSQL local. Não houve validação com duas contas no ambiente público. A validação em produção cobriu o histórico e a estrutura do banco. O fluxo com duas contas foi exercitado em ambiente isolado.
