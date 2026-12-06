# Fase 2.2 — renderização das fichas personalizadas

Data: 04/12/2026. Alterações locais, sem publicação ou migrações.

## Diagnóstico e correções

1. A criação derivava as composições legadas apenas dos elementos decorativos. Escolhas com composição própria e sem elementos não apareciam. O agrupamento agora considera também as escolhas, mantém cada composição separada e oferece ampliação individual.
2. A ficha final não aplicava a condição de visibilidade das composições e de suas escolhas. Agora utiliza o mesmo helper da criação, com os atributos salvos do personagem.
3. A distribuição automática não descontava os espaços entre opções. A partir de quatro colunas, opções podiam ultrapassar a borda. O cálculo reserva os espaços dentro da área disponível e usa células consistentes. Coordenadas e dimensões explícitas permanecem intactas, inclusive sobreposições intencionais e rotação. Somente os valores ausentes recebem o novo padrão.
4. Alturas mínimas de 160/200/220px distorciam a proporção 16:9 em áreas estreitas ou forçavam largura além do contêiner. Foram removidas. O renderer importa diretamente as regras compartilhadas de geometria, sem depender do carregamento do CSS do editor.

Não houve mudança no formato persistido, nas regras SQL, na ordem das camadas ou nos contratos da API. A ficha final mantém o resumo existente das escolhas selecionadas; não foi substituída por um editor ou uma ficha fixa.

## Testes de regressão

`npm test --workspace @rpg/frontend -- test/sheet-layout-regression.test.ts test/character-entry-render.test.ts src/features/system-creation/sheet-model.test.ts`

Resultado: **36 testes em 3 arquivos passaram**. Os novos casos reproduziram quatro falhas antes das correções e uma falha adicional no controle de ampliação compartilhado. Cobrem composições legadas sem elementos, isolamento entre grupos, condições na ficha final, opções padrão de 1 a 50 e preservação de sobreposições explícitas. A suíte existente cobre opções condicionais, coordenadas, nomes das composições e o modelo do editor.

`npm run typecheck --workspace @rpg/frontend`: passou.

`npm run build`: passou, incluindo compilação, tipos e geração das páginas.

`git diff --check`: passou.

## Regressão visual no navegador

Fixture sintética com os componentes reais e servidor restrito ao loopback:

```powershell
node frontend/test/serve-sheet-layout.mjs
# Abra http://127.0.0.1:3102 e clique em Verificar geometria.
# Encerre com Ctrl+C antes de executar a variante abaixo.
node frontend/test/serve-sheet-layout.mjs --without-editor-css
```

O script usa o esbuild já instalado pela ferramenta de desenvolvimento. Não acessa contas, banco ou serviços remotos; o hook de navegação importado pelo indicador de carregamento é substituído somente nesta fixture isolada.

- Matriz completa: 20 canvases verificados em larguras de contêiner de 280, 320, 600 e 960px, cobrindo editor, prévia, criação e ficha final. O editor inclui seu canvas e a prévia.
- Variante sem CSS do editor: 12 canvases verificados nas mesmas larguras, cobrindo prévia, criação e ficha final. Também verifica posicionamento absoluto relativo ao canvas.
- Ambas as matrizes passaram no viewport desktop e no viewport mobile de 375 × 812px; no mobile as larguras solicitadas são limitadas pelo espaço disponível.
- Seleção de uma opção, ampliação, proporção da composição ampliada e fechamento por Escape foram verificados. A seleção permaneceu ao abrir a ficha final.
- As sobreposições intencionais e a rotação configurada na fixture foram mantidas. A comparação é geométrica e funcional; não há comparação automática de pixels com imagens de referência.

O navegador reproduziu a proporção incorreta antes da correção: uma prévia estreita media aproximadamente 1,41 em vez de 1,78. Após a correção, as verificações exigem 16:9 com tolerância de 0,02.

## Revisão e limites

A revisão funcional independente não encontrou regressões bloqueantes nos arquivos desta etapa. A lacuna identificada — fixture carregando CSS do editor em todas as telas — foi coberta pela variante sem esse CSS.

A validação usa dados sintéticos e casos legados representativos. Não comprova todas as fichas existentes em produção nem substitui a revisão de uma ficha específica com erro. Não houve consulta ou alteração de dados reais, deploy, nova dependência ou uso de Docker. Os servidores temporários foram encerrados.

Para reverter, retirar apenas as alterações desta etapa nos componentes, estilos e testes. Não há transformação de dados a desfazer; preservar as alterações anteriores das Fases 1 e 2.1. O documento privado de destinos continua ignorado pelo Git.
