# Dívida técnica e limites de validação

Registro datado de diagnósticos. Consulte as [tarefas em aberto](MASTER_PLAN_STATUS.md#tarefas-em-aberto) para critérios de aceite, estado e dependências.

## 10/12/2026

- Compatibilidade: não há evidência atual desta rodada para Firefox/WebKit reais. Ausência da Navigation API pode ser simulada no Chromium, mas não equivale a certificar outros motores.
- Documentação: relatórios históricos de publicação contêm estados substituídos por entregas posteriores. Consultar a data e o escopo de cada relatório; esta execução não altera produção.
- Recuperação: cópia somente de esquema não prova restauração de registros, Auth ou objetos Storage reais. Não exportar esses dados nesta tarefa.

## 14/12/2026

- O interpretador de fichas ainda mantém implementações em TypeScript e PostgreSQL. Novos tipos de nós e operadores precisam de cobertura nos dois ambientes, além da verificação dos contratos HTTP gerados.
- O orçamento de JavaScript já falhava na revisão inicial sob as mesmas dependências. F00-08 acompanha a medição atual e a análise por rota e chunk. Os valores da rodada de 14/12 estão no [relatório de validação](validation-report.md#14122026--evolução-universal-do-bifrost).
- Cinco testes SQL reproduziram as mesmas falhas na revisão inicial e na entrega. As áreas são permissões da loja, transição de eventos, criação de mesas por moderadores e precedência de sanção na compra. Os diagnósticos estão no [relatório de validação](validation-report.md).
- A auditoria do editor, do interpretador e do banco identificou lacunas de integração nas fases do roadmap de evolução. O [roadmap](development-roadmap.md#evolução-universal-do-bifrost--14122026) registra a base existente e as dependências para cada entrega.
