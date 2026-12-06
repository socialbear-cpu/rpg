# Fase 3.3 — extração do modelo do calendário diário

Data: 04/12/2026. Primeiro recorte aprovado na [avaliação de responsabilidades](component-responsibility-assessment.md).

## Alteração

`frontend/src/features/daily-login/daily-login-calendar-model.ts` reúne duas funções puras:

- `changeDailyLoginReward`: atualiza uma recompensa, consulta o nome no catálogo, cria os defaults quando o dia está ausente e ordena os dias sem alterar o calendário original.
- `buildDailyLoginSchedule`: monta os sete dias do payload e devolve `null` quando a regra atual do submit rejeita os dados.

`SystemManagementPage` passa a usar essas funções. O modelo importa somente tipos do módulo de API; não chama rede, não conhece React e não contém permissões ou estado de sessão. Não foi criado hook, contexto ou dependência.

## Comportamento preservado

- Quantidade inteira de 1 a 1.000.000; moeda finita de 0 a 9.999.999.999,99.
- Precisão de centavos com a tolerância já usada de 0,0001 após multiplicar o valor por 100; nenhum arredondamento novo no payload.
- Moeda ausente vira zero. Payload contém apenas dia, item, quantidade, moeda e `is_active`.
- Seleção do primeiro registro de cada dia 1–7, sem passar a rejeitar duplicados ou registros fora desse intervalo nesta extração.
- Nenhuma validação nova de UUID ou pertencimento ao catálogo no submit. A habilitação visual própria do cartão permanece como antes.
- Calendário nulo, chamada API, busy, mensagens, sessão, permissões, carregamento, JSX e demais ações permanecem na página.

O objetivo é tornar as regras existentes testáveis, sem alterar sua política de validação.

## Verificação

| Verificação | Resultado |
| --- | --- |
| Antes da implementação | Suite do novo modelo falhou por módulo ausente; 8 testes existentes do cartão passaram |
| Modelo puro | **29 casos aprovados**: edição/criação, ordenação, imutabilidade, preservação dos outros campos, semana incompleta, item vazio, limites, NaN/infinito e centavos |
| Cartão diário existente | **8 testes aprovados** |
| Typecheck frontend | Aprovado, incluindo geração de tipos Next e compilação do pacote de contratos |
| Comparação AST com a página anterior | Todos os statements do corpo da página fora de `changeReward`/`saveCalendar` idênticos, inclusive JSX, efeitos e decisões de acesso |
| `git diff --check` | Aprovado |
| Revisão independente somente leitura | Sem bloqueios; confirmou equivalência das regras, integração na página e cobertura dos limites |

Comandos:

```powershell
npm test --workspace @rpg/frontend -- test/daily-login-calendar-model.test.ts test/daily-login-render.test.ts
npm run typecheck --workspace @rpg/frontend
git diff --check
```

Não foi repetido build completo ou ensaio visual para esta extração de regra pura, sem alteração de markup/CSS. A comparação de fonte e os testes de cartão não substituem um teste de toda a página montada; a lacuna de coordenação assíncrona identificada na avaliação continua aberta.

Sem mudanças no backend, contratos HTTP, schema de banco, dependências ou configuração. Sem Docker, consulta remota, deploy, commit ou push. As alterações das fases anteriores foram preservadas.
