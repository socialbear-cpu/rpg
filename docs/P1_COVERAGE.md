# Cobertura da P1 por rota

Base local `main` em `b013d6b`, com as mudanças da sessão. [Checkpoint e estados oficiais](MASTER_PLAN_STATUS.md#checkpoint-vigente) · [Critérios da P1](ORGANIZATION_PLAN.md#4-execução) · [Comandos de teste](TESTING.md).

## Alcance

A matriz compara os caminhos visitados com os arquivos `frontend/app/**/page.tsx`. São 18 entradas, incluindo três redirecionamentos, em Chromium a 360 e 1440 px. Cada passagem verifica resposta final, destino, ausência de página de erro conhecida, largura do documento, primeiro Tab e respostas HTTP 5xx em fetch e XHR até a estabilização da página. Usa uma conta sintética autenticada após visitar as três páginas públicas.

As capturas mostram a área visível da janela. O primeiro Tab confirma que um elemento com dimensões recebeu foco. A navegação completa, a aparência do indicador de foco, o contraste, o zoom e o funcionamento de cada painel exigem verificações adicionais. Os testes de fluxo abaixo complementam a matriz e incluem evidências anteriores registradas no plano.

## Matriz

As suítes citadas ficam em `tests/e2e/*.spec.ts` ou `frontend/test/*.test.*`. Na coluna de pendências, “conferir” indica falta de evidência suficiente no recorte consolidado.

| Rota | Evidência além da abertura | O que falta conferir |
| --- | --- | --- |
| `/` | Login sintético em `p1-continuity`. A consulta sem sessão recebeu 401 antes do login. | `first-campaign` cobre cadastro imediato ou pendente, retorno pelo link e recuperação após falhas simuladas na solicitação e na alteração da senha. |
| `/termos` | `legal-navigation` verifica destinos do índice, contato e links. | Sete destinos, foco, histórico e retorno ao acesso validados em quatro cenários. |
| `/privacidade` | Mesma suíte de navegação legal. | Sete destinos, foco, histórico e retorno ao acesso validados em quatro cenários. |
| `/dashboard` | `dashboard` cobre busca, papéis, filtros, histórico e personagens por sistema. | Jornada integrada em `first-campaign`. Busca e filtros verificados com teclado e zoom nativo. |
| `/dashboard/systems/new` | `system-management-phase3` cobre ida e volta, descarte, ficha e falha de capa sem recriar o sistema. | Saída por cabeçalho e histórico validada em Chromium com e sem a API de navegação. |
| `/dashboard/systems/[systemId]/manage` | `system-management`, `management-navigation-fallback`, fases 3 e 4 e `configurable-storefronts` cobrem papéis, histórico, edição e falhas. | Cinco pares verificados em `codex-paths`. Histórico e recuperação de templates cobertos localmente. Nomes e agrupamentos finais dependem de ORG-04. |
| `/account-settings` | `profile-account` cobre nova consulta após falha. `account-settings-loader` cobre conta inativa. | Confirmações isoladas, exclusão bloqueada por titularidade, senha divergente e transferências obsoletas verificadas em sessão sintética. |
| `/security` | `?manage=1` e recuperação após falha de leitura dos autenticadores em `profile-account`. | Configuração, código inválido, cancelamento e retorno à conta em 360 px e zoom nativo de 200% e 400%. Falhas, ajuda, reserva e cancelamento da remoção por teclado nos dois níveis de zoom. |
| `/profile` | `profile-account` cobre descarte, foco e repetição isolada da troca de @. | Cabeçalho e histórico protegidos durante a edição. Descarte explícito e retorno sem gravação validados. |
| `/players/[username]` | A matriz visita o próprio usuário. `public-profile-navigation` cobre respostas atrasadas ao mudar de perfil. | `first-campaign` verifica terceiro, abertura de convite e conversa, foco após Escape e perfil indisponível. Guidepup validou convite, conversa, mural e retorno do foco em 360 e 1440 px. Falta a fala nativa. |
| `/friends` | `social-recovery` mantém a busca ao repetir a leitura. | Pedidos e convites com carregamento independente, erro parcial, repetição isolada, estados vazios e foco após resposta. |
| `/messages` | Redireciona para `/dashboard`. `social-recovery` cobre o painel e falha de leitura após envio confirmado. | Abertura pelo sino, teclado, rascunhos e foco em 360 e 1440 px. Anúncios verificados com Guidepup virtual. |
| `/trading` | `social-recovery` cobre inventário, quantidades, revisão, caixa vazia e falha de leitura. | Contraproposta, foco, saída, personagem indisponível e troca de sistema sem transportar seleção verificados. |
| `/systems/[systemId]/characters` | `p1-continuity` e fase 3 cobrem convite, seleção, validação, cancelamento e nova tentativa. | Acesso revogado e retorno à seleção verificados no envio, cancelamento e foco. |
| `/systems/[systemId]/home/[characterId]` | `p1-continuity`, `locality-navigation` e `room-encounter` cobrem mapa, encontro com duas contas e painéis de ficha, inventário e loja. | Conversas, foco, ícones, buscas e dicas amostrados. Rolagem por teclado até o fim dos três painéis com zoom nativo de 200% e 400%. |
| `/systems/[systemId]/rooms` | Redireciona ao Códice em `#localities`, com testes complementares em `system-rooms-navigation`. | Voltar e Avançar nos três papéis. Saída com rascunho sem Navigation API. |
| `/systems/[systemId]/master` | Redireciona ao mesmo destino. `system-management` cobre o atalho do dono sem personagem. | Voltar e Avançar nos três papéis, inclusive saída pelo botão de acesso negado. |
| `/systems/[systemId]/lobby-settings` | `lobby-creator-tools` cobre ferramentas por papel. | Três papéis, revogação, erro, repetição e retorno à galeria verificados em Chromium. |

## Pendências técnicas em ordem de prioridade

Fila após os testes de isolamento, encontros, navegação e notificações. As verificações usam contas sintéticas e podem avançar antes da escolha de navegação.

1. **ORG-09 · Mapa e rotas.** Exclusão, revogação e histórico verificados na árvore principal. Fala nativa de Perfil e Mensagens pendente de sessão com leitor disponível.
2. **ORG-09 · Demais rotas.** Avançar nas lacunas da matriz por painel. O primeiro Tab e a largura do documento não comprovam o percurso completo pelo teclado.

**Dependência humana.** ORG-04 ainda requer participantes e registro de primeiro clique, conclusão, desvios e ajuda para escolher a posição de Comércio e os nomes. A escolha afeta o fechamento de ORG-05/06/07 e a revisão final de ORG-09/11. ORG-08 e ORG-10 seguem concluídas localmente. Preservar a suspensão de VAL-02 e o escopo da P2.

## Evidências desta rodada

- A execução inicial completou a navegação, mas registrou 500 em Conta, Trocas e saguão nas duas larguras. O provedor local não respondia a `get_my_account_settings`, `get_trade_offers` e à leitura de `system_lobby`. Foram incluídas respostas sintéticas para essas consultas. As listas de ofertas e salas nessa amostra estão vazias. A matriz agora falha em respostas 5xx de fetch e XHR.
- A execução final registrou 36 visitas, uma por rota e largura, sem 5xx. A entrada sem sessão retornou 401 na consulta de sessão. O alerta em `/messages` anunciava “Explorar sistemas” após o redirecionamento. O número de títulos e alertas auxilia a inspeção, sem determinar aprovação.
- Foram aprovados 10 cenários Chromium, incluindo duas varreduras, duas contas, convites, conta e recuperação social, e 47 testes Vitest complementares em 11 arquivos. As respostas simuladas não verificam o backend de produção. Não há evidência de comparação visual completa antes e depois das 18 rotas.
- Logs locais na pasta `.test-tools` em `p1-coverage-detail.log`, `p1-coverage-final.log` e `p1-coverage-ui.log`. As pastas `p1-coverage` e `p1-coverage-final` registram a mudança do provedor nesta rodada. Cada captura mostra a janela antes de Tab. Não versionar dados de sessões reais.

## Isolamento e permissões

- Playwright local em `tests/e2e/p1-continuity.spec.ts` confirmou os três links de gestão para proprietário, moderador e jogador. Na recuperação de foco com respostas simuladas, o Códice preservou o rascunho com papel estável, fechou o editor após rebaixamento e negou acesso após revogação. As configurações do saguão negaram acesso mesmo com vínculo em outro sistema.
- Após a correção do histórico da Biblioteca na ORG-06, `P1 isolation` passou na sequência Órbita → Lunar → Órbita. O teste confirmou personagens, saldos, salas e gestão por campanha, além da rejeição de um personagem de outro sistema. A falha anterior fica registrada em `.test-tools/p1-iso-check.log`.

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

## ORG-06 · Primeira campanha e notificações

- Em 360 e 1440 px, Nova se cadastrou com sessão sintética imediata, conferiu sistemas, personagens e notificações vazios, explorou Órbita de Aço, criou Aurora e entrou no saguão. No painel, marcou o comunicado como lido uma vez, abriu a seleção, voltou a Meus sistemas e entrou novamente com a mesma personagem. O convite direto também passou nas duas larguras.
- Comunicados e aprovações de entrada válidos oferecem o link para a seleção de personagens da campanha com vínculo confirmado. A leitura é independente da navegação. Sem vínculo, após recusa ou com conteúdo inválido, o teste não encontrou atalho. O contrato de notificações não inclui conversa direta.
- Pelo teclado, o teste abriu Privacidade e Condições de uso no rodapé do painel, voltou pelo histórico e abriu o convite e a conversa de outro perfil. Escape devolveu o foco ao botão certo. Perfil indisponível sem ações antigas. Não houve envio real de mensagem, convite ou e-mail.
- `tests/e2e/first-campaign.spec.ts` usa autenticação e vínculos locais, avisos e perfil simulados. A avaliação humana da ORG-04 permanece separada.

## ORG-09 · Edição simultânea do mapa

Chromium a 360 px com respostas sintéticas confirmou os quatro cenários de edição. Após 404 e ausência do chat na releitura, o aviso recebeu foco e o rascunho permaneceu bloqueado até descarte explícito por teclado. A próxima sala manteve os próprios valores sem novo envio. A recusa ao salvar pelo diálogo, ao reler o mapa ou ao retomar a aba fechou editor e diálogo, focou a restrição e permitiu voltar ao painel de sistemas. A retomada da aba não enviou gravações. Os 13 cenários foram repetidos na árvore principal com mais quatro de ficha, incluindo regressões do mapa a 200% e 400%. A volta à sala anterior falhou intermitentemente com o chat geral ainda selecionado. Após usar a rota como fonte da seleção, passaram quatro repetições isoladas e os 17 cenários conjuntos.

Destinos indisponíveis durante a edição de outro chat foram testados em Chromium a 200% (arquivamento) e 400% (exclusão). Após 404 na gravação, o editor preservou o rascunho e consultou o mapa sem exigir mudança de revisão. O teclado permitiu confirmar a retirada do destino identificado. A rota válida e o nível mínimo permaneceram. Aplicar ao rascunho não enviou nova gravação. A atualização exigiu Salvar navegação.

Com a migração 170, duas conexões PostgreSQL locais verificaram que uma rota nova não pode apontar para um chat que acaba de ser arquivado ou excluído. O teste também rejeitou nova região superior arquivada. Vínculos já gravados podem permanecer inativos para reativação futura. Arquivar um destino não obriga a apagar rotas ao editar outros campos. Testes unitários cobrem ainda revisão simultânea de rotas válidas.

Em Chromium a 200% e 400% de zoom nativo, Tab, setas e Enter permitiram escolher entre versões divergentes, aplicar ao rascunho e verificar a reativação do chat. O arquivamento após a comparação bloqueou o envio seguinte. Enquanto o chat esteve arquivado, o editor preservou o rascunho em memória e consultou o estado sem gravar. Após reativação na mesma revisão, a comparação manteve o nível da outra edição e a visibilidade do rascunho. Foi necessário salvar explicitamente.

A migração 169 protege o chat editado. Em PostgreSQL local, `148_locality_navigation.test.sql` verificou a manutenção da revisão e das rotas. Em `database/tests/locality-archive-concurrency.mjs`, duas conexões confirmaram bloqueio durante o arquivamento, resposta `archived` após confirmação e gravação com a revisão original após reativação. Executar em banco descartável `rpg_phase3_tests_map169_<número>` com as migrações carregadas e `RPG_TEST_PG_MODULE`, `RPG_TEST_PG_PORT` e `RPG_TEST_DATABASE` locais.

A gravação já verifica `expected_revision` sob bloqueio do sistema na migração 132. A rota identifica o conflito de revisão por `409` com `code: "conflict"`, distinguindo-o de um ciclo na hierarquia. O editor mantém os dados locais enquanto busca a versão atual e exige escolha para mudanças divergentes no mesmo campo. Coordenadas formam um par e rotas são comparadas sem considerar ordem. Aplicar a comparação só atualiza o rascunho. A próxima gravação usa a revisão consultada.

Em duas abas com respostas simuladas, falhou a primeira consulta de comparação. A segunda recuperou a versão atual. Outra alteração feita após essa comparação bloqueou novamente o salvamento antigo. As cinco tentativas enviaram revisões 0, 0, 1, 1 e 2. O resultado na revisão 3 manteve o nível 9 e a visibilidade secreta de uma aba e as coordenadas 0 e 35 da outra. Testes unitários cobrem destino removido, mudanças iguais e escolhas divergentes. Sem execução concorrente contra banco real.

## ORG-09 · Edição do mapa por teclado

Em `locality-navigation`, a 200% e 400% de zoom nativo, Tab, setas, End, Espaço e digitação alteraram região, rota, deslocamento, nível, visibilidade e coordenadas. Após erros 503 em Salvar navegação e Salvar e continuar, o alerta do diálogo recebeu foco e Escape devolveu o foco ao aviso do editor. As três requisições levaram o mesmo rascunho e revisão, incluindo a coordenada zero. A terceira foi aceita e a posição foi conferida após recarregar. O teste usa respostas sintéticas. O cenário anterior de 409 não simula uma revisão concorrente persistente.

## ORG-09 · Subseções do Códice após login

Em `first-campaign`, o login sem segundo fator perdia `/activity` em `#overview/activity`. Após o ajuste, a URL e o indicador de subseção ativa confirmam Atividade do sistema. Com segundo fator a 200% e 400%, `#localities/map` abriu Editar mapa de chats. Escape retornou a Localidades e Voltar reabriu o mapa. Os testes exigiram a consulta original com parâmetro repetido, acento, espaço e caracteres `&` e `#` codificados. Foi verificada a preservação da URL, sem atribuir função de filtro a esses parâmetros sintéticos.

## ORG-09 · Retorno das salas

`p1-continuity` cobre Amigos → `rooms` ou `master` → Códice, Voltar para Amigos e Avançar com as mesmas permissões. Só o titular vê Criar chat nos cenários sintéticos. O moderador consulta salas e o jogador recebe acesso negado. Após Enter em Voltar aos sistemas, Voltar recupera Amigos sem reabrir a gestão. Sem Navigation API, permanecer preserva o limite de jogadores e descartar conclui a saída sem ciclo.

## ORG-09 · Acessibilidade do perfil público

- Em 360 e 1440 px, o Guidepup Virtual Screen Reader 0.38.0 identificou os diálogos de convite e conversa, a seleção de sistema, o limite do comentário e o retorno aos respectivos botões após Escape. As runas decorativas ficaram fora dos nomes acessíveis.
- O histórico privado passou de leitura automática do conteúdo junto à data para um anúncio único com a quantidade de mensagens. A região Mensagens privadas permite consultar autor, texto e horário separadamente. O leitor registrou “Lua.”, “Olá” e o horário em sequência.
- O teste `profile-account.spec.ts` verifica os dois autores da conversa, a passagem do histórico ao campo com Tab e a falha de leitura após envio confirmado. O texto enviado é limpo e o rascunho do mural permanece intacto.
- A verificação virtual registra texto. A fala nativa em Perfil e Mensagens continua pendente. Não houve gravação de áudio do computador.

## ORG-09 · Acessibilidade de Mensagens

- Guidepup Virtual Screen Reader 0.38.0 no Chromium, com 52 conversas sintéticas em 360 px. Antes, o painel anunciava só o título, a indicação de não lida vinha depois da prévia e Voltar perdia a posição da lista expandida.
- Depois, a região de status anunciou “1 conversa não lida.”. A expansão posicionou o foco na 51ª linha. O leitor anunciou “Pessoa 50, Não lida, Mensagem direta, Convite para jogar”. Enter anunciou o título da conversa. Voltar anunciou a mesma linha já lida e Escape retornou a “Abrir mensagens”.
- Playwright verifica também duas não lidas, histórico nomeado e retorno à busca quando a conversa aberta sai do filtro de não lidas. Os testes em 360 e 1440 px estão em `social-recovery.spec.ts`. A lista permanece montada e oculta durante a leitura no celular.
- O leitor virtual registra frases em texto. Fala, pronúncia e comandos específicos do Narrador ou NVDA não foram validados.

## ORG-09 · Mensagens em escala

- Com 100 grupos, 200 salas distribuídas por dez sistemas e sem conversas diretas, o teste de frontend contou 324 chamadas de dados no fluxo anterior. A nova caixa usa quatro, uma para perfil, uma para diretas e uma por origem adicional. Essa comparação conta chamadas do carregador, sem medir latência ou tráfego total da página.
- A migração 168 consulta a última mensagem visível por grupo ou sala e inclui narração. O resumo limita a prévia a 240 caracteres. A busca da caixa consulta nomes, origem e prévias, sem pesquisar o histórico completo. A classificação de não lidas considera os personagens ativos do próprio sistema.
- A API aceita somente as origens `group` e `system`. HTTP 404 conserva a leitura antiga por compatibilidade e acrescenta a tentativa de resumo por origem. Falhas de autorização ou indisponibilidade não disparam leituras individuais. Cada lista permanece independente.
- O navegador exibe 50 conversas por vez e posiciona o foco na primeira linha acrescentada. Busca e filtros alcançam a lista completa. A caixa mantém somente a sala ativa montada. O personagem escolhido volta ao reabrir a sala se continuar elegível. O rascunho usa o armazenamento de sessão existente.
- Em PostgreSQL local, o teste 158 exercita 100 grupos com 10 mil mensagens e 200 salas com 10 mil narrações. O teste 040 cobre visibilidade e autoria. Não houve medição em produção.

## ORG-09 · Mensagens e Trocas

- O painel flutuante mantém lista e conversa lado a lado a partir de 840 px. Em telas menores, Voltar às conversas conserva a busca. As conversas diretas e os grupos identificam rascunhos na memória do painel. Enter envia e Shift + Enter quebra a linha em computadores. O teclado de toque mantém Enter para quebra de linha.
- Ao abrir a central, até cinco conversas diretas com última mensagem recebida e não lida neste navegador oferecem acesso direto. A central usa o resumo, sem copiar o conteúdo para uma nova notificação persistente. O contador geral da central continua separado. Escape retorna ao acionador.
- A migração 167 acrescenta o remetente ao resumo de mensagens diretas. Com o novo campo, a caixa dispensa a consulta ao histórico de cada contato. Sem ele, mantém a leitura anterior e os atalhos pelo sino dependem da atualização do banco. A migração 168 e a API de resumos substituem a leitura individual de grupos e salas.
- A conversa direta ou grupo ativo consulta o histórico a cada 15 segundos enquanto visível e ao retornar à aba. Enviar não recarrega a caixa inteira. A falha de leitura após envio confirmado permite repetir a consulta sem duplicar a mensagem.
- Em Trocas, a contraproposta recebe foco e mantém os dois personagens da oferta. Um participante indisponível bloqueia o envio. Sair ou mudar de sistema limpa os itens e a revisão.

## ORG-09 · Perfil e Amigos

- Em `profile-account.spec.ts`, sair pelo cabeçalho com rascunho abre a confirmação de descarte. Continuar preserva o nome editado. Descartar segue para o destino solicitado sem gravar. Ao retornar e editar de novo, avançar no histórico também exige confirmação.
- Em `social-recovery.spec.ts`, Amigos e Pedidos compartilham uma consulta. Convites usa outra. Cada lista recupera apenas sua própria leitura e mantém a busca. Enquanto o vínculo estiver indisponível, os resultados não oferecem novo pedido de amizade.
- Após uma resposta aceita pelo servidor, uma falha de leitura oculta os controles antigos. A repetição não reenvia a decisão. A navegação pelo teclado mantém a aba selecionada e permite conferir o resultado sem perder a busca.

## ORG-09 · Conta e segurança

- Em `profile-account.spec.ts`, a confirmação de e-mail é simulada na sessão local. A confirmação final ocupa a tela separadamente para impedir o preenchimento simultâneo das duas etapas da exclusão. O cancelamento limpa os campos e recebe foco. Uma conta com sistema próprio precisa concluir a transferência antes de excluir.
- Os pedidos de titularidade identificam sistema e participante quando disponíveis. Solicitar, aceitar e cancelar ficam bloqueados se o pedido ou o destinatário perdeu validade. Após aceite confirmado e falha de leitura, repetir a consulta não reenvia o aceite.
- Em `/security`, a rejeição do código limpa a entrada e devolve o foco. O cancelamento da configuração retira a chave após a remoção confirmada e dispensa nova leitura. O teste retorna a `/account-settings`. A suíte `mfa-auth` cobre remoção verificada seguida de falha na atualização dos fatores.
- Sem envio de e-mail, exclusão real ou uso de autenticador externo. A entrega do link e a verificação com aplicativo real ficam fora da simulação.

## ORG-09 · Atalhos e saguão por papel

| Papel no sistema ativo | Galeria e saguão | Ajustes do saguão |
| --- | --- | --- |
| Titular | Acesso às salas. Comandos e criação de mesa dependem também da resposta do saguão. | Criação de chat e eventos se o módulo estiver ativo. |
| Moderador | Atalho para localidades com as permissões compartilhadas do sistema. | Acesso restrito com link para salas, sem formulário de criação. |
| Jogador | Sem atalhos de gestão. | Acesso restrito com retorno aos personagens. |

A administração da plataforma permite abrir ajustes sem conceder titularidade das salas. A galeria e o saguão consultam novamente o papel ao recuperar o foco ou restaurar a aba. Falha na leitura oculta os atalhos. A tela de ajustes permite repetir a consulta sem buscar personagens.

Em Chromium sintético, `p1-continuity.spec.ts` reproduziu a permanência do atalho após rebaixamento. A nova cobertura verifica troca de papel sem recarregar, links diretos, revogação nos ajustes, indisponibilidade, repetição e retorno. Vitest simula dados antigos do saguão que ainda concedem gestão ao jogador ou moderador. A combinação de administrador sem vínculo e módulo de eventos desativado ainda não teve percurso próprio no navegador.

## ORG-09 · Criação de personagens e moderação

- **Revogação.** O formulário reconsulta os personagens quando a janela recupera o foco. Respostas 401, 403 ou 404 nessa verificação ou ao criar retiram a ficha de exibição. Cancelar recarrega o acesso antes de mostrar a seleção. Tentar novamente consulta o servidor sem repetir o envio. Um conflito de nome mantém o rascunho.
- **Pessoas → Membros e permissões.** O titular pode habilitar individualmente edição de nome e descrição dos chats, ordenação, arquivamento e restauração, e remoção de jogadores dos chats. Cada marcação é salva imediatamente para todos os moderadores ativos do sistema, incluindo novos moderadores. As quatro permissões começam desativadas. O controle existente de vagas e acesso aos chats continua disponível.
- **Limites.** A delegação não permite excluir ou criar chats, remover titulares ou outros moderadores, alterar cargos nem administrar o sistema inteiro. A remoção afeta o chat, sem expulsar a pessoa do sistema. O servidor valida o papel e a revisão, registra a ação e rejeita permissões indevidas. Reabrir a seção atualiza os controles quando outro usuário altera a política.
- **Evidências locais.** SQL 059 verifica concessão, herança por um segundo moderador, isolamento entre sistemas, conflitos e revogação. SQL 153 cobre separação de papéis e auditoria. Chromium cobre concessão e retirada da edição, retorno após acesso negado e regressão de convites e notificações.

## ORG-09 · Saída da criação de sistemas

- O cabeçalho, a saída da conta e o histórico usam a confirmação de descarte quando há alterações. Continuar editando mantém o rascunho em memória. Descartar segue para o destino escolhido. Durante o envio, a saída pelo editor fica bloqueada.
- No build final, o navegador confirmou a preservação do nome pelo histórico a 360 e 1440 px, o cancelamento pelo logotipo e pela saída da conta, a ida ao perfil após descarte e o retorno sem o rascunho descartado. Os 14 cenários de navegação, gestão, criação e painel inicial passaram após o ajuste do simulador.

## ORG-09 · Biblioteca de modelos

- **Importação.** A prévia rejeita JSON inválido e pacotes acima de 2.000.000 bytes após serialização compacta. O limite de leitura do arquivo continua em 8.000.000 bytes. Em falha de prévia, o foco vai ao erro e o mesmo arquivo pode ser escolhido novamente. Uma falha de importação preserva a prévia e o nome.
- **Comparação.** Trocar qualquer versão remove o resultado anterior. Comparar ou baixar não recarrega a lista de modelos. Versões iguais ou fora dos limites desabilitam a comparação.
- **Clonagem.** A cópia usa a versão escolhida e o nome sem espaços nas extremidades. O campo opcional de comparação não impede a cópia. Repetir o mesmo pedido no formulário aberto reutiliza o identificador da operação. Alterar o nome para outra cópia gera novo identificador.
- **Verificação.** Testes sintéticos em 360 px com controle de largura, foco, falhas e repetição. SQL 150 e 151 em banco descartável.

## ORG-09 · Modelos e auditoria

- **Modelos.** Publicação bloqueada para título em branco. Aplicar uma versão consome a análise de impacto, inclusive se houver conflito. O editor bloqueia ações concorrentes durante a atualização. Após o sucesso, o pacote de exportação é recarregado sem apagar o título em edição. Exportação e recuperação local compartilham o download de JSON.
- **Auditoria.** Filtros de ação, formato de ID e período validados antes da consulta. A data final é exclusiva. A lista mostra horários em UTC para corresponder às datas filtradas. Limpar filtros volta à primeira página. A API mantém a validação completa e o controle de acesso.
- **Cobertura.** Fluxos sintéticos em 360 px com fuso de São Paulo, incluindo conflito, nova análise, conteúdo do arquivo exportado, filtros inválidos e resultado vazio. Regressão de configurações em 360, 768 e 1440 px.

## ORG-09 · Capa na exclusão

- Rejeição ou resposta sem confirmação de exclusão preserva a capa. Após sucesso, a limpeza exige confirmação do caminho removido. Se a limpeza falhar, a tela informa que o sistema já foi excluído e oferece retorno sem repetir a exclusão.
- A migração 165 registra o caminho da capa na mesma transação que exclui o sistema. A conta responsável pode consultar e remover apenas essa capa por 15 minutos. A reversão desfaz a permissão. Autorizações expiradas são ignoradas e descartadas em exclusões posteriores.
- Validado em PostgreSQL local com políticas de armazenamento e HTTP simulado. Aplicar a migração antes da interface. Uma interrupção depois da exclusão pode deixar uma imagem órfã no armazenamento. Não há limpeza automática desses arquivos.

## ORG-09 · Titularidade, disponibilidade e exclusão

- **Transferência.** A confirmação identifica o destinatário no pedido e no cancelamento. Voltar limpa falhas de envio. O e-mail inicia a confirmação, e a troca depende do aceite do destinatário.
- **Disponibilidade.** Cancelar não envia alteração. A falha de desativação fica no diálogo e desaparece ao fechar. A seção informa o resultado de desativar e reativar sem misturar o envio do link de exclusão.
- **Exclusão.** Nome divergente impede o envio. Falha de envio preserva a entrada e limpa a solicitação local. Após o retorno por e-mail é possível cancelar. Antes de remover capa ou dados, o cliente confere o ID e o nome atual, inclusive entre sistemas homônimos. Testes locais com serviços simulados.
- Ordem de exclusão corrigida na revisão da capa acima.

## ORG-09 · Acesso, convites e papéis

- **Acesso.** O formulário verifica o mínimo de oito caracteres e o máximo de 72 bytes em UTF-8 antes da prévia. Voltar mantém a seleção. Uma falha fecha a confirmação e exige nova contagem de pedidos antes de confirmar novamente.
- **Convites.** Alterar só a validade já protege o rascunho. Descartar limpa o erro do diálogo. Uma edição com falha mantém o valor para nova tentativa. Cancelar a revogação não envia a alteração. A confirmação usa a revisão observada.
- **Papéis.** Proprietário com acesso às configurações, moderador limitado a Localidades e jogador sem gestão. Administração global não atribui o papel de mestre. Cenários locais com dados sintéticos, sem envio real de convites.

## ORG-09 · Módulos e dependências

- Chat permanece essencial. Os 14 módulos opcionais estão distribuídos em Personagem, Inventário e comércio, Aventuras e Comunidade e recompensas. A seleção indica o que será ativado e desativado sem alterar outros módulos. Em respostas antigas, valores omitidos continuam ativos por padrão.
- A Loja exige Inventário e Economia. Trocas exigem Inventário. A interface avisa ao selecionar uma combinação incompatível. A prévia do servidor avalia fichas, operações pendentes, missões e recompensas. Um bloqueio sem motivos não aparece como combinação válida. Alterar opções ou falhar ao confirmar exige nova prévia.
- Em Chromium local, teclado a 360 px, bloqueio por encontro pausado, nova prévia e confirmação separada ao desligar e religar Combate. Configurações, acesso, módulos e auditoria em 360, 768 e 1440 px. Dados sintéticos, sem alteração de sistemas reais.

## ORG-09 · Navegação e rascunhos de gestão

- Visão geral e Configurações mantêm seus formulários montados durante os saltos entre tópicos da mesma seção. O Códice, os links, o histórico e a alteração direta do fragmento preservam a edição. Sair para outra seção com alterações pendentes continua exigindo uma decisão. Os testes cobrem o Chromium com e sem Navigation API, entradas duplicadas, falha de salvamento, retorno e descarte. A senha de acesso fica somente no formulário.
- Templates e exportação guarda título, descrição e visibilidade nesta aba, por conta e sistema. Após fechar ou recarregar, o usuário escolhe recuperar ou descartar. Se a revisão do servidor mudou, a cópia pode ser baixada para conferência. A recuperação não publica nem altera a visibilidade no servidor. Salvar apenas a visibilidade preserva o texto em edição. Publicar com sucesso limpa a cópia.
- O teste de gestão espera as importações das seções terminarem. Os testes de recuperação em `tab-recovery` verificam o escopo por conta e revisão. A recuperação após fechar a aba fica fora deste mecanismo.

## ORG-09 · Configuração de sistemas e fichas

**Prioridade atual da P1.** Usar o editor compartilhado de criação e gestão. Cada item abaixo deve ter teste de regressão antes do fechamento. Os itens futuros são verificações planejadas.

1. **Organização e cópia, primeira entrega local.** Reutilizar etapa fica em Etapas da ficha. A cópia abre selecionada e a busca anterior é limpa. Desfazer e Refazer restauram a etapa. Cópias acima dos limites recebem aviso. Ao duplicar uma opção visual isolada, manter o vínculo com a composição. Ao copiar a composição inteira, preservar os vínculos originais, gerar os novos e identificar a composição mesmo com uma escolha antes dela. Validação pelo contrato de escrita, sem gravação remota.
2. **Integridade ao editar, entrega local.** Mover campos por botão, arraste ou seletor e reordenar etapas preserva a ordem das condições. O editor bloqueia referências quebradas e separação de composições vinculadas. A remoção de etapa requer confirmação e verifica os usos externos. A troca de tipo conserva permissões e exibições e exige limpar fórmula ou valor inicial incompatível. Cobertura em `sheet-integrity`, `professional-sheet-builder` e `system-management-phase3`. Ao renomear opções o editor mantém o valor salvo. Antes de excluir, verifica condições, valores iniciais, fórmulas, pré-requisitos, modelos, dados, bônus e limites. A proteção fica no editor. O comando de baixo nível conserva o contrato de limpeza das condições inválidas.
3. **Organização das regras, parcial.** Aprovação permanece visível. Pontos, limites de escolhas e modelos têm grupos independentes com contadores. Em 360 px, o teste cobre recolher pelo teclado, renomear, bloquear remoção acima do limite, ajustar, excluir, desfazer, salvar e reabrir. Em recursos, o editor informa as dependências e impede excluir um recurso em uso por ações, efeitos ou fórmulas da ficha. A escrita padrão não fica disponível em campos do mestre. Fórmulas públicas excluem campos privados das sugestões e rejeitam referências diretas privadas na edição avançada. Atribuir fórmula a campo com acesso explícito define escrita somente leitura. Em Chromium sintético, 7/8 cenários passaram. O seletor ambíguo de Treino em `.test-tools/resources-reg.log` foi corrigido e os oito cenários passaram na retomada.
4. **Publicação e uso, validados localmente.** Treino (+3) manteve Força 10 e Impacto 16 nas prévias antes e depois de salvar e reabrir o rascunho. Na ficha do personagem criado após publicar, Força base 10, efetiva 13 e Impacto 16 (força efetiva mais o modificador). Os 15 cenários em `.test-tools/sheets-publication.log` incluem edição autorizada, preservação de respostas e layouts antigos, restauração, isolamento entre sistemas e bloqueio de publicação incompatível. Dados sintéticos. As rotas e contratos passaram em 125 testes.

O painel de sistemas passou em 200% e 400% de zoom nativo no Chromium. A busca por “orbita” encontra “Órbita de Aço”. Tab, Espaço, setas, Enter e Escape cobrem filtros, retorno de foco e limpeza após resultado vazio.

## ORG-09 · Termos e Privacidade

- Chromium local em 360 e 1440 px a 100%, 1440 px a 200% e 1280 px a 400%. Oito cenários e 56 retornos ao sumário em `.test-tools/legal-all.log`. Sem rolagem horizontal do documento.
- Tab e Enter na troca entre documentos, histórico do navegador, foco visível em cada seção, título em tela e foco de volta ao link de origem. O percurso termina no contato e em Voltar ao acesso, sem abrir o cliente de e-mail.

## ORG-09 · Autenticador em zoom alto

Em `first-campaign`, o desafio de entrada recebe `next` com `#localities` e o seletor fica visível e focado a 200% e 400%. Após erro no principal, Shift+Tab e seta para baixo selecionam a reserva. A navegação repetia a âncora como `#localities#localities`, levando a gestão a abrir Visão geral. Corrigida a duplicação exata no retorno ao mesmo caminho e consulta. Os dois testes confirmaram a URL final, a busca de chats visível e a sequência de desafios e verificações. Sem autenticador externo.

Em Chromium a 200% e 400%, a simulação verificou o fator principal, cancelou a desativação do único fator e cadastrou uma reserva. A confirmação identifica o fator e começa com foco em Cancelar. Enter em Cancelar e Escape com foco em Confirmar remoção devolveram o foco ao botão correspondente. Ambos os fatores permaneceram na lista e nenhuma requisição DELETE foi enviada. Somente chamadas locais simuladas, sem ativação ou remoção real.

Em `?manage=1`, duas falhas 503 consecutivas mantiveram o foco no alerta e a ajuda acessível sem indicar proteção desativada. A terceira consulta devolveu a lista vazia e o foco passou ao estado da proteção. Tab, Shift+Tab e Enter alcançaram a ajuda, o contato, a nova tentativa e o retorno à conta a 200% e 400%. O cenário complementar abriu `/termos#contato` e verificou a seção visível, sem enviar mensagem.

Em Chromium a 400%, o erro ficava fora da tela e a abertura e o cancelamento da configuração perdiam o foco. O título agora recebe foco ao abrir. Após código recusado, o campo vazio e o erro aparecem juntos. Cancelar recupera o foco no botão de configuração. Tab, Shift+Tab e Enter permitiram voltar à conta. Verificados em 360 × 820, 1440 × 900 a 200% e 1280 × 900 a 400%, sem rolagem horizontal, com chave sintética longa e uma única tentativa de verificação e de cancelamento por cenário. A simulação não valida leitura do QR nem ativação com aplicativo real.

## ORG-09 · Cadastro e recuperação

Com link expirado em Chromium a 200% e 400% de zoom nativo, o aviso em português recebeu foco e o fragmento saiu da URL. Tab e Enter alcançaram o e-mail e a recuperação. A falha 503 e a confirmação após nova tentativa ficaram visíveis com foco, sem rolagem horizontal nem perda do e-mail. O teste unitário cobre também a precedência do erro quando o fragmento inclui dados de sessão. Não houve envio real nem verificação de fala nativa.

Sem sessão imediata, o cadastro retorna à aba Entrar com aviso de confirmação, e-mail preservado e senha limpa. O link sintético abriu o painel da nova conta. A recuperação ignorou Enter repetido durante o pedido e permitiu repetir após erro 503. A troca da senha preservou o campo após falha, removeu o fragmento do link e voltou ao login após sucesso. A entrega de e-mail e a alteração de credenciais reais ficaram fora do teste.

## ORG-09 · Busca e rolagem

As abas de ficha e inventário interceptavam Ctrl+Home e Ctrl+End. Agora só tratam teclas sem modificadores. Em Chromium a 200% e 400%, Ctrl+Home, PageDown e Ctrl+End alcançaram início, conteúdo intermediário e fim dos painéis, inclusive na revisão de compra. A aba selecionada manteve o foco. Home e End sem modificadores continuam alternando abas.

Em zoom alto, 186 pontos de texto no fim dos três painéis tiveram contraste mínimo de 7,29:1. Outros 30 pontos cobriram texto digitado nas buscas de inventário e histórico e dicas do histórico, chat geral e sala. Mínimo de 6,90:1 nas dicas. Tab alcançou as buscas e o filtro do histórico retornou uma mensagem entre 18. Amostragem limitada às posições verificadas.

## ORG-09 · Contraste dos painéis

Em Chromium, oito estados em quatro configurações (360 e 1440 px a 100%, 1440 px a 200% e 1280 px a 400% com zoom nativo). Ficha, inventário e loja em erro e após recuperação, busca sem resultados e confirmação de compra. As 1.278 amostras passaram. O mínimo de 5,41:1 ocorreu na busca sem resultados a 400%.

O teste oculta as letras e sombras, lê até três pontos do fundo por linha visível e compara com a cor calculada do texto, incluindo seu canal alfa. Limiares de 4,5:1 para texto comum e 3:1 para grande. A amostra inclui fundos compostos e exclui controles desativados, texto interno de campos e áreas encobertas. A medição anterior de cores sólidas continua como verificação complementar.

## ORG-09 · Foco nos painéis

- O teclado alcançava os controles, mas a rolagem cortava parte do contorno. Em 360 px, a borda inferior de Cancelar compra ficava sem contraste. A 400%, o mesmo ocorria em Tentar novamente na ficha e no inventário e na borda superior da aba Inventário. A reserva de 8 px no eixo vertical dos diálogos evita esses cortes.
- O teste mede pixels renderizados no centro dos quatro lados do contorno e no espaço adjacente, inclusive sobre fundos não sólidos. Usa o Chromium local sem enviar imagens para análise. Em `.test-tools/focus-reg.log`, 144 pontos em 36 verificações de foco, mínimo de 10,27:1. Nas 12 amostras dos ícones de atualização em erro e abas focadas a 100%, mínimo estimado de 9,58:1. A amostragem não comprova contraste ao longo de toda a borda.

## ORG-09 · Conversas

- Chat geral e duas salas sintéticas com 18 mensagens por histórico. Busca e limpeza pelo teclado, troca de sala, modo ampliado, queda e retorno da rede, recarga, isolamento dos três rascunhos e remoção do conteúdo da tela quando o acesso é revogado. Nenhum envio automático.
- Em 720 × 450 CSS px (200%), Encontro sobrepunha a área de escrita ampliada. A sala agora reserva altura mínima e permite rolagem. O teste verifica o centro do campo após levar o foco até ele e mede transbordamento horizontal do documento e do histórico.
- Chromium local, 360 e 1440 px a 100%, 1440 px a 200% e 1280 px a 400% de zoom nativo, altura inicial de 900 px. Conversas e painéis passaram nos oito cenários em `.test-tools/rooms-check.log`.
- Em 100%, 12 amostras dos ícones de ficha, inventário, loja e envio no geral e na sala normal e ampliada. Mínimo estimado de 6,46:1 entre os percentis 5 e 95 de luminância dos pixels de cada ícone. A estimativa detecta regressões e não certifica o contraste em todo o fundo.

## ORG-09 · Ficha, inventário e loja

- Em Chromium local, cada painel recebeu uma falha 503 na primeira consulta. A nova tentativa por teclado restaurou o conteúdo na mesma janela. A ficha e o inventário devolveram o foco à aba ativa. A loja voltou ao título, abriu a revisão de compra com foco em Cancelar e devolveu o foco a Comprar após o cancelamento. Nenhum pedido de compra ou consumo nesses casos.
- Quatro tamanhos de área útil em pixels CSS, 360 × 900, 1440 × 900, 720 × 450 e 320 × 225. Os dois últimos simulam a reorganização a 200% e 400% em telas de 1440 × 900 e 1280 × 900. Zoom nativo permanece pendente. O cabeçalho deixou de encobrir controles em telas baixas. As verificações incluíram limites do diálogo, largura do conteúdo, foco, Tab, Enter, Home, End e Escape.
- Em 24 capturas de erro e recuperação, 279 amostras de texto opaco em fundo sólido. Mínimo de 7,29:1. O teste exige 4,5:1 para texto comum e 3:1 para texto grande. Não cobre ícones, gradientes, transparências nem todos os estados possíveis. Dados sintéticos em `.test-tools/panels-layout/` e registros em `panels-layout.log`.

## ORG-09 · Painel e saguão

- A remoção da grade antiga de cartões em `dashboard.css` e dos seletores correspondentes em `globals.css` reduziu o total mesmo após os ajustes da mesa. CSS de 80.690 para 79.624 bytes gzip, margem de 376. JS em 497.467 de 500.000. Limites preservados.
- O teste `ORG-09` em `p1-continuity.spec.ts` percorre painel, normal, ampliado e voz em 360, 390, 768, 1024 e 1440 px, com altura de 850 px, movimento reduzido e nome longo. Verifica largura do documento, Tab e Shift+Tab entre ficha e inventário, contorno de foco, Enter, Tab no diálogo, Escape, foco de retorno e rascunho. Na mesa, os três atalhos devem compartilhar a linha e medir pelo menos 44 × 44 px.
- A revisão de voz alinhou Ficha, Inventário e Loja à ordem do chat. A primeira comparação mostrou Loja isolada em outra linha. Os três botões agora formam um grupo e o nome pode quebrar sem separar os atalhos. O comando de retorno usa “Voltar ao saguão”. O rascunho autorizado é restaurado antes da primeira interação.
- Comparação local em `.test-tools/org09-{before,ready}/` com 20 pares. Painel, normal e ampliado ficaram idênticos em 390, 768, 1024 e 1440 px. A 360 px houve diferenças de pixels sem mudança de altura ou excesso horizontal. Na voz, a distribuição dos atalhos aumentou a altura em 46 px nas duas menores larguras e em 36 px a 768 px. Ver `org09-pixels.log` e `org09-voz.png` (antes à esquerda).
