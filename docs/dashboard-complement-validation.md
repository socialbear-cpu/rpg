# Dashboard — complemento da seção 5.1

05/12/2026. Recorte aprovado após diagnóstico do código e da página publicada. Mantidos fundo, tipografia, logotipo, navegação principal, capas de 128 px, descrição em duas linhas, criação e ordenação recente.

## Comportamento entregue

- Papéis confirmados continuam Mestre/Moderador/Jogador. A linha agora distingue `Verificando papel…`, `Papel indisponível` e `Sem vínculo confirmado`; falha permite tentar novamente. Nenhum papel, membership ou permissão foi atribuído por presunção. A recarga considera a identidade e ignora respostas de efeitos encerrados, inclusive da lista de sistemas.
- Busca parcial por nome ignora caixa, acentos e espaços nas extremidades. Filtros de papel e modalidade combinam por AND e preservam a ordem existente. Texto+voz corresponde a ambas as opções. Modalidade só aparece quando há perfis de modalidade distintos. Papel fica indisponível enquanto sua consulta estiver pendente ou falhar.
- Zero resultados tem mensagem própria e limpeza de critérios; o card de criação permanece. O estado inicial sem sistemas continua distinto.
- Primeiro destaque usa o último ID ativo e ainda acessível encontrado no histórico local. Sem histórico válido, mantém o destaque original. Nome, descrição e modalidade vêm do sistema; papel só de vínculo confirmado. Continuar aventura usa o mesmo callback de Jogar e registra recência. Os demais destaques e destinos, controles, foco e ausência de autoplay foram preservados. Busca/filtros não mudam o destaque.
- Controles de busca/filtro possuem labels, foco visível e altura mínima de 44 px. Jogar mantém 48 px e recebeu feedback ao pressionar. Não houve troca da composição visual geral.

## Diagnóstico e limites dos papéis

A página publicada mostrava sete sistemas, cinco com papel e dois sem rótulo. O código associa rótulos exclusivamente por `game_system_id` retornado em memberships; a lista de sistemas acessíveis é uma consulta distinta. O SQL versionado permite sistemas ativos visíveis sem que isso estabeleça vínculo. Antes desta entrega, ausência, pendência e falha terminavam na mesma linha vazia.

Essa evidência explica os caminhos possíveis, mas não certifica individualmente os registros dos dois sistemas observados: não foram extraídos dados privados nem corrigidos vínculos em produção. Ser admin global também não transforma alguém em mestre do sistema. Autorização de backend/banco foi preservada.

O histórico continua limitado à conta e ao navegador, registrando o uso das ações de entrada do dashboard. Não representa último acesso sincronizado entre dispositivos nem último acesso por qualquer URL externa. Não foram acrescentadas datas, métricas ou próximas sessões fictícias.

## Verificação

- RED observado nos cenários novos de estados de papéis, troca de identidade/respostas antigas e destaque recente; GREEN após implementação. Busca/filtros foram acrescentados com testes primeiro.
- `npm test --workspace @rpg/frontend`: **544 testes / 82 arquivos**, exit 0, incluindo o teste de horário corrigido anteriormente.
- Sete arquivos focados do dashboard: **61 testes**, exit 0. Há sobreposição com a suíte completa; não somar os totais.
- `npm run typecheck --workspace @rpg/frontend`: exit 0.
- `npm run build`: exit 0. O primeiro build no sandbox falhou ao criar uma pasta de rota dinâmica (`EPERM`); o build no ambiente autorizado concluiu normalmente.
- Artefatos agregados do build normal restaurado: JS gzip 435.434 bytes; CSS gzip 65.981 bytes, abaixo dos limites 500.000/80.000. Não são métricas de transferência por rota nem Web Vitals.
- Revisão independente única: nenhum achado acionável; o revisor também executou 28 testes de papéis/recência/filtros, todos aprovados.

## Navegador e CI

Aplicação Next/Fastify real em loopback com provedor descartável sintético, sem sessão ou dados de produção. Dados incluem três papéis, ausência de vínculo, capa e fallback, nome longo, descrição extensa, modalidades simples/dupla e sistema pausado.

Em **320, 390, 768, 1024 e 1440 px**, conferidos: ausência de overflow horizontal, busca sem acento, filtros combinados, zero resultados com criação disponível, limpeza e retorno da lista, Tab da busca para papel, botões Jogar de 48 px e capas de 128 px. O CSS computado confirmou clamp de duas linhas. Repetida a matriz com o destaque recente: sem overflow, descrição em duas linhas e CTA de 44 px. Home/End mudaram os slides; o histórico foi restaurado após navegar de volta; filtrar a lista não alterou o destaque.

Foram adicionados cinco cenários Playwright portáveis em `tests/e2e/dashboard.spec.ts` e dados sintéticos no provedor já existente. `npm run test:e2e -- --list` descobriu **17 testes no total**; isso comprova descoberta, não execução do runner. A validação local de navegador foi feita pelas ferramentas de interface. A execução completa do runner no GitHub permanece dependente do próximo push/CI. A tentativa de conferir zoom por atalho não produziu evidência de zoom efetivo, portanto não há certificação de zoom a 200%.

Nenhuma migração, alteração de configuração remota, dependência nova ou upload direto foi realizado. A publicação deverá seguir exclusivamente commit/push no GitHub e integração Git da Vercel.

## Ajuste posterior — Explorar sistemas e busca centralizada

Pedido posterior do usuário: título **Explorar sistemas**, lista **Sistemas disponíveis**, input destacado e centralizado, placeholder **Pesquisar sistemas…**, com ícone pequeno de filtro à direita. O ícone existente abre um painel com os mesmos filtros; Escape fecha e devolve o foco ao acionador, clique fora fecha sem apagar critérios. A barra participa do fluxo da página e não fica presa sobre o teclado móvel. Labels acessíveis e alvo de filtro de 44 px foram mantidos; nenhum pacote ou ícone novo foi necessário.

A consulta existente já lista sistemas ativos acessíveis sem exigir vínculo. O ajuste não limita a lista aos sistemas do usuário, não altera RLS e não expõe sistemas fora das permissões existentes. Arquivados acessíveis ao owner/admin continuam presentes como indisponíveis, preservando o comportamento aprovado.

Verificação deste ajuste: RED observado para título e novo acionador; **545 testes frontend / 82 arquivos** aprovados, incluindo 34 testes focados em quatro arquivos. Revisão independente do ajuste sem achados acionáveis. No navegador com dados sintéticos, a barra teve desvio de centro de 0 px em 320/390/768/1024/1440; painel aberto inteiramente dentro do viewport, sem overflow, filtro de 44 px, seleção e busca combinadas preservadas ao fechar com Escape e foco devolvido corretamente. Os cenários E2E também passaram a verificar o painel aberto e o fechamento; execução do runner continua pendente do CI após push.

## Composição centralizada aprovada no mockup

Após aprovação do mockup, título, descrição e busca passaram a compartilhar o mesmo eixo central. O botão de criação do cabeçalho foi removido; permanece o card exclusivo, inclusive quando os filtros não encontram resultados. O CTA original do estado vazio foi preservado, e há uma ação de criação abaixo do estado de carregamento/erro para evitar perda dessa funcionalidade quando o card ainda não pode ser exibido.

O input foi adaptado aos controles Bifrost existentes: borda fina roxa, superfície já utilizada, raio de 5 px e ausência de sombra. O acionador e o painel de filtros receberam os mesmos cantos discretos. Fundo, tipografia, marca, navegação principal e regras de dados não foram alterados.

O teste de ausência do botão superior falhou antes da alteração e passou após a implementação. **62 testes de dashboard / sete arquivos** passaram, incluindo criação em loading/erro/vazio, filtros, papéis, recência e carrossel. Build com TypeScript aprovado. Revisão independente desta composição sem achados acionáveis. No navegador, em 320/390/768/1024/1440 px: alinhamento central com desvio de 0 px, título centralizado, raio computado de 5 px e sombra `none`, nenhum overflow, nenhum botão no cabeçalho e um card de criação. Filtros abertos couberam na tela e a busca combinada retornou o sistema esperado. A geometria central também foi acrescentada ao teste E2E, cuja execução no runner continua dependente do CI após o push.

## Filtros de descoberta — temática, acesso e modalidade

Pedido posterior do usuário substituiu o filtro por papel. O painel agora expande no fluxo abaixo da busca, sem sobrepor os cards. Fieldsets identificam **Temáticas**, **Acesso** e **Modalidade**, com controles nativos e seleção visível. Temáticas permitem múltipla escolha (OR); nome, temática, acesso e modalidade combinam por AND. As temáticas são deduplicadas por slug a partir da lista original, com labels do contrato, sem reduzir opções a cada filtragem.

Público/privado usa estritamente `is_public === true/false`; campo ausente não é presumido público nem privado. A interface esclarece que sistemas privados exigem senha para entrar. Não foram modificados visibilidade/autorização de backend, dados ou memberships. Sistemas texto+voz correspondem às duas opções. Papéis continuam informativos nos cards, mas não participam da busca nem condicionam os filtros; falha de memberships não desabilita os critérios de descoberta.

As escolhas são aplicadas imediatamente e permanecem em chips removíveis ao fechar o painel. `Ver resultados` ou Escape fecham e devolvem foco ao acionador. Remover um chip também devolve foco ao acionador; limpar tudo inclui a consulta e devolve foco à pesquisa. Indicador e descrição acessível informam filtros ativos. Criação e estado sem resultados foram preservados.

Verificação: RED para novos critérios/estados e foco, seguido de GREEN. **548 testes frontend / 82 arquivos** aprovados; 65 testes focados do dashboard estão incluídos nesse total. Typecheck e build aprovados. A suíte completa apontou uma expectativa antiga do botão superior; atualizada para o card de criação aprovado. Revisão independente única encontrou omissão do texto visível no nome acessível dos chips de acesso/modalidade; corrigida com teste RED→GREEN para `Remover filtro de acesso Privados` e `Remover filtro de modalidade Texto`. Nenhum outro achado acionável.

Navegador real com provedor sintético em 320/390/768/1024/1440 px: painel integralmente dentro do viewport, nenhum overflow, cards abaixo do painel e alvos de seleção de 44 px. Combinação Fantasia + Privados + Texto retornou o sistema esperado em todas as larguras; chips permaneceram visíveis ao fechar; limpeza restaurou os cinco exemplos e foco na pesquisa. Fixtures e testes E2E foram atualizados com temáticas e privacidade. A execução do runner permanece pendente do CI após push, sem alegação de execução local por `--list`.

## Pop-up rúnico sem deslocamento da página

A pedido do usuário, a apresentação inline foi substituída por um `dialog` modal nativo centralizado, fora do fluxo de layout. Abertura com `showModal`, backdrop, botão de fechar, Escape e Ver resultados preservam os critérios. O fundo fica indisponível durante a interação; a rolagem do documento é bloqueada com reserva da largura da scrollbar. O diálogo limita sua altura ao viewport e pode rolar internamente em telas menores. Nenhuma dependência nova.

Ícones de temática, acesso, texto e voz seguem o traço do `UiIcon` existente; foram acrescentados tag/cadeado aberto/cadeado fechado. O cabeçalho usa uma faixa rúnica decorativa `aria-hidden`; nomes dos controles continuam textuais. Tema, cores, tipografia e filtros foram preservados.

RED observado em diálogo/abertura/fechamento, seguido de GREEN: **84 testes focados em oito arquivos**, incluindo UI compartilhada. Testes DOM simulam apenas `showModal/close`, ausentes em JSDOM; não certificam por si só foco nativo, rolagem ou geometria. Revisão independente única sem achados acionáveis.

Verificação final deste recorte: **549 testes frontend / 82 arquivos** aprovados e build de produção com TypeScript aprovado. O build normal foi restaurado após a validação sintética.

Navegador real em 320/390/768/1024/1440: diálogo reconhecido como `:modal`, inteiramente dentro da tela e sem overflow horizontal. A abertura pelo teclado manteve exatamente `scrollY` e a posição vertical dos cards em todas as larguras. Tab entrou nos controles do modal, e Escape devolveu o foco ao acionador. Na inspeção por clique do automatizador, a ferramenta centralizou o acionador com rolagem antes da abertura; o ensaio de teclado isolou e comprovou que abrir o diálogo não desloca a página. O E2E passou a comparar posição e scroll antes/depois da abertura, substituindo o critério anterior de painel inline. A execução do runner permanece pendente do CI após push.
