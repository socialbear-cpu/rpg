# AGENTS.md — Bifrost RPG

## Escopo e autonomia

- Defina objetivo, restrições, aceite e falhas prováveis. Explicite suposições relevantes e esclareça ambiguidades que comprometam a entrega.
- Em tarefas não triviais, informe o plano e a verificação previstos antes de grandes mudanças. Execute o escopo autorizado, preserve a árvore local e respeite as suspensões vigentes.
- Faça a menor alteração suficiente. Priorize componentes, serviços e contratos existentes. Mantenha as fronteiras por domínio e alinhe backend, consumidor e testes quando o comportamento cruzar camadas. Evite refatorações e funcionalidades fora do escopo.

## Contexto da sessão

Comece por estas instruções, pela tarefa atual e por `git status --short --branch`. Consulte os `AGENTS.md` dos diretórios afetados. Na retomada do plano, leia seu checkpoint e as linhas da tarefa e das dependências pelo ID. As demais leituras dependem da tarefa.

| Quando precisar de | Leia |
| --- | --- |
| Stack, entradas e módulos | [Arquitetura](docs/ARCHITECTURE.md) |
| Identidade visual e componentes de UI | [Design system](docs/DESIGN_SYSTEM.md) |
| Prioridades, dependências ou retomada | [Plano mestre](docs/MASTER_PLAN_STATUS.md) |
| Comandos, ambiente ou evidências de qualidade | [Testes](docs/TESTING.md) |

- Use `rg` ou `rg --files` no módulo afetado. Reaproveite contexto e abra só o diff ou trecho necessário. Consulte históricos por ID, seção ou assunto. Siga a instrução atual do usuário e o checkpoint vigente.

## Verificação e continuidade

- Quando prático, reproduza a falha com a menor verificação relevante. Rode testes direcionados antes de suítes abrangentes. Amplie a cobertura quando o risco, o contrato entre camadas ou a entrega exigir.
- Filtre logs e registre comando, código de saída, falha relevante e caminho do log, quando houver. Após três tentativas de correção da mesma falha, registre evidência e bloqueio e prossiga com o trabalho independente autorizado.
- Classifique a tarefa antes de iniciar as autocorreções. O limite cumulativo por tarefa, incluindo retomadas, é de 5 para tarefas simples, 8 para intermediárias e 12 para complexas. Conte cada tentativa de correção, inclusive de teste e infraestrutura. Ao atingir qualquer limite, registre a evidência e encerre a autocorreção correspondente.
- Interrompa um ciclo antes do limite se faltar uma nova hipótese verificável ou evidência de progresso técnico. Registre o bloqueio e prossiga com o trabalho independente autorizado.
- Ao concluir, pausar ou antes de perder contexto, atualize o checkpoint do [plano mestre](docs/MASTER_PLAN_STATUS.md) ou o registro da tarefa. Inclua ID, estado, escopo, branch e base, arquivos, verificações, bloqueios e próximo passo. Registre [métricas de tokens](docs/TESTING.md#registro-de-tokens) apenas quando efetivamente disponibilizadas.
