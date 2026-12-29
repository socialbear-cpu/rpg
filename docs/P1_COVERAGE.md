# Cobertura da P1 por rota

Base local `main` em `b013d6b`, com as mudanças da sessão. [Checkpoint e estados oficiais](MASTER_PLAN_STATUS.md#checkpoint-vigente) · [Critérios da P1](ORGANIZATION_PLAN.md#4-execução) · [Comandos de teste](TESTING.md).

## Alcance

A matriz compara os caminhos visitados com os arquivos `frontend/app/**/page.tsx`. São 18 entradas, incluindo três redirecionamentos, em Chromium a 360 e 1440 px. Cada passagem verifica resposta final, destino, ausência de página de erro conhecida, largura do documento, primeiro Tab e respostas HTTP 5xx em fetch e XHR até a estabilização da página. Usa uma conta sintética autenticada após visitar as três páginas públicas.

As capturas mostram a área visível da janela. O primeiro Tab confirma que um elemento com dimensões recebeu foco. A navegação completa, a aparência do indicador de foco, o contraste, o zoom e o funcionamento de cada painel exigem verificações adicionais. Os testes de fluxo abaixo complementam a matriz e incluem evidências anteriores registradas no plano.

## Matriz

As suítes citadas ficam em `tests/e2e/*.spec.ts` ou `frontend/test/*.test.*`. Na coluna de pendências, “conferir” indica falta de evidência suficiente no recorte consolidado.

| Rota | Evidência além da abertura | O que falta conferir |
| --- | --- | --- |
| `/` | Login sintético em `p1-continuity`. A consulta sem sessão recebeu 401 antes do login. | Percorrer cadastro inicial e recuperação por teclado, incluindo retorno após erro. |
| `/termos` | `legal-navigation` verifica destinos do índice, contato e links. | Percorrer âncoras e voltar à entrada com teclado e zoom. |
| `/privacidade` | Mesma suíte de navegação legal. | Conferir foco após saltos do índice e retorno à página anterior. |
| `/dashboard` | `dashboard` cobre busca, papéis, filtros, histórico e personagens por sistema. | Unir conta sem sistemas, primeiro cadastro, notificação e retorno em uma jornada. |
| `/dashboard/systems/new` | `system-management-phase3` cobre ida e volta, descarte, ficha e falha de capa sem recriar o sistema. | Conferir saída por cabeçalho e histórico quando há alterações. |
| `/dashboard/systems/[systemId]/manage` | `system-management`, `management-navigation-fallback`, fases 3 e 4 e `configurable-storefronts` cobrem papéis, histórico, edição e falhas. | Cinco pares verificados em `codex-paths`. Nomes e agrupamentos finais dependem de ORG-04. |
| `/account-settings` | `profile-account` cobre nova consulta após falha. `account-settings-loader` cobre conta inativa. | Conferir formulários de confirmação e titularidade com dados simulados. |
| `/security` | `?manage=1` e recuperação após falha de leitura dos autenticadores em `profile-account`. | Conferir código inválido, cancelamento e retorno ao destino anterior em sessão sintética. |
| `/profile` | `profile-account` cobre descarte, foco e repetição isolada da troca de @. | Conferir saída pelo cabeçalho e retorno com alterações pendentes. |
| `/players/[username]` | A matriz visita o próprio usuário. `public-profile-navigation` cobre respostas atrasadas ao mudar de perfil. | Visitar outra conta, convite, mensagem e perfil indisponível pelo teclado. |
| `/friends` | `social-recovery` mantém a busca ao repetir a leitura. | Conferir pedidos e convites vazios, erro parcial e retorno após resposta. |
| `/messages` | Redireciona para `/dashboard`. `social-recovery` cobre o painel e falha de leitura após envio confirmado. | Conferir abertura pela notificação, conversa correta e foco ao fechar. |
| `/trading` | `social-recovery` cobre inventário, quantidades, revisão, caixa vazia e falha de leitura. | Conferir contraproposta e troca de sistema sem transportar seleção. |
| `/systems/[systemId]/characters` | `p1-continuity` e fase 3 cobrem convite, seleção, validação, cancelamento e nova tentativa. | Conferir acesso revogado durante a criação e retorno seguro à seleção. |
| `/systems/[systemId]/home/[characterId]` | `p1-continuity`, `locality-navigation` e `room-encounter` cobrem mapa e encontro ativo com duas contas em Chat e Mesa, incluindo repetição da ação e recarga. | Validar o retorno à Biblioteca e o isolamento entre campanhas. |
| `/systems/[systemId]/rooms` | Redireciona ao Códice em `#localities`, com testes complementares em `system-rooms-navigation`. | Conferir link direto restrito e Voltar sem ciclo. |
| `/systems/[systemId]/master` | Redireciona ao mesmo destino. `system-management` cobre o atalho do dono sem personagem. | Repetir com moderador e jogador sem acesso. |
| `/systems/[systemId]/lobby-settings` | `lobby-creator-tools` cobre ferramentas por papel. | Conferir a página inteira como dono, moderador e jogador, com falha e retorno. |

## Pendências técnicas em ordem de prioridade

Ordem proposta pelo risco de acesso indevido, consumo repetido e perda de contexto. As verificações usam contas sintéticas e podem avançar antes da escolha de navegação.

1. **ORG-07 e ORG-09 · Retorno bloqueado.** Em Chromium, Biblioteca → Meus personagens → Runa → Ficha → Carteira → Escape → Voltar chega a `/dashboard#characters`, mas o saguão de Runa continua visível após 8 s. Reproduzido também com entrada direta pelo fragmento. Verificar a restauração da rota antes de validar a sequência Órbita → Lunar → Órbita e a rejeição de personagem de outra campanha. Sem evidência de leitura cruzada até aqui.
2. **ORG-06 · Entrada e retorno.** Completar a jornada de conta nova até a primeira campanha e a abertura de notificações com retorno ao destino correto. Incluir perfil de terceiro, estados vazios e links legais.
3. **ORG-09 · Revisão visual e teclado.** Priorizar as lacunas da matriz por painel. Registrar foco visível, Escape, zoom, contraste, textos longos e falhas. Comparar capturas equivalentes com a base anterior quando disponível. No saguão, repetir normal, ampliado e voz em 360, 390, 768, 1024 e 1440 px. As capturas da P0 não comprovam a versão atual.

**Dependência humana.** ORG-04 ainda requer participantes e registro de primeiro clique, conclusão, desvios e ajuda para escolher a posição de Comércio e os nomes. A escolha afeta o fechamento de ORG-05/06/07 e a revisão final de ORG-09/11. ORG-08 e ORG-10 seguem concluídas localmente. Preservar a suspensão de VAL-02 e o escopo da P2.

## Evidências desta rodada

- A execução inicial completou a navegação, mas registrou 500 em Conta, Trocas e saguão nas duas larguras. O provedor local não respondia a `get_my_account_settings`, `get_trade_offers` e à leitura de `system_lobby`. Foram incluídas respostas sintéticas para essas consultas. As listas de ofertas e salas nessa amostra estão vazias. A matriz agora falha em respostas 5xx de fetch e XHR.
- A execução final registrou 36 visitas, uma por rota e largura, sem 5xx. A entrada sem sessão retornou 401 na consulta de sessão. O alerta em `/messages` anunciava “Explorar sistemas” após o redirecionamento. O número de títulos e alertas auxilia a inspeção, sem determinar aprovação.
- Foram aprovados 10 cenários Chromium, incluindo duas varreduras, duas contas, convites, conta e recuperação social, e 47 testes Vitest complementares em 11 arquivos. As respostas simuladas não verificam o backend de produção. Não há evidência de comparação visual completa antes e depois das 18 rotas.
- Logs locais na pasta `.test-tools` em `p1-coverage-detail.log`, `p1-coverage-final.log` e `p1-coverage-ui.log`. As pastas `p1-coverage` e `p1-coverage-final` registram a mudança do provedor nesta rodada. Cada captura mostra a janela antes de Tab. Não versionar dados de sessões reais.

## Isolamento e permissões

- Playwright local em `tests/e2e/p1-continuity.spec.ts` confirmou os três links de gestão para proprietário, moderador e jogador. Na recuperação de foco com respostas simuladas, o Códice preservou o rascunho com papel estável, fechou o editor após rebaixamento e negou acesso após revogação. As configurações do saguão negaram acesso mesmo com vínculo em outro sistema.
- A primeira campanha confirmou personagem, sala, gestão e saldo. O teste `P1 isolation` permanece falhando no retorno à Biblioteca. A segunda campanha e o link incompatível ainda não foram exercitados nesse fluxo. Evidências locais em `.test-tools/p1-iso-{campaign,check}.log`.

## ORG-11 · Encontro com duas contas

- Em cada modalidade, Bruma e Luar abriram o mesmo encontro ativo em sessões separadas. Só o responsável viu Avançar turno. As duas fichas compactas exibiram Vigor e o cartão de Investida sem o campo Segredo, reservado ao mestre.
- O teste descartou a resposta após a execução e repetiu o pedido. A rolagem permaneceu em 6 + 3 = 9. O provedor registrou um recibo, Energia de 5 para 3, Foco ativo na revisão 1 e um uso com prazo inalterado. A ação voltou a ficar disponível após o prazo. Luar manteve 5 de Energia e nenhum uso ou efeito.
- Escopo local com encontro e permissões simulados no navegador, requisições da ação processadas pelo provedor sintético e recarga acelerada. Os testes não comprovam autorização no banco real nem sincronização em tempo real. ORG-11 continua parcial pela dependência de ORG-07 e da revisão final com participantes.

## ORG-05 · Equivalência do Códice

| Link antigo | Menu atual | Ação verificada nas duas entradas |
| --- | --- | --- |
| `#settings/invites` | Pessoas → Convites | Convidar um amigo por 168 horas |
| `#community/requests` | Pessoas → Pedidos de entrada | Aprovar com resposta |
| `#game/currencies` | Economia → Moedas | Criar Rubis |
| `#sheet` | Fichas | Publicar ficha com Vigor |
| `#game/entities` | Mundo → NPCs e criaturas | Salvar Guardiã como criatura |

O proprietário chegou ao mesmo destino pela busca, pelo link e pelo menu. Cada par verificou Voltar, a indicação da seção ativa e a preservação do rascunho ao usar Voltar pelo menu ou Avançar após abrir o link direto. Para os cinco links, o moderador ficou limitado ao Chat e o jogador recebeu acesso negado. Moedas também cobriu descarte na troca de seleção e salvamento antes de sair.

Evidência de interface em Chromium local com contas sintéticas. Convites, pedidos, moedas e criaturas usam respostas simuladas no navegador. A publicação usa o provedor local. A avaliação com participantes continua em ORG-04.
