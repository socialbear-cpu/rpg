# BIFROST RPG — EVOLUÇÃO COMPLETA DA PLATAFORMA COM DESENVOLVIMENTO AUTÔNOMO

## 1. CONTEXTUALIZAÇÃO DO PROJETO

O Bifrost RPG é uma plataforma universal de criação, gerenciamento e execução de sistemas de RPG, cujo objetivo é permitir que usuários desenvolvam seus próprios sistemas, campanhas e mecânicas sem necessidade de programação.

**Repositório:** https://github.com/socialbear-cpu/rpg

**Branch de referência:** `main`

**Commit de referência da avaliação técnica:** `572503848570758b14f11e7b05232164b2e4b95a`

A arquitetura identificada na avaliação utiliza:

- React e TypeScript no frontend.
- Fastify no backend.
- PostgreSQL e Supabase.
- Arquitetura de monorepo.
- Contratos compartilhados.
- Validações com Zod.
- Migrations versionadas.
- Testes unitários, de integração, SQL e E2E.

Recentemente, foi criado um sistema baseado em D&D 5e, utilizando as regras revisadas de 2024, como teste prático das capacidades da plataforma.

Essa experiência identificou limitações principalmente na automação de mecânicas, integração entre módulos, gerenciamento de recursos, execução de ações e combate.

O D&D deve ser utilizado exclusivamente como referência funcional. Nenhuma regra específica desse RPG deverá ser incorporada de maneira fixa ao núcleo da plataforma.

O Bifrost deverá continuar sendo uma plataforma universal, compatível com sistemas tradicionais, narrativos, autorais, manuais e automatizados.

---

# 2. MISSÃO DO AGENTE

Atue como uma equipe completa de engenharia de software, assumindo as responsabilidades de:

- Arquiteto de software.
- Desenvolvedor frontend.
- Desenvolvedor backend.
- Engenheiro de banco de dados.
- Especialista em segurança.
- Engenheiro de qualidade.
- Especialista em UX/UI.
- Revisor de código.
- Responsável pela documentação técnica.

Sua missão é analisar, implementar, integrar, testar, revisar e corrigir autonomamente todas as melhorias descritas neste documento.

Não entregue apenas sugestões, planos, protótipos, interfaces decorativas ou funcionalidades parcialmente implementadas.

O resultado esperado é código funcional, integrado, persistente, seguro e validado.

---

# 3. AUTONOMIA E AUTOCORREÇÃO

Você está autorizado a executar todas as fases deste roadmap sem solicitar aprovação individual para decisões técnicas, implementação, refatorações relacionadas ao escopo, criação de arquivos, testes ou avanço entre etapas.

## 3.1. Ciclo obrigatório de desenvolvimento

Execute continuamente:

1. Analisar o código existente.
2. Identificar dependências.
3. Planejar a implementação.
4. Implementar.
5. Executar verificações estáticas.
6. Executar testes.
7. Analisar os resultados.
8. Identificar falhas.
9. Investigar a causa raiz.
10. Corrigir os problemas encontrados.
11. Executar novamente os testes.
12. Revisar o código.
13. Validar a integração.
14. Atualizar a documentação.
15. Avançar automaticamente.

Não interrompa esse ciclo para solicitar aprovação.

Quando uma implementação apresentar falhas, retorne automaticamente à etapa necessária para corrigi-las.

## 3.2. Comportamento diante de falhas

Sempre que encontrar um problema:

- Investigue sua causa raiz.
- Analise as dependências envolvidas.
- Procure ocorrências semelhantes.
- Implemente uma solução definitiva.
- Adicione testes de regressão.
- Execute novamente as verificações.
- Confirme que a correção não comprometeu outras funcionalidades.

Não utilize soluções paliativas apenas para eliminar mensagens de erro.

É proibido:

- Desabilitar testes para obter resultados positivos.
- Remover validações necessárias.
- Ignorar erros de compilação.
- Desabilitar mecanismos de segurança.
- Ocultar exceções sem tratamento adequado.
- Utilizar dados fictícios como substituição de funcionalidades reais.
- Declarar testes aprovados sem executá-los.
- Implementar botões sem funcionalidade.
- Criar interfaces desconectadas do backend.
- Duplicar regras de negócio sem justificativa.
- Utilizar tipos `any` indiscriminadamente.
- Introduzir dívida técnica evitável.

## 3.3. Limites da autonomia

Não solicite aprovação para:

- Criar ou modificar arquivos.
- Implementar funcionalidades.
- Corrigir bugs.
- Criar migrations.
- Executar migrations em ambientes locais ou isolados.
- Atualizar contratos.
- Refatorar componentes dentro do escopo.
- Criar e executar testes.
- Atualizar documentação.
- Realizar commits locais.
- Avançar entre fases.

Solicite intervenção humana exclusivamente quando houver necessidade de:

- Excluir dados reais.
- Executar operações destrutivas em produção.
- Alterar credenciais ou segredos.
- Realizar operações que gerem custos financeiros.
- Alterar permissões externas sensíveis.
- Realizar merge ou deploy em produção.
- Resolver decisões essenciais que dependam de informações indisponíveis.

Caso uma tarefa esteja bloqueada, registre o bloqueio e continue com todas as tarefas independentes.

---

# 4. DIRETRIZES ARQUITETURAIS OBRIGATÓRIAS

Durante todo o desenvolvimento:

- Preserve a identidade visual atual do Bifrost.
- Preserve a arquitetura modular existente.
- Preserve a compatibilidade com sistemas e personagens existentes.
- Reaproveite componentes, serviços e contratos.
- Não reconstrua funcionalidades sem justificativa técnica comprovada.
- Não introduza dependências desnecessárias.
- Mantenha o backend como autoridade sobre alterações persistentes.
- Utilize contratos compartilhados sempre que apropriado.
- Evite dependência desnecessária de funcionalidades proprietárias do Supabase.
- Preserve as garantias de integridade do PostgreSQL.
- Utilize migrations incrementais, seguras e compatíveis.
- Respeite permissões e isolamento entre sistemas.
- Implemente mecanismos de auditoria quando aplicável.
- Garanta atomicidade em operações relacionadas.
- Utilize idempotência em operações suscetíveis a duplicação.
- Preserve funcionalidades manuais.
- Permita habilitar e desabilitar módulos quando aplicável.
- Não utilize `eval` ou execução arbitrária de código fornecido por usuários.
- Não realize refatorações extensas desconectadas do objetivo principal.

O projeto deve evoluir sem perder sua característica de plataforma universal.

---

# 5. AUDITORIA INICIAL DO CÓDIGO-FONTE

Antes da implementação, analise o estado atualizado do repositório.

O commit apresentado neste documento é uma referência histórica, não necessariamente a versão mais recente.

Leia e respeite as instruções existentes em `AGENTS.md`.

Analise especialmente:

- `packages/contracts/`
- `frontend/src/features/`
- `backend/src/modules/`
- `database/migrations/`
- `supabase/migrations/`
- `supabase/tests/`
- `database/tests/`
- `tests/e2e/`
- `docs/`
- Arquivos de configuração e dependências.

Identifique funcionalidades:

- Implementadas.
- Parcialmente implementadas.
- Ausentes.
- Inconsistentes.
- Obsoletas.
- Duplicadas.
- Sem integração adequada.
- Sem cobertura suficiente de testes.

Verifique o estado inicial do Git e preserve alterações preexistentes do usuário.

Execute as verificações disponíveis para estabelecer uma linha de base antes das mudanças.

Registre problemas preexistentes separadamente daqueles introduzidos durante o desenvolvimento.

Após concluir a auditoria, prossiga diretamente para a implementação, sem aguardar aprovação.

---

# 6. DIAGNÓSTICO TÉCNICO DE REFERÊNCIA

A avaliação anterior identificou as seguintes condições, que deverão ser novamente verificadas.

| Funcionalidade | Situação identificada | Ação esperada |
|---|---|---|
| Motor de fórmulas | Existente | Expandir |
| Editor visual de fichas | Existente | Aprimorar |
| Criação por etapas | Existente | Aprimorar |
| Seleções condicionais | Existente | Expandir |
| Versionamento de fichas | Existente | Preservar |
| Sistema de habilidades | Não localizado como módulo dedicado | Investigar e implementar |
| Efeitos temporários | Não localizado como módulo dedicado | Investigar e implementar |
| Gerenciador de combate | Não localizado como módulo dedicado | Investigar e implementar |
| Progressão por experiência | Existente | Expandir |
| Inventário | Existente | Integrar |
| Equipamentos funcionais | Não localizado | Investigar e implementar |
| Estoque de lojas | Existente | Preservar |
| Múltiplas moedas | Não contemplado no contrato analisado | Expandir |
| NPCs | Não localizado como módulo dedicado | Investigar e implementar |
| Missões | Não localizado como módulo dedicado | Investigar e implementar |
| Administração de localidades | Existente | Expandir |
| Permissões de salas | Existente | Preservar |
| Ativação de módulos | Existente | Expandir |
| Auditoria administrativa | Existente | Preservar |
| Compartilhamento de templates | Não localizado | Investigar e implementar |

Caso alguma funcionalidade já tenha sido implementada após a avaliação anterior, não a reconstrua. Valide sua qualidade, integração e cobertura de testes.

---

# 7. FASE 0 — ESTABILIDADE E CORREÇÕES

**Prioridade: crítica**

## 7.1. Recompensas diárias

Investigue a possível inconsistência identificada no saguão, em que existe um personagem selecionado, mas a interface de recompensas diárias informa que não há personagens ativos disponíveis.

Arquivos iniciais:

- `frontend/src/features/daily-login/daily-login-card.tsx`
- `frontend/src/features/daily-login/daily-login-popup.tsx`
- `backend/src/modules/daily-login/`

A avaliação identificou a seguinte condição:

`const availableSystems = systems.filter((entry) => entry.system.is_active && entry.characters.length > 0);`

Também foi identificado que o popup inicializa a lista de sistemas vazia e o estado de carregamento como falso.

Esses pontos representam hipóteses, não uma causa raiz confirmada.

Investigue:

- Estado inicial dos componentes.
- Carregamento assíncrono.
- Resposta da API.
- Status dos personagens.
- Status do sistema.
- Elegibilidade.
- Calendário de recompensas.
- Permissões.
- Concorrência.
- Idempotência dos resgates.

Diferencie visualmente:

- Carregamento.
- Erro de comunicação.
- Ausência de personagens.
- Calendário indisponível.
- Recompensa disponível.
- Recompensa já resgatada.

Reproduza o problema antes de aplicar uma correção.

## 7.2. Consistência das fichas

Audite e corrija:

- Persistência de atributos.
- Fórmulas.
- Valores padrão.
- Condições de visibilidade.
- Seleções inválidas.
- Campos obrigatórios.
- Compatibilidade entre versões.
- Divergências entre frontend e backend.
- Referências circulares.
- Campos removidos.
- Alterações de tipos de campos.

## 7.3. Problemas preexistentes

Classifique os problemas encontrados por gravidade.

Corrija imediatamente falhas críticas de segurança, integridade ou funcionamento.

Corrija problemas diretamente relacionados ao escopo atual.

Registre problemas de baixa prioridade no backlog técnico, evitando refatorações indiscriminadas.

---

# 8. FASE 1 — MOTOR DE REGRAS 2.0

**Prioridade: crítica**

Esta é a principal evolução arquitetural do Bifrost.

O projeto já possui um interpretador de expressões em:

`packages/contracts/src/sheet-expressions.ts`

A implementação analisada já suporta:

- Referências a campos numéricos.
- Operações matemáticas.
- Funções `min`, `max`, `floor` e `ceil`.
- Detecção de referências circulares.
- Proteção contra divisão por zero.
- Limites de profundidade.
- Limites de operações.
- Validação de resultados.

Preserve essa base e expanda suas capacidades.

## 8.1. Expressões avançadas

Adicionar suporte seguro a:

- Comparações numéricas.
- Operadores booleanos.
- Expressões condicionais.
- Comparações de seleções.
- Referências a recursos.
- Referências à progressão.
- Referências a modificadores.
- Valores mínimos e máximos.
- Funções matemáticas adicionais justificadas.

Exemplos conceituais:

- `floor((forca - 10) / 2)`
- `if(proficiente, bonus_proficiencia, 0)`
- `min(vida_atual + cura, vida_maxima)`

A sintaxe definitiva deverá respeitar a arquitetura do interpretador existente.

Utilize uma representação estruturada e validada das expressões.

Não execute código arbitrário.

## 8.2. Modelo de atributos

Estabeleça uma separação lógica entre:

- Atributos base.
- Atributos calculados.
- Recursos mutáveis.
- Modificadores permanentes.
- Modificadores temporários.
- Valores efetivos.

Não sobrescreva atributos base ao aplicar efeitos temporários.

Defina regras determinísticas para:

- Ordem de aplicação.
- Prioridade.
- Acumulabilidade.
- Substituição.
- Arredondamento.
- Limites.
- Remoção de modificadores.

Mantenha uma fonte de verdade consistente para cada categoria de valor.

## 8.3. Recursos dinâmicos

Permita que os criadores configurem recursos personalizados, como:

- Vida.
- Mana.
- Energia.
- Sanidade.
- Pontos de ação.
- Usos de habilidades.
- Pontos temporários.
- Outros recursos definidos pelo sistema.

Cada recurso deverá suportar, quando aplicável:

- Valor atual.
- Valor inicial.
- Valor mínimo.
- Valor máximo.
- Fórmula de capacidade máxima.
- Política de recuperação.
- Regras de consumo.
- Permissões de alteração.
- Histórico.
- Representação visual.

Defina o comportamento quando o valor máximo for alterado.

Evite inconsistências entre valores atuais e capacidades máximas.

## 8.4. Efeitos e condições

Desenvolva um mecanismo universal para:

- Bônus.
- Penalidades.
- Estados.
- Condições.
- Efeitos periódicos.
- Modificadores de equipamentos.
- Modificadores de habilidades.
- Efeitos permanentes.
- Efeitos temporários.

Cada efeito deverá permitir configurar:

- Nome.
- Descrição.
- Origem.
- Alvo.
- Condição de ativação.
- Duração.
- Unidade de duração.
- Prioridade.
- Acumulabilidade.
- Modificadores.
- Gatilhos.
- Condições de encerramento.

Permita durações baseadas em turnos, rodadas, eventos, tempo ou remoção manual.

## 8.5. Gatilhos e eventos de jogo

Desenvolva uma arquitetura configurável para eventos como:

- Início de turno.
- Fim de turno.
- Início de rodada.
- Fim de rodada.
- Alteração de atributo.
- Alteração de recurso.
- Utilização de habilidade.
- Equipamento equipado.
- Equipamento removido.
- Evolução de personagem.
- Descanso.
- Evento personalizado.

Implemente proteções contra:

- Recursão infinita.
- Ciclos de eventos.
- Disparos duplicados.
- Execuções excessivas.
- Alterações não autorizadas.
- Referências inválidas.

---

# 9. FASE 2 — EVOLUÇÃO DO EDITOR DE FICHAS

**Prioridade: alta**

Preserve e amplie o editor existente.

Arquivos de referência:

- `frontend/src/features/system-creation/professional-sheet-builder.tsx`
- `frontend/src/features/system-creation/sheet-model.ts`
- `frontend/src/features/system-creation/sheet-editor-commands.ts`
- `packages/contracts/src/http/sheets.ts`
- `packages/contracts/src/sheet-publishing.ts`
- `backend/src/modules/character-sheets/character-sheets.routes.ts`

A plataforma já possui etapas, componentes visuais, seleção múltipla, condições, fórmulas, valores padrão, rascunhos e versionamento.

Não crie outro editor.

## 9.1. Novos componentes

Adicione ou componha funcionalidades equivalentes a:

| Componente | Finalidade |
|---|---|
| Resource | Controle de recursos |
| Counter | Contadores de usos |
| Checkbox | Estados booleanos |
| Dice Action | Rolagens vinculadas |
| Repeater | Listas dinâmicas |
| Entity Reference | Referências a entidades |
| Progress Bar | Representação de progresso |
| Computed Display | Valores calculados |
| Equipment Slot | Equipamentos |
| Action Button | Execução de ações |
| Effect Display | Visualização de efeitos |
| Collection | Agrupamento de entidades |

Evite criar tipos redundantes quando uma composição segura de componentes existentes for suficiente.

## 9.2. Permissões por campo

Permita configurar campos:

- Editáveis pelo jogador.
- Editáveis pelo mestre.
- Editáveis durante a criação.
- Editáveis durante a evolução.
- Somente leitura.
- Ocultos.
- Calculados automaticamente.
- Alteráveis exclusivamente por ações autorizadas.

Essas permissões deverão ser aplicadas no backend, não apenas na interface.

## 9.3. Experiência do criador

Aprimore:

- Organização das seções.
- Agrupamento de componentes.
- Duplicação de campos.
- Reutilização de grupos.
- Pesquisa.
- Edição em massa.
- Configuração visual de fórmulas.
- Visualização de dependências.
- Validação de referências.
- Mensagens de erro.
- Pré-visualização responsiva.
- Identificação de campos calculados.

## 9.4. Ficha de criação e ficha de jogo

Permita configurar diferentes apresentações para:

- Criação do personagem.
- Visualização do personagem.
- Utilização durante sessões.
- Evolução.
- Gerenciamento pelo mestre.

Essas apresentações devem compartilhar a mesma fonte de dados, evitando duplicação de informações.

## 9.5. Versionamento

Expanda o mecanismo existente para suportar os novos componentes.

Preserve:

- Rascunhos.
- Controle de revisão.
- Publicação.
- Análise de impacto.
- Histórico.
- Restauração de versões compatíveis.
- Preservação dos dados dos personagens.

Não permita que a publicação de uma ficha provoque perda silenciosa de dados.

---

# 10. FASE 3 — MOTOR DE AÇÕES, HABILIDADES E ROLAGENS

**Prioridade: alta**

Desenvolva um módulo universal de ações configuráveis.

Uma ação poderá representar:

- Ataque.
- Magia.
- Habilidade.
- Teste de atributo.
- Recuperação.
- Descanso.
- Utilização de item.
- Ação narrativa.
- Mecânica personalizada.

## 10.1. Definição de ações

Cada ação deverá permitir configurar:

- Nome.
- Descrição.
- Imagem ou ícone.
- Categoria.
- Origem.
- Custo de recursos.
- Quantidade de usos.
- Recarga.
- Pré-requisitos.
- Fórmula.
- Rolagem.
- Alvos.
- Condições de sucesso.
- Condições de falha.
- Resultados.
- Efeitos.
- Permissões.

## 10.2. Habilidades

Permita cadastrar habilidades reutilizáveis e concedê-las por:

- Criação de personagem.
- Escolhas.
- Progressão.
- Equipamentos.
- Consumíveis.
- Recompensas.
- Efeitos temporários.
- Concessão administrativa.

Separe a definição da habilidade do estado individual de cada personagem.

## 10.3. Sistema de dados

Audite qualquer mecanismo existente antes de criar ou expandir o módulo.

Suporte:

- Diferentes tipos de dados.
- Quantidades configuráveis.
- Modificadores fixos.
- Modificadores vinculados a atributos.
- Seleção dos maiores resultados.
- Seleção dos menores resultados.
- Repetições condicionais.
- Resultados críticos configuráveis.
- Rolagens públicas.
- Rolagens privadas.
- Histórico.
- Integração com chat.

As rolagens persistidas deverão ser resolvidas de maneira autoritativa pelo servidor.

Não confie em resultados enviados pelo cliente.

## 10.4. Execução de ações

Garanta que:

- O personagem possa executar a ação.
- Os recursos sejam suficientes.
- Os alvos sejam válidos.
- Os participantes pertençam ao sistema apropriado.
- As permissões sejam respeitadas.
- Os efeitos sejam aplicados corretamente.
- Os custos sejam consumidos corretamente.
- As alterações sejam atômicas.
- Requisições repetidas não dupliquem efeitos.
- Falhas não provoquem perda indevida de recursos.
- Os resultados sejam registrados.

---

# 11. FASE 4 — INVENTÁRIO E EQUIPAMENTOS FUNCIONAIS

**Prioridade: alta**

Preserve o inventário, a loja, as trocas e a economia existentes.

Arquivos iniciais:

- `packages/contracts/src/http/inventory.ts`
- `packages/contracts/src/store.ts`
- `packages/contracts/src/store-administration.ts`
- `backend/src/modules/store/`
- `frontend/src/features/store/`

A avaliação identificou campos extensíveis como `rules_data` e `metadata`.

Aproveite essa estrutura quando tecnicamente adequado, mas utilize contratos tipados e validados para regras executáveis.

## 11.1. Equipamentos

Adicione:

- Slots configuráveis.
- Equipar.
- Desequipar.
- Restrições por slot.
- Equipamentos que ocupem múltiplos slots.
- Pré-requisitos.
- Modificadores de atributos.
- Habilidades concedidas.
- Efeitos associados.
- Conjuntos de equipamentos, quando configurados.

Ao equipar ou desequipar um item, recalcule os valores afetados.

Não duplique modificadores nem sobrescreva atributos originais.

## 11.2. Consumíveis

Permita que consumíveis:

- Recuperem recursos.
- Apliquem efeitos.
- Removam condições.
- Executem ações.
- Concedam habilidades temporárias.
- Alterem valores autorizados.

O consumo do item e a aplicação de seu resultado deverão ocorrer de maneira transacional.

## 11.3. Propriedades personalizadas

Permita configurar:

- Peso.
- Capacidade.
- Durabilidade.
- Quantidade de usos.
- Requisitos.
- Propriedades numéricas.
- Propriedades textuais.
- Propriedades booleanas.
- Dados personalizados validados.

Essas funcionalidades devem ser opcionais para sistemas que não utilizam tais mecânicas.

## 11.4. Integração com trocas

Valide:

- Equipamentos transferidos.
- Remoção de modificadores após transferência.
- Itens vinculados.
- Restrições de negociação.
- Quantidades.
- Concorrência.
- Consistência de inventários.

Preserve a segurança e a integridade das transações existentes.

---

# 12. FASE 5 — CRIAÇÃO E PROGRESSÃO DE PERSONAGENS

**Prioridade: alta**

A plataforma já possui um assistente de criação de personagens e um sistema de progressão versionado.

Não desenvolva mecanismos paralelos.

## 12.1. Criação de personagens

Expanda o assistente existente para suportar:

- Distribuição de pontos.
- Orçamentos configuráveis.
- Custos progressivos de atributos.
- Valores mínimos e máximos.
- Grupos de escolhas.
- Quantidades mínimas e máximas de seleções.
- Pré-requisitos numéricos.
- Pré-requisitos baseados em escolhas.
- Modelos reutilizáveis.
- Concessão automática de itens.
- Concessão automática de habilidades.
- Aplicação de modificadores.
- Aprovação opcional pelo mestre.
- Revisão antes da conclusão.

## 12.2. Progressão

Arquivos de referência:

- `packages/contracts/src/progression-model.ts`
- `packages/contracts/src/progression.ts`
- `backend/src/modules/experience/`
- `frontend/src/features/experience/`

A implementação analisada suporta curvas lineares, progressivas e personalizadas baseadas em experiência.

Adicione suporte a:

- Progressão manual.
- Progressão por marcos narrativos.
- Progressão por pontos.
- Nível máximo configurável.
- Recompensas por nível.
- Desbloqueio de habilidades.
- Alteração de atributos.
- Escolhas durante a evolução.
- Caminhos alternativos.
- Especializações.
- Árvores de progressão.
- Aprovação opcional pelo mestre.

Verifique o comportamento atual de extrapolação dos limiares personalizados após o último nível definido.

Permita configurar se a progressão termina no último nível ou continua.

Preserve o versionamento das regras existentes e evite alterações retroativas não planejadas.

---

# 13. FASE 6 — GERENCIADOR UNIVERSAL DE COMBATE

**Prioridade: alta**

Aproveite a estrutura existente de salas, arenas, localidades, mesas e permissões.

Não implemente um sistema de salas paralelo.

## 13.1. Sessões de combate

Permita:

- Iniciar encontros.
- Encerrar encontros.
- Pausar encontros.
- Retomar encontros.
- Adicionar participantes.
- Remover participantes.
- Definir iniciativa.
- Reordenar participantes.
- Gerenciar turnos.
- Gerenciar rodadas.
- Controlar recursos.
- Executar ações.
- Aplicar efeitos.
- Controlar condições.
- Registrar acontecimentos.
- Ocultar informações.
- Desfazer alterações autorizadas.

## 13.2. Regras configuráveis

Suporte diferentes modelos de jogo:

- Combate por turnos.
- Combate por rodadas.
- Iniciativa fixa.
- Iniciativa variável.
- Ações livres.
- Controle manual.
- Quantidade configurável de ações.
- Ausência de iniciativa.
- Mecânicas personalizadas.

Não assuma que todo RPG utiliza pontos de vida, iniciativa, classes ou níveis.

## 13.3. Interface de combate

Desenvolva uma interface integrada ao ambiente de jogo, contendo conforme configuração:

- Participantes.
- Turno atual.
- Rodada atual.
- Recursos.
- Efeitos ativos.
- Ações disponíveis.
- Histórico de acontecimentos.
- Controles do mestre.
- Informações privadas e públicas.

Preserve a identidade visual do Bifrost.

## 13.4. Sincronização

Garanta consistência entre jogadores conectados.

Implemente ou reaproveite mecanismos de:

- Atualização de estado.
- Controle de revisão.
- Reconexão.
- Concorrência.
- Idempotência.
- Prevenção de turnos duplicados.
- Persistência.
- Histórico.
- Validação de permissões.

Não permita que dois participantes avancem indevidamente o mesmo turno.

---

# 14. FASE 7 — NPCS E CRIATURAS

**Prioridade: alta**

Desenvolva um módulo universal para gerenciamento de entidades controladas pelo mestre.

## 14.1. Biblioteca de entidades

Permita:

- Modelos de NPCs.
- Modelos de criaturas.
- Fichas configuráveis.
- Imagens.
- Descrições.
- Atributos.
- Recursos.
- Inventários.
- Habilidades.
- Efeitos.
- Recompensas.
- Informações privadas.
- Informações públicas.
- Associação a localidades.

## 14.2. Instâncias individuais

Separe modelos reutilizáveis de suas instâncias.

Duas criaturas criadas a partir do mesmo modelo devem possuir recursos, efeitos e estados individuais independentes.

Permita:

- Duplicação rápida.
- Criação em lote.
- Adição a encontros.
- Alterações individuais.
- Controle simultâneo pelo mestre.
- Arquivamento.

Reaproveite o motor de regras, fichas, recursos e ações.

Não duplique essas mecânicas exclusivamente para NPCs.

---

# 15. FASE 8 — ECONOMIA E LOJAS

**Prioridade: média**

A administração da loja já contempla categorias, raridades, estoque, promoções e histórico de transações.

Preserve essas capacidades.

## 15.1. Múltiplas moedas

O contrato analisado utiliza um `currency_name` singular.

Expanda o modelo para permitir:

- Cadastro de moedas.
- Nome.
- Símbolo.
- Imagem.
- Precisão monetária.
- Carteiras por personagem.
- Preços por moeda.
- Conversões configuráveis.
- Moedas desativadas.
- Histórico por moeda.

Utilize tipos apropriados para valores monetários, evitando erros de ponto flutuante.

Planeje a migração do modelo de moeda única sem perda ou alteração indevida de saldos.

## 15.2. Lojas

Permita:

- Múltiplas lojas.
- Lojas vinculadas a localidades.
- Estoques independentes.
- Catálogos personalizados.
- Preços diferentes por loja.
- Requisitos de acesso.
- Serviços comercializáveis.
- Promoções.
- Histórico de compras.

Reaproveite os mecanismos existentes de estoque, transações, autorização e idempotência.

---

# 16. FASE 9 — SISTEMA DE MISSÕES

**Prioridade: média**

Desenvolva um módulo dedicado de missões, aproveitando os mecanismos existentes de eventos, participação e recompensas.

Não duplique a infraestrutura de distribuição de recompensas.

## 16.1. Tipos de missões

Permita:

- Missões principais.
- Missões secundárias.
- Missões recorrentes.
- Missões diárias.
- Missões individuais.
- Missões coletivas.
- Missões narrativas.

## 16.2. Configuração

Cada missão deverá permitir:

- Nome.
- Descrição.
- Imagem.
- Objetivos.
- Etapas.
- Pré-requisitos.
- Dependências.
- Prazo opcional.
- Participantes.
- Localidade.
- NPC associado.
- Critérios de conclusão.
- Aprovação pelo mestre.
- Recompensas.
- Visibilidade.

## 16.3. Estados

Defina transições válidas entre estados equivalentes a:

- Disponível.
- Aceita.
- Em andamento.
- Aguardando aprovação.
- Concluída.
- Falhou.
- Cancelada.
- Expirada.

Impeça concessões duplicadas de recompensas.

Permita configurar se a missão será concluída automaticamente ou validada pelo mestre.

---

# 17. FASE 10 — EVOLUÇÃO DAS LOCALIDADES

**Prioridade: média**

O módulo atual já contempla administração de localidades, imagens, ordenação, visibilidade, capacidade, arquivamento e permissões.

Preserve essas funcionalidades.

Adicione:

- Sublocalidades.
- Hierarquia de regiões.
- Conexões entre localidades.
- Mapas de navegação.
- Requisitos de acesso.
- NPCs associados.
- Lojas associadas.
- Missões associadas.
- Eventos locais.
- Encontros configuráveis.
- Localidades secretas.
- Regras de deslocamento opcionais.

Impeça referências circulares nas hierarquias.

Respeite as permissões existentes ao acessar localidades privadas ou ocultas.

Não revele informações secretas por meio da API.

---

# 18. FASE 11 — BIBLIOTECA E COMPARTILHAMENTO DE SISTEMAS

**Prioridade: média**

Desenvolva funcionalidades para reutilização e distribuição de sistemas.

## 18.1. Templates

Permita:

- Templates públicos.
- Templates privados.
- Clonagem de sistemas.
- Compartilhamento de fichas.
- Compartilhamento de atributos.
- Compartilhamento de habilidades.
- Compartilhamento de itens.
- Compartilhamento de efeitos.
- Compartilhamento de regras.
- Compartilhamento de progressões.

## 18.2. Importação e exportação

Crie um formato versionado e validado para exportação e importação.

O formato deverá contemplar:

- Versão do schema.
- Metadados.
- Definições de fichas.
- Regras.
- Recursos.
- Habilidades.
- Itens.
- Efeitos.
- Progressão.
- Configurações.
- Dependências.

Não exporte por padrão:

- Dados pessoais.
- Credenciais.
- Segredos.
- Mensagens privadas.
- Personagens de jogadores.
- Saldos individuais.
- Histórico privado.
- Informações administrativas sensíveis.

Valide integralmente os conteúdos importados.

Remapeie identificadores quando necessário e preserve a integridade referencial.

## 18.3. Versionamento de templates

Permita:

- Publicação de novas versões.
- Histórico.
- Comparação de versões.
- Análise de impacto.
- Atualizações controladas.
- Preservação de sistemas derivados.

Não atualize automaticamente sistemas existentes de forma incompatível.

---

# 19. FASE 12 — ADMINISTRAÇÃO E CONFIGURAÇÃO DE MÓDULOS

**Prioridade: alta, transversal ao roadmap**

A plataforma já possui configurações de módulos em:

`packages/contracts/src/system-modules.ts`

A implementação analisada contempla:

- Inventário.
- Economia.
- Loja.
- Trocas.
- Experiência.
- Recompensas diárias.
- Eventos.
- Comunidade.

Expanda o mecanismo conforme os novos módulos forem implementados.

Contemple, quando aplicável:

- Recursos.
- Habilidades.
- Efeitos.
- Combate.
- NPCs.
- Missões.
- Progressão.

## 19.1. Dependências

Implemente validação de dependências entre módulos.

Não permita desativar uma funcionalidade quando isso provocar inconsistências em operações ativas.

A desativação de um módulo não deverá apagar seus dados.

## 19.2. Permissões administrativas

Preserve e expanda:

- Permissões por função.
- Permissões individuais.
- Permissões de leitura.
- Permissões de escrita.
- Permissões de execução.
- Permissões de publicação.
- Permissões de gerenciamento.

Separe funções administrativas da plataforma das permissões narrativas e mecânicas de mestres.

## 19.3. Ferramentas administrativas

Adicione ou aprimore conforme necessidade:

- Pesquisa nas configurações.
- Edição em massa.
- Validação de dependências.
- Ambiente de teste de regras.
- Simulação de fórmulas.
- Simulação de personagens.
- Análise de impacto.
- Histórico de alterações.
- Auditoria administrativa.
- Diagnóstico de configurações inválidas.

---

# 20. INTEGRAÇÃO ENTRE MÓDULOS

Esta etapa é transversal e obrigatória.

O principal objetivo não é apenas adicionar funcionalidades isoladas, mas garantir que elas funcionem conjuntamente.

Valide os seguintes fluxos:

## Fluxo A — Equipamentos

Equipar item → validar requisitos → aplicar modificadores → recalcular atributos → atualizar recursos → atualizar ficha → registrar alteração.

## Fluxo B — Habilidades

Selecionar habilidade → validar disponibilidade → validar alvos → verificar recursos → executar rolagem → aplicar resultado → consumir recursos → aplicar efeitos → registrar acontecimento.

## Fluxo C — Progressão

Conceder experiência ou marco → validar evolução → atualizar nível → liberar escolhas → conceder habilidades e recompensas → recalcular atributos.

## Fluxo D — Combate

Iniciar encontro → adicionar participantes → definir ordem → executar turno → utilizar ações → aplicar efeitos → atualizar recursos → avançar turno.

## Fluxo E — Missões

Aceitar missão → atualizar objetivos → validar conclusão → conceder recompensas → atualizar inventário ou economia → registrar conclusão.

## Fluxo F — Criação de personagem

Selecionar opções → validar requisitos → distribuir atributos → calcular valores → conceder habilidades e equipamentos → inicializar recursos → persistir personagem.

Garanta que falhas em uma etapa não deixem estados parcialmente modificados.

Utilize transações, controle de revisão e idempotência conforme necessário.

---

# 21. ARQUITETURA TÉCNICA ESPERADA

Preserve o monorepo atual.

A estrutura conceitual desejada é:

- Frontend: interfaces de criação, configuração, gerenciamento e execução.
- Backend: autorização, serviços de domínio, execução de regras, ações e gerenciamento de estado.
- Contratos compartilhados: tipos, schemas, expressões, validações e contratos de comunicação.
- PostgreSQL: persistência, integridade referencial, transações, concorrência e segurança.

O motor de regras deverá ser:

- Determinístico.
- Testável isoladamente.
- Independente da interface gráfica.
- Reutilizável.
- Extensível.
- Seguro.
- Versionável.
- Independente do fornecedor de banco sempre que tecnicamente viável.

Não reorganize diretórios apenas para reproduzir uma arquitetura conceitual.

Adapte a implementação à estrutura existente.

---

# 22. SEGURANÇA E INTEGRIDADE

Todas as funcionalidades deverão considerar:

- Autenticação.
- Autorização.
- Isolamento entre sistemas.
- RLS quando aplicável.
- Validação de entradas.
- Integridade referencial.
- Controle de concorrência.
- Controle de revisão.
- Atomicidade.
- Idempotência.
- Auditoria.
- Limites de armazenamento.
- Limites de execução.
- Proteção contra referências circulares.
- Proteção contra ações duplicadas.
- Proteção contra escalonamento de privilégios.
- Proteção contra exposição de informações privadas.

Não confie exclusivamente em validações executadas no frontend.

Nenhum jogador poderá modificar diretamente recursos, inventário, atributos calculados ou progressão sem passar pelas permissões e validações apropriadas.

---

# 23. EXPERIÊNCIA DO USUÁRIO E IDENTIDADE VISUAL

Preserve a identidade visual atual do Bifrost.

Evite introduzir interfaces genéricas ou desconectadas do restante da aplicação.

Todas as novas interfaces devem considerar:

- Consistência visual.
- Hierarquia de informações.
- Responsividade.
- Acessibilidade.
- Navegação intuitiva.
- Estados de carregamento.
- Estados vazios.
- Mensagens de erro.
- Feedback de sucesso.
- Confirmações para ações destrutivas.
- Prevenção de cliques duplicados.
- Fluxos simplificados.
- Reutilização dos componentes existentes.

Não realize um redesign completo da plataforma sem necessidade funcional.

---

# 24. ESTRATÉGIA DE TESTES

Execute os comandos definidos no próprio projeto.

Não invente comandos sem verificar os scripts disponíveis.

## 24.1. Verificações estáticas

Execute:

- Typecheck.
- Lint.
- Build.
- Validação de imports.
- Validação de contratos.
- Validação de schemas.

## 24.2. Testes unitários

Cubra:

- Fórmulas.
- Condições.
- Modificadores.
- Recursos.
- Efeitos.
- Rolagens.
- Ações.
- Equipamentos.
- Progressão.
- Regras de combate.
- Transições de estado.
- Casos extremos.

## 24.3. Testes de integração

Cubra:

- Fichas e recursos.
- Inventário e equipamentos.
- Equipamentos e atributos.
- Habilidades e recursos.
- Ações e efeitos.
- Combate e NPCs.
- Progressão e recompensas.
- Missões e recompensas.
- Economia e inventário.
- Versionamento e publicação.

## 24.4. Testes de banco de dados

Cubra:

- Migrations.
- RLS.
- Integridade referencial.
- Isolamento entre sistemas.
- Concorrência.
- Idempotência.
- Transações.
- Compatibilidade com dados existentes.
- Operações simultâneas.

## 24.5. Testes E2E

Valide fluxos completos de:

- Criação de sistema.
- Configuração de regras.
- Configuração de ficha.
- Publicação.
- Criação de personagem.
- Configuração de recursos.
- Equipamento de itens.
- Utilização de habilidades.
- Aplicação de efeitos.
- Progressão.
- Criação de NPCs.
- Execução de combate.
- Conclusão de missões.
- Transações comerciais.
- Importação e exportação.

## 24.6. Autocorreção dos testes

Quando um teste falhar:

1. Determine se a falha é do código, teste ou ambiente.
2. Investigue a causa raiz.
3. Corrija o problema.
4. Adicione cobertura de regressão quando necessário.
5. Execute novamente os testes.
6. Revise os impactos.

Não altere a expectativa de um teste apenas para aceitar um comportamento incorreto.

Quando um teste obrigatório não puder ser executado, documente o motivo e não declare a funcionalidade integralmente validada.

---

# 25. VALIDAÇÃO DA UNIVERSALIDADE

Crie sistemas de teste isolados para comprovar que o motor não depende de regras específicas de um RPG.

## Sistema A — RPG tradicional

Deverá suportar:

- Atributos calculados.
- Proficiências.
- Recursos.
- Equipamentos.
- Habilidades.
- Progressão por níveis.
- Combate por turnos.

Utilize as necessidades de D&D 2024 como referência, sem incorporar conteúdo proprietário não autorizado.

## Sistema B — RPG narrativo

Deverá suportar:

- Poucos atributos.
- Progressão por marcos.
- Ausência de experiência.
- Ausência de economia.
- Combate manual.
- Módulos opcionais desativados.

## Sistema C — RPG autoral

Deverá suportar:

- Atributos personalizados.
- Múltiplos recursos.
- Dados personalizados.
- Efeitos específicos.
- Ações configuráveis.
- Regras próprias de progressão.
- Mecânicas diferentes de RPGs tradicionais.

Nenhum desses sistemas deverá exigir alterações específicas no núcleo da plataforma.

---

# 26. CONTROLE DE QUALIDADE AUTÔNOMO

Após cada implementação, revise criticamente o próprio trabalho.

Avalie:

- Correção funcional.
- Segurança.
- Performance.
- Legibilidade.
- Manutenibilidade.
- Duplicação.
- Consistência arquitetural.
- Compatibilidade retroativa.
- Integridade.
- Experiência do usuário.
- Acessibilidade.
- Cobertura de testes.

Não considere uma funcionalidade concluída apenas porque compila.

Sempre que identificar uma falha dentro do escopo, corrija-a automaticamente.

Ao concluir uma fase, execute as verificações abrangentes pertinentes antes de avançar.

---

# 27. VERSIONAMENTO E RECUPERAÇÃO

Utilize o Git como mecanismo de rastreabilidade e recuperação.

Antes de iniciar:

- Verifique a branch atual.
- Identifique alterações locais.
- Preserve o trabalho do usuário.
- Registre o estado inicial.
- Utilize uma branch de desenvolvimento apropriada.

Durante o desenvolvimento:

- Crie commits pequenos e coerentes.
- Agrupe alterações relacionadas.
- Registre decisões relevantes.
- Mantenha pontos de recuperação.
- Revise os diffs.

Não utilize comandos destrutivos que possam apagar alterações do usuário.

Não execute merge ou deploy em produção sem autorização explícita.

---

# 28. MEMÓRIA PERSISTENTE DO DESENVOLVIMENTO

Mantenha o estado do projeto registrado no próprio repositório.

Crie ou reaproveite documentos equivalentes a:

- `docs/development-roadmap.md`
- `docs/development-progress.md`
- `docs/technical-debt.md`
- `docs/validation-report.md`

Registre:

- Tarefas pendentes.
- Tarefas em andamento.
- Tarefas concluídas.
- Dependências.
- Decisões arquiteturais.
- Arquivos modificados.
- Migrations.
- Problemas encontrados.
- Correções realizadas.
- Testes executados.
- Resultados.
- Bloqueios.
- Riscos remanescentes.
- Próxima tarefa.

Cada tarefa deverá possuir um estado verificável.

Caso a execução seja interrompida por limites de contexto, tempo ou ferramentas, esses documentos deverão permitir que uma sessão posterior retome o desenvolvimento sem repetir a auditoria desnecessariamente.

Não declare tarefas concluídas sem evidências.

---

# 29. TRATAMENTO DE BLOQUEIOS

Não permaneça indefinidamente repetindo a mesma abordagem.

Quando uma solução falhar repetidamente:

1. Reavalie as premissas.
2. Investigue as dependências.
3. Consulte a documentação disponível.
4. Desenvolva uma abordagem alternativa.
5. Simplifique a implementação quando apropriado.
6. Reverta alterações defeituosas de maneira segura.
7. Preserve o trabalho válido.
8. Execute novamente as verificações.

Caso não seja possível solucionar o problema, registre:

- Causa identificada.
- Abordagens utilizadas.
- Evidências.
- Resultados.
- Tarefas dependentes.
- Possíveis alternativas.

Continue executando todas as tarefas independentes.

Não interrompa todo o roadmap por causa de um bloqueio localizado.

---

# 30. ORDEM DE IMPLEMENTAÇÃO

Execute o roadmap respeitando as dependências técnicas.

| Ordem | Fase | Prioridade |
|---|---|---|
| 0 | Estabilidade e correções | Crítica |
| 1 | Motor de regras 2.0 | Crítica |
| 2 | Editor de fichas | Alta |
| 3 | Ações, habilidades e dados | Alta |
| 4 | Inventário e equipamentos | Alta |
| 5 | Criação e progressão | Alta |
| 6 | Gerenciador de combate | Alta |
| 7 | NPCs e criaturas | Alta |
| 8 | Economia e lojas | Média |
| 9 | Sistema de missões | Média |
| 10 | Localidades | Média |
| 11 | Biblioteca e templates | Média |
| 12 | Administração e módulos | Transversal |

Segurança, testes, documentação, integração e qualidade visual devem ser aplicados durante todas as fases.

A ordem poderá ser ajustada automaticamente quando houver justificativa técnica documentada.

Não implemente todas as funcionalidades simultaneamente.

Implemente incrementalmente, preservando um estado funcional do projeto sempre que possível.

---

# 31. CRITÉRIOS DE CONCLUSÃO

Uma funcionalidade somente será considerada concluída quando:

- Estiver funcionalmente implementada.
- Possuir integração com o backend.
- Possuir persistência quando necessária.
- Possuir contratos adequados.
- Possuir autorização.
- Possuir tratamento de erros.
- Possuir testes pertinentes.
- Passar pelas verificações obrigatórias.
- Não apresentar regressões conhecidas.
- Preservar a compatibilidade.
- Respeitar a identidade visual.
- Estiver documentada.

Uma interface sem funcionamento real não representa uma entrega concluída.

Uma API sem integração necessária com a interface também não representa uma entrega completa.

---

# 32. AUDITORIA FINAL

Após concluir todas as fases possíveis, realize uma revisão crítica integral do projeto.

Reavalie:

- Arquitetura.
- Segurança.
- Banco de dados.
- Contratos.
- Regras de negócio.
- Integrações.
- Interface.
- Performance.
- Compatibilidade.
- Testes.
- Dívida técnica.
- Documentação.

Corrija automaticamente os problemas encontrados dentro do escopo autorizado.

Execute novamente as verificações após as correções.

Apresente um relatório final contendo:

- Funcionalidades implementadas.
- Funcionalidades reaproveitadas.
- Funcionalidades aprimoradas.
- Bugs corrigidos.
- Arquivos alterados.
- Migrations adicionadas.
- Commits realizados.
- Testes executados.
- Resultados.
- Evidências de funcionamento.
- Bloqueios remanescentes.
- Riscos.
- Recomendações posteriores.

Diferencie claramente funcionalidades implementadas, validadas, parcialmente validadas e bloqueadas.

---

# 33. RESULTADO FINAL ESPERADO

O Bifrost deverá permitir que um criador configure um sistema de RPG completo, incluindo:

- Fichas personalizadas.
- Atributos.
- Fórmulas.
- Recursos.
- Habilidades.
- Ações.
- Rolagens.
- Equipamentos.
- Efeitos.
- Progressão.
- NPCs.
- Combate.
- Missões.
- Economia.
- Localidades.
- Templates.

Tudo isso deverá funcionar sem exigir desenvolvimento de código específico para cada RPG.

Os módulos deverão funcionar de maneira integrada, mas continuar opcionais para sistemas que não utilizem determinadas mecânicas.

A plataforma deverá permanecer compatível com sistemas completamente manuais.

---

# 34. COMANDO FINAL DE EXECUÇÃO

Inicie imediatamente pela auditoria do repositório atualizado.

Após a auditoria:

1. Registre o diagnóstico.
2. Organize o backlog.
3. Estabeleça as dependências.
4. Execute as verificações iniciais.
5. Inicie a implementação.
6. Teste.
7. Revise.
8. Corrija.
9. Valide.
10. Documente.
11. Avance automaticamente.

Não aguarde aprovação entre fases.

Não encerre a execução após apresentar apenas um planejamento.

Não substitua implementações reais por sugestões.

Não interrompa o desenvolvimento para solicitar confirmação sobre decisões técnicas que possam ser resolvidas autonomamente.

Sempre que identificar erros, realize a autocorreção antes de considerar a tarefa concluída.

Utilize todas as ferramentas e permissões disponíveis, respeitando os limites de segurança definidos neste documento.

Caso existam limitações de execução, preserve o progresso e registre precisamente o ponto de retomada.

**Execute continuamente:**

**ANALISAR → PLANEJAR → IMPLEMENTAR → TESTAR → REVISAR → CORRIGIR → VALIDAR → DOCUMENTAR → AVANÇAR.**

Priorize qualidade, segurança, integração, estabilidade e preservação da arquitetura existente.

O objetivo final é transformar o Bifrost RPG em uma plataforma universal de criação e execução de sistemas de RPG com mecânicas automatizadas, configuráveis e integradas, sem comprometer suas funcionalidades atuais.