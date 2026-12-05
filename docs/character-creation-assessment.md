# Criação de personagem — seção5.3

Data:2026-12-05. Execução autorizada pela aprovação geral em phase-5-execution-status.md; não aguardar nova aprovação.

Problemas confirmados: CharacterForm fixa layoutMode='single_page', ignorando definition.layout_mode, embora cliente/backend aceitem step_by_step. A validação retorna o primeiro erro no rodapé; renderer não recebe erros nem associa mensagem ao controle. O ramo de etapas hoje inalcançável monta perguntas isoladas, podendo separar escolhas canvas das composições configuradas.

Solução: respeitar modo explícito e manter single_page para definições sem modo, preservando o comportamento legado testado. Em step_by_step, nome→etapas configuradas completas→revisão; reutilizar CharacterSheetStepRenderer com o step inteiro para preservar composições/opções condicionais. Valores permanecem no estado do formulário ao voltar/avançar; não adicionar armazenamento persistente de ficha.

Validar nome e todos os campos visíveis relevantes à etapa/envio; apresentar erros adjacentes com aria-invalid/aria-describedby inclusive escolhas cards/canvas. Mensagens de servidor continuam gerais, sem atribuí-las a um campo por adivinhação. Revalidar no resumo e retornar à etapa inválida. Preservar pruneCharacterSheetValues, opções condicionais e transformação de números/seleções no payload. Impedir submissões enquanto saving.

Alternativas: alterar só layoutMode reativaria perguntas isoladas sem resolver composições/erros; reescrever renderizador ou introduzir biblioteca/rascunho remoto amplia escopo sem necessidade. Não mudar editor do mestre, contratos, backend, Auth ou dados.

Arquivos: character-form.tsx; prop opcional de erros e semântica no character-sheet-step-renderer.tsx; CSS de erro/progresso limitado à criação; testes/fixture/relatório. Riscos: erro interferir em preview/ficha, valores perdidos ao desmontar etapas, opções removidas sobreviverem no payload, etapas condicionais vazias, envio duplicado. Mitigar com testes montados, regressão do renderer, browser com campos/cards/canvas e dois modos.

Aceite: modo explícito respeitado; legado intacto; campos inválidos identificados junto ao controle; composições e condições preservadas; voltar/avançar não perde valores válidos; falha de servidor mantém preenchimento; payload validado; saving não duplica envio. Não prometer recuperação após recarregar/cancelar a página.

Complemento confirmado durante execução: SystemSheetEditor também forçava single_page ao salvar. A correção mínima passou a preservar o modo explícito, mantendo o fallback anterior para ausência de modo. Isso estende o recorte ao ponto de gravação para que a escolha do mestre não seja perdida, sem mudar campos ou normalização de composição. Teste montado reproduziu conversão indevida antes da correção e confirmou os dois modos e fallback depois dela. Implementação e limites em character-creation-validation.md.
