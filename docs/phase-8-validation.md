# Fase 8 — páginas institucionais

05/12/2026. Sumário com sete destinos em cada documento, incluindo contato; navegação entre privacidade e condições de uso; seções focáveis por âncora; versão editorial 1.1 e data explícita da atualização da apresentação. Largura máxima de leitura de 800px preservada. Aviso de revisão jurídica e contato existente mantidos.

Dois testes SSR passaram após reproduzir a falta do sumário. Verificam todos os destinos, navegação entre documentos, contato, versão, data e aviso de revisão. Parágrafos e itens das duas páginas foram comparados com o baseline e permanecem idênticos. Revisão independente não encontrou achados acionáveis. `git diff --check` passou.

`npm run typecheck --workspace @rpg/frontend` passou após todas as alterações, exit 0.

## Validação final retomada

A indisponibilidade anterior da revisão automática foi superada na retomada autorizada. O servidor local iniciou normalmente. Os oito cenários da fixture passaram: privacidade e termos em 320, 390, 760 e 1440 px, com sumário resolvível, contato acessível, navegação entre documentos, versão/data, largura de leitura de até 800px e ausência de overflow. A ativação do link de contato por Enter também transferiu o foco para a seção correta. Componentes e CSS reais, com Next Link simulado na fixture; fontes externas não foram carregadas nessa inspeção.

`npm run build --workspace @rpg/frontend` passou com TypeScript e geração de páginas, exit 0, incluindo o último CSS da Fase7 e todas as alterações da Fase8. Os dois testes de navegação foram repetidos e passaram, exit 0. Sem alteração adicional de produto nesta retomada. O servidor da fixture foi encerrado após a inspeção.

Não houve aprovação ou alteração de políticas jurídicas. A data se refere à apresentação editorial, sem declarar validação jurídica do conteúdo. Sem deploy.

Baseline das quatro fontes e fixture: `docs/superpowers/phase-8-2026-12-05/` (local, ignorado). Para rollback, restaurar somente essas quatro fontes por comparação com `before/` e remover `frontend/test/legal-navigation.test.ts`; preservar alterações de fases anteriores.
