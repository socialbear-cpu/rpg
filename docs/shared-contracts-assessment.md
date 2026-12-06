# Fase 3.2 — avaliação de contratos compartilhados

Evolução posterior: os contratos foram ampliados aos 13 domínios existentes, mensagens/grupos e 99 tipos HTTP. A documentação de sucesso cobre as 102 operações atuais. Ver [validação consolidada](quality-completion-validation.md). O diagnóstico abaixo preserva o estado anterior à ampliação.

Data: 04/12/2026. Escopo executado: avaliar contratos, fontes de verdade, geração OpenAPI, validação de respostas e compatibilidade. Esta etapa não migra contratos nem muda o comportamento da aplicação.

Implementação posterior aprovada e concluída para o piloto de perfil: [relatório de validação](profile-contract-validation.md). A avaliação abaixo registra a situação anterior ao piloto; os demais domínios continuam pendentes.

## Conclusão

Recomenda-se iniciar por um piloto de **perfil próprio**, com contratos neutros por domínio e reutilização do schema Zod existente. O frontend deve consumir tipos de entrada/saída por `import type`; o backend continua responsável pela validação runtime. A fachada `frontend/src/api.ts` permanece compatível.

Perfil é um candidato pequeno: `Profile` tem a mesma estrutura nas duas camadas; o PATCH já possui schema e testes negativos. Sistemas e fichas combinam defaults, normalização, formatos de armazenamento e respostas HTTP, portanto têm maior risco para a primeira extração.

Não se recomenda gerar todos os tipos a partir do OpenAPI atual. A documentação ainda não descreve muitas respostas de sucesso e contém schemas genéricos. Também não se recomenda importar schemas diretamente de `backend/src` no frontend: isso acoplaria o cliente à estrutura interna do servidor e ao seu build.

## Estado observado

| Área | Evidência no repositório | Consequência |
| --- | --- | --- |
| Frontend | 18 módulos em `frontend/src/api/`, com interfaces locais e transporte genérico | A divisão facilita adoção por domínio, mas ainda há duplicação estrutural |
| Transporte | `authenticatedRequest<T>` termina em `data as T` | O parâmetro genérico não valida o JSON em runtime |
| Backend | Zod para entradas e diversas respostas de repositórios; tipos frequentemente inferidos | Reaproveitar schemas existentes evita outra descrição manual das mesmas regras |
| OpenAPI | `register-app.ts` registra Swagger; várias rotas usam JSON Schema manual ou `swaggerTransform` | Documentação e validação Zod são fontes distintas hoje |
| Build | Backend usa NodeNext e `rootDir: src`; frontend usa resolução bundler | Um pacote neutro precisa de exports/build explícitos; import relativo de código externo não é uma solução estável |
| Opcionalidade | `exactOptionalPropertyTypes` habilitado no backend e ausente no frontend | Ausência de campo e `undefined` explícito precisam ser tratados conscientemente |

## Auditoria local de OpenAPI

A aplicação foi inicializada em modo de teste, sem escutar porta ou chamar rotas de negócio. `app.swagger()` produziu:

| Métrica | Resultado |
| --- | --- |
| Operações método/caminho no documento | 102 |
| Operações com algum schema JSON em resposta 2xx | 47 |
| Operações sem schema JSON de sucesso | 55 |
| Entre as 47: schema de sucesso apenas objeto genérico com propriedades adicionais | 6 |
| Chamadas HTTP externas durante a auditoria | 0 |

Esses números medem a documentação emitida, não a qualidade ou ausência de validação runtime. Por exemplo, salas e voz validam dados com Zod no código, mas não publicam schemas de sucesso correspondentes. Os seis objetos genéricos aparecem em gravação do calendário diário, criação de troca, criação/atualização/início de eventos e atualização do lobby. A contagem inclui health/readiness e não inclui operações diretas do frontend com Auth/Storage.

Antes de usar OpenAPI como origem global, completar respostas HTTP e distinguir seus formatos dos retornos de RPC/repositório. `swaggerTransform` muda a documentação; sua presença não significa que aquela transformação participe da validação de requests. A separação é descrita no [README oficial de fastify-swagger](https://github.com/fastify/fastify-swagger#transform).

## Comparação estrutural de tipos

Foram comparados **32 pares de tipos exportados com o mesmo nome** entre os módulos frontend e os arquivos `*.schema.ts` do backend. A comparação usa atribuição TypeScript nas duas direções, sem converter os tipos em `any`.

- Com `exactOptionalPropertyTypes: true`, 17 pares permitem atribuição mútua; 15 não permitem ao menos uma direção.
- Repetindo com a flag desabilitada, 25 permitem atribuição mútua; sete continuam diferentes.

Não são 15 bugs comprovados. O teste não cobre todos os contratos, nomes diferentes, tipos inline, refinamentos runtime ou serialização HTTP. Parte das diferenças decorre de `campo?: T` versus `campo?: T | undefined`. A [documentação TypeScript](https://www.typescriptlang.org/tsconfig/exactOptionalPropertyTypes.html) explica essa distinção.

| Caso | Diferença concreta | Tratamento recomendado |
| --- | --- | --- |
| `Profile` / `ProfilePatch` | Perfil tem estrutura equivalente; patch inferido do Zod aceita `undefined` nos opcionais, diferentemente da interface sob a flag estrita | Compartilhar o contrato de entrada, preservar normalização e testes de rejeição; não mudar tsconfig globalmente |
| Recompensa diária | Frontend torna moeda opcional em vários tipos; backend define moeda/valor como obrigatórios ou com default | Separar entrada antes do parse, saída normalizada e resultado HTTP; não simplesmente substituir todos os aliases |
| `GameSystem` | Frontend admite ausência de vários campos que o schema normaliza com defaults | Preservar compatibilidade legada de forma explícita e testar fixtures antigas antes de endurecer consumidores |
| `UpdateGameSystemInput` | Frontend permite omitir `is_public` por herdar o campo opcional de `GameSystem`; backend exige boolean | A futura migração deve conferir cada produtor do payload, em vez de copiar o tipo de entidade para a entrada |
| Eventos | Backend aceita descrição ausente e a transforma em null; frontend exige string/null em `SystemEventInput` | Usar tipo de entrada para o request e tipo de saída para o objeto validado |
| Trocas | Schema de mutação do repositório contém estados de falha; a rota os converte em status HTTP e `{ error }` | Compartilhar o contrato HTTP de sucesso, não a união inteira da RPC como resposta 2xx |
| Salas | Input aceita argumento legado `character_id`; request frontend atual envia nome/descrição. Resposta de configuração usa papel enum, frontend usa string em membros | Preservar subconjunto enviado e comportamento atual; avaliar estreitamento separadamente |
| Fichas / XP | Tipos estruturais não expressam unicidade, limites, dependências entre campos ou condições | Conservar refinamentos e testes Zod, mesmo após compartilhar os tipos |

Zod permite inferir separadamente `z.input` e `z.output`; defaults e transforms podem produzir tipos diferentes. Essa distinção está na [documentação oficial](https://zod.dev/basics#inferring-types). Não usar indiscriminadamente `z.infer` de uma saída normalizada como tipo de payload do navegador.

## Alternativas

| Abordagem | Benefício | Custo/limite | Decisão proposta |
| --- | --- | --- | --- |
| Compartilhar apenas interfaces TypeScript | Pequeno impacto no bundle e adoção simples | Regras runtime continuam descritas separadamente; pode manter drift entre tipos e schemas | Útil para DTOs sem schema, insuficiente como única estratégia |
| Pacote neutro por domínio com schemas existentes e tipos inferidos | Reutiliza validação e permite distinguir input/output; frontend pode importar só tipos | Exige configurar exports/build e preservar refinamentos/compatibilidade | **Recomendada para piloto de perfil** |
| Gerar contratos/client completo por OpenAPI | Aproxima documentação e consumidores; útil para clientes externos | Hoje 55 operações sem schema JSON de sucesso e seis respostas genéricas; etapas prévias e novo tooling | Reavaliar após melhorar cobertura por domínio |

Não se propõe trocar a stack, introduzir um framework de API ou migrar todos os domínios simultaneamente.

## Piloto proposto para implementação posterior

1. Criar um pacote interno neutro de contratos com entrada pública por domínio, começando apenas por perfil próprio. Sem acesso a ambiente, Fastify, Supabase, banco ou módulos de servidor.
2. Mover o schema de patch e a estrutura do perfil para essa origem. Backend reexporta os nomes atuais; frontend importa tipos e mantém os exports da fachada.
3. Distinguir payload aceito e patch normalizado. Preservar trim/lowercase, limites, HTTPS, null para limpeza, rejeição de chaves desconhecidas, patch vazio e alteração isolada de username.
4. Manter inicialmente a validação de responses do frontend como está. Preparar uma decisão separada para validação seletiva por endpoint, com erro de contrato explícito e sem retry automático de mutações. Não adicionar validação global silenciosa nesta extração.
5. Verificar compatibilidade de tipos, schema e rotas de perfil, HTTP frontend, builds das duas camadas e ausência de imports runtime do backend no cliente.

Aceite do piloto: uma origem para os contratos de perfil, mesmos nomes públicos, mesmos requests e erros de negócio, nenhum privilégio/fluxo de Auth alterado e nenhuma dependência de código de servidor no bundle cliente. Alterações de outros domínios ficam fora desse piloto.

## Compatibilidade e respostas

O prefixo `/api/v1` continua. Não há necessidade demonstrada de uma nova versão de API para extrair contratos. O pacote interno pode começar privado e evoluir junto dos workspaces; mudanças incompatíveis de campos obrigatórios, nullability ou enums devem ter teste e decisão explícita. Durante adoção gradual, campos opcionais legados não devem virar obrigatórios sem evidência dos consumidores.

Validar respostas no navegador pode detectar drift, mas também muda o comportamento atual de aceitar JSON 2xx. Essa mudança requer fixtures válidas/legadas, casos malformados, estratégia para campos adicionais e tratamento visível de erro. O schema HTTP de saída não deve aplicar transforms de entrada que reescrevam dados recebidos. Zod no backend continua sendo necessário independentemente da eventual validação do cliente.

## Verificação desta avaliação

- Extração local do OpenAPI e comparação de tipos: executadas, resultados acima; nenhum HTTP externo.
- `npm test --workspace @rpg/backend -- test/health.test.ts test/profile.schema.test.ts test/profile.routes.test.ts test/chats.routes.test.ts test/system-events.routes.test.ts test/experience.routes.test.ts`: **6 arquivos, 111 testes aprovados**.
- Nenhuma mudança em código de produto, dependências, lockfile, tsconfig ou schemas. Build completo não foi repetido porque esta entrega é documental; a Fase 3.1 já registra seu build aprovado.
- Sem consulta remota, infraestrutura, Docker, deploy, commit ou push. O inventário privado de destinos não foi lido nem incluído.

Os scripts/JSON de investigação ficam no diretório local já ignorado `docs/superpowers/`; este documento contém os resultados necessários para revisão e o escopo concreto recomendado.
