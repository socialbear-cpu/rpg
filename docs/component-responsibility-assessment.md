# Fase 3.3 — avaliação de componentes extensos

Data: 04/12/2026. Escopo: inspecionar os sete arquivos prioritários do plano mestre e propor recortes com benefício verificável. Nenhum componente ou comportamento foi alterado nesta avaliação.

O primeiro recorte foi posteriormente aprovado e implementado: [validação do modelo de calendário diário](daily-calendar-model-validation.md). Os demais recortes abaixo continuam como propostas.

O segundo recorte também foi aprovado e implementado: [separação dos JSON Schemas de sistemas](game-systems-http-schema-validation.md). Criação/administração de grupos e os demais recortes continuam como propostas.

Os fluxos assíncronos de grupos foram posteriormente cobertos e corrigidos antes da extração: [validação de grupos](group-async-validation.md). A separação dessa responsabilidade ainda é uma proposta.

A criação de grupos também foi aprovada e separada em um hook focado: [validação da extração](group-creation-extraction-validation.md). A administração e os demais recortes permanecem como propostas.

Os controles visuais de administração também foram separados após aprovação: [validação dos controles](group-administration-view-validation.md). A coordenação assíncrona permanece no painel; builder e demais recortes ainda são propostas.

## Recomendação

Começar pelas **regras do calendário diário em `SystemManagementPage`**: edição imutável de uma recompensa e montagem/validação do payload. Essas regras hoje estão dentro do componente, podem ser verificadas sem React ou rede e possuem limites numéricos importantes. A separação cria uma unidade testável sem mudar efeitos, permissões, formulários, layout ou operações destrutivas.

Não há justificativa para dividir todos os arquivos de uma vez. Em particular, `TradingCard` já tem apresentação separada do controlador e um modelo puro para revisão da oferta. Mover funções de lugar apenas para reduzir linhas traria pouco benefício adicional.

## Inventário e diagnóstico

As contagens são da árvore de trabalho atual. Hooks são chamadas encontradas estaticamente no arquivo, não uma pontuação de qualidade ou uma medida de renderizações.

| Arquivo | Linhas | Estado / efeitos | Responsabilidades observadas | Recorte recomendado |
| --- | ---: | --- | --- | --- |
| `character-sheet-builder.tsx` | 391 | 4 `useState`, nenhum `useEffect`; `useRef` para arraste | Comandos de edição, seleção de composição/opção, condições, captura de ponteiro e controles/preview | Futuramente separar comandos puros no `sheet-model` existente; avaliar canvas/painel de propriedades quando houver teste de interação |
| `system-management-page.tsx` | 386 | 28 `useState`, 1 `useEffect` | Carga e acesso, navegação, calendário, XP, cargos, disponibilidade e confirmação por e-mail | **Primeiro piloto: modelo puro do calendário diário**; depois avaliar estado/carga por domínio |
| `trading-card.tsx` | 492 | 19 `useState`, 5 `useEffect`; ref de envio em curso | Visualização da oferta, seleção, inventários, criação/contraproposta e lista de ofertas | Preservar `TradingCardView` e `trade-composer` já existentes; eventual extração do controlador depende de testes assíncronos |
| `account-settings-page.tsx` | 403 | 14 `useState`, 1 `useEffect` | Recuperação da sessão, MFA, callback de confirmação, perfil, senha, ativação/exclusão e transferências | Adiar controlador de ações; manter loader e campo de username já separados, acrescentar testes de confirmação antes de mexer no fluxo |
| `friends-page.tsx` | 295 | 12 `useState`, 1 `useEffect`, 1 `useCallback` | Busca, grafo de amizades, convites, atualização periódica e navegação de abas | Não fragmentar de imediato; se necessário, separar carga/ações com testes de falha parcial e resposta fora de ordem |
| `messages-panel.tsx` | 227 | 32 `useState`, 8 `useEffect`; refs de conta/seleção | Inbox, marcadores, seleção, conversa, rascunhos, pesquisa, criação/administração de grupos e foco | Alta densidade de estado, apesar de menor tamanho. Separar criação de grupo antes de uma reescrita ampla do painel, após cobrir troca de conversa durante operações |
| `game-systems.routes.ts` | 454 | Backend | JSON Schemas de documentação/serialização, registro de rotas, parsing, autorização e tradução de erros | Extração posterior dos JSON Schemas para arquivo do domínio; preservar handlers, Zod, repositories e contratos HTTP |

Arquivos frontend estão em `frontend/src/features/` nos respectivos domínios; rotas backend em `backend/src/modules/game-systems/`.

## Limites já existentes que vale preservar

- Fichas já usam `sheet-model.ts`, `composition.ts`, `visual-layout.ts` e um renderer separado. Uma nova camada genérica de editor duplicaria fronteiras úteis.
- Gerenciamento já delega cartões de calendário, loja, XP, eventos, memberships, ficha e detalhes do sistema. O acúmulo principal está na coordenação e nas regras que ainda residem no componente.
- Trocas já separa `TradingCardView`, funções locais de apresentação e `reviewTradeOffer` em `trade-composer.ts`. A proteção de envio em curso, respostas tardias e invalidação de inventário deve sobreviver a qualquer extração futura.
- Conta já tem `loadAccountSettings`, `UsernameSettingsField` e a camada de Auth. Ações confirmadas verificam conta e estado de sessão; não mover essa política para componentes puramente visuais.
- Mensagens já tem `message-inbox`, lista de inbox, formulário de grupo e estado de rascunhos compartilhado. Um hook único que apenas devolvesse os 32 estados não reduziria o acoplamento entre essas responsabilidades.
- Backend já separa schemas Zod, repositories e autorização de acesso. Não há evidência nesta inspeção para introduzir uma camada de services ou mover operações transacionais para o frontend.

## Cobertura observada e lacunas

| Área | Cobertura existente consultada | O que ela não comprova sozinha |
| --- | --- | --- |
| Builder | Modelo de ficha, renderização e acessibilidade do editor; regressão visual documentada na Fase 2 | Captura/liberação de ponteiro, drag contínuo e seleção após editar/remover elementos |
| Gerenciamento | Cartões de domínio e rotas backend possuem testes; não foi localizado teste direto de `SystemManagementPage` | Troca de sistema durante carga, erros independentes de calendário/XP e ações de disponibilidade na página montada |
| Trocas | Composer puro, view e ensaio visual da Fase 2 | Toda corrida de efeitos no controlador montado; concorrência de banco continua sendo um gate separado |
| Conta | Loader, campo de username, sessão/Auth e rotas | Toda sequência de confirmação por e-mail, senha, logout e transferência dentro da página montada |
| Amigos | `friend-state` e renderização da tela | Timers/foco/visibilidade, buscas sobrepostas e mutação seguida de atualização parcial |
| Mensagens | Inbox, estado de rascunhos, componentes e cenários de sala da Fase 2 | Todos os caminhos de administração/criação de grupo durante troca de conta ou conversa |
| Sistemas backend | Testes de rotas para acesso, metadados, fichas, personagens e erros | Equivalência integral do documento OpenAPI e serialização após mover os JSON Schemas |

Essas lacunas orientam testes futuros; não constituem, por si, bugs confirmados. A renderização estática não executa os efeitos e handlers de um componente montado.

## Alternativas de execução

| Abordagem | Benefício | Custo/risco | Proposta |
| --- | --- | --- | --- |
| Separar apenas blocos de JSX dos maiores arquivos | Facilita navegação em alguns trechos | Pode aumentar props sem reduzir regras acopladas | Usar apenas quando houver bloco de apresentação com contrato pequeno |
| Extrair uma regra pura por vez | Cria fronteira testável e mantém interação/permissões | Redução de linhas modesta | **Escolhida como recomendação para o calendário** |
| Criar hooks para todos os estados/cargas | Pode organizar coordenação assíncrona | Exige novos testes de montagem, cancelamento, identidade e falhas; pode só deslocar o monólito | Adiar até existir um domínio de estado bem delimitado e cobertura de interação |

## Primeiro piloto proposto

**Destino:** `frontend/src/features/daily-login/daily-login-calendar-model.ts`, acompanhado de teste focado. Consumidor: `SystemManagementPage`; o cartão visual mantém seu contrato.

1. Extrair a atualização imutável da recompensa de um dia, hoje em `changeReward`: manter busca de nome no catálogo, defaults de quantidade/moeda, preservação dos outros dias e ordenação por dia da semana.
2. Extrair a montagem do payload usado por `saveCalendar`: selecionar dias 1–7, manter campos enviados e default zero para moeda ausente. Retornar payload válido ou ausência de payload, com a mesma decisão de rejeição atual.
3. Cobrir sete dias completos/incompletos, quantidade inteira de 1 a 1.000.000, moeda finita entre 0 e 9.999.999.999,99, precisão de centavos com a tolerância atual de 0,0001, ordenação e imutabilidade.
4. Manter chamadas API, busy, mensagens, sessão, carregamento e decisões Owner/Admin no componente. Não adicionar hook, contexto ou biblioteca.
5. Rodar os novos testes de modelo, testes do cartão diário e typecheck frontend. Verificar que o markup e o contrato do payload não mudaram.

O cartão diário tem uma checagem própria de completude para habilitar o formulário; ela não é idêntica à rejeição feita pelo submit. Unificar ou endurecer ambas mudaria comportamento e fica fora desta extração. O modelo inicial deve preservar a regra atual do submit, sem introduzir validação adicional de UUID/catalogação ou outras mudanças silenciosas.

Aceite: regras de edição/payload testáveis fora de React, consumidor usando essas regras, mesmos campos/limites/erros visíveis e ausência de alterações nos outros fluxos de gerenciamento. Essa proposta é um recorte da Fase 3.3, não sua conclusão integral.

## Ordem sugerida após o piloto

1. Avaliar extração dos JSON Schemas de `game-systems.routes.ts`, com comparação do OpenAPI/serialização antes e depois.
2. Cobrir comportamento assíncrono de criação/administração de grupo e então separar essa responsabilidade do painel de mensagens.
3. Avaliar comandos/controles do builder com testes de interação. Reexaminar trocas, conta e amigos apenas onde os testes e o uso demonstrarem necessidade.

Não há compromisso de implementar toda essa lista: cada recorte deve demonstrar benefício e ter seu escopo aprovado.

## Verificação desta avaliação

- Inspeção dos sete arquivos, módulos auxiliares e testes associados.
- Frontend: **8 arquivos, 56 testes aprovados**, cobrindo sheet-model, acessibilidade do editor, composer/view de trocas, loader de conta, amigos, mensagens e inbox.
- Backend: `test/game-systems.routes.test.ts`, **26 testes aprovados**.
- `git diff --check`: aprovado.

Comandos:

```powershell
npm test --workspace @rpg/frontend -- src/features/system-creation/sheet-model.test.ts test/editor-accessibility.test.ts test/trading-composer.test.ts test/trading-render.test.ts test/account-settings-loader.test.ts test/friends-render.test.ts test/messages-render.test.ts test/message-inbox.test.ts
npm test --workspace @rpg/backend -- test/game-systems.routes.test.ts
```

Nenhum código de produto, dependência ou schema foi alterado nesta avaliação. Sem browser, consulta remota, Docker, deploy, commit ou push. Não se repetiu build completo para uma entrega documental. O inventário privado de destinos não foi lido nem incluído.
