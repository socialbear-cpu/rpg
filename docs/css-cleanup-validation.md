# CSS prioritário — validação da limpeza pontual

Data: 2026-12-04. Recorte explicitamente aprovado em [css-priority-assessment.md](css-priority-assessment.md).

## Resultado

Removidas **23 declarações anteriores redundantes**: 18 em `frontend/src/features/characters/characters.css` e cinco em `frontend/src/features/system-creation/system-creation.css`. Duas regras de personagens ficaram vazias e foram removidas: as ocorrências anteriores de `.lobby-main` e `.character-home-page .store-card-balance strong`.

Todas as cópias posteriores permanecem na posição original. Nenhum seletor foi renomeado ou agrupado, e nenhuma regra posterior foi movida. As declarações restantes dos blocos anteriores, media queries, keyframes, valores, prioridades e custom properties foram preservados.

A edição não removeu estilos presumidamente sem uso nem tentou eliminar todos os seletores repetidos. As quatro outras folhas prioritárias — workspace, dashboard, overlays e voz — ficaram intactas neste recorte.

## Evidências de preservação

- `.sheet-builder` mantém a regra intermediária com gap de 20 px e a regra final com gap de 16 px; somente a primeira cópia de 16 px foi retirada.
- O cursor de `.lobby-search-button:disabled` continua definido posteriormente; opacidades e demais propriedades desses blocos não foram alteradas.
- Pares de valores constantes e `color-mix(...)`, temas do sistema, regras complementares de canvas/grid e overrides do shell foram preservados.
- Não houve alteração de imports CSS, componentes, classes de markup, handlers ou lógica de negócio.

## Verificação

| Verificação | Resultado |
| --- | --- |
| Gate antes da edição | Asserção falhou como esperado: CSS ainda não correspondia às remoções propostas |
| Comparador AST | **23 declarações e duas regras removidas em duas folhas; todos os demais nós preservados** |
| Testes focados | **5 arquivos, 47 testes aprovados**, saída 0 |
| `npm run build --workspace @rpg/frontend` | Aprovado, incluindo CSS, TypeScript e geração de páginas |
| Fixture local no navegador | **1.248 comparações de elementos, zero diferenças** de estilos computados ou geometria |
| Revisão independente | Aprovada, sem problemas acionáveis |
| `git diff --check` e `git diff --cached --check` | Aprovados |
| Índice anterior | Mesmos 111 caminhos staged da seção 3.5; nenhuma inclusão deste recorte |

Comando dos testes:

```text
npm test --workspace @rpg/frontend -- test/character-home-layout.test.ts test/character-entry-render.test.ts test/system-creation-render.test.ts test/sheet-layout-regression.test.ts test/store-render.test.ts
```

O comparador estrutural parte do baseline, confere cada declaração anterior e sua cópia posterior, aplica apenas as remoções previstas e compara a árvore completa com o CSS entregue. Verifica também a remoção somente das duas regras vazias esperadas.

A revisão independente executou o verificador e conferiu hashes, pares redundantes, shorthands, gap final do builder, estado desabilitado e preservação das quatro outras folhas. A revisão foi estática; não repetiu testes, build ou navegador.

### Fixture e limites

Foram comparados 39 elementos, em 320, 520, 521, 620, 621, 760, 761 e 1440 px, com dois alvos de foco e dois ramos CSS de movimento. O conteúdo cobre lobby com e sem classe de workspace, matchmaking, botão habilitado/desabilitado, texto auxiliar, saldo da loja, apresentação do sistema, builder, cabeçalho de etapa, abas, labels de transformação, grid e opção pequena do canvas.

As transições foram concluídas e animações pausadas para comparar estados estáveis. A transformação das condições CSS exercitou movimento reduzido sem mudar a preferência do sistema operacional. As fontes externas foram removidas dos dois lados da fixture. Não houve fluxo autenticado, dados reais ou ensaio de todas as telas e estados de hover; a árvore CSS dos seletores de interação permaneceu preservada pelo comparador.

Os documentos de comparação carregam os mesmos arquivos na mesma ordem entre antes/depois, com fragmentos representativos. Isso complementa a prova estrutural, sem afirmar cobertura de toda combinação de CSS entregue por rota, navegador ou leitor de tela.

Servidor somente em `127.0.0.1` e aba de comparação encerrados após a coleta. Baseline, candidatos, plano, ledger, verificador e resultado ficam em `docs/superpowers/css-cleanup-pilot-2026-12-04/` e no plano local correspondente, áreas ignoradas.

Sem nova dependência, framework, Tailwind, banco, Auth, API ou infraestrutura. Sem Docker, deploy, commit ou push. Os demais trabalhos anteriores foram preservados; o inventário privado não foi lido.

## Reversão e status da seção 4.3

Para reverter este recorte, restaurar somente as duas folhas ao baseline imediatamente anterior desta limpeza. Ele inclui a fundação e todos os trabalhos anteriores que precisam permanecer. Conferir alterações posteriores antes de restaurar; não usar reset geral nem substituir os arquivos a partir de HEAD indiscriminadamente.

A revisão inicial da seção 4.3 entrega o diagnóstico das seis folhas e a limpeza das redundâncias comprovadas. Não foi reproduzido outro defeito de especificidade, nem comprovada obsolescência que autorize exclusões adicionais. Regras e diferenças intencionais permanecem documentadas; não há migração generalizada de CSS.

## Próxima proposta — avaliação dos layouts, seção 4.4

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Avaliar a separação dos contextos plataforma, universo RPG e central do mestre |
| Evidência inicial | Layout raiz, shell e páginas de domínio já compartilham infraestrutura; necessidade de novos layouts/grupos ainda precisa ser demonstrada |
| Arquivos | Árvore de rotas `frontend/app/`, layout raiz, header/footer, navegação contextual e páginas de entrada de cada contexto |
| Causa | Não presumida; diferenças de experiência não exigem automaticamente reorganizar toda a árvore |
| Entrega | Mapa de URLs, responsabilidades de layouts, presença de elementos globais e menor proposta justificável |
| Alternativas | Manter composição atual; ajustar presença de elemento por contexto; usar route groups/layouts quando houver benefício concreto |
| Riscos | Alterar URLs, remounts, providers, restauração de sessão, foco ou navegação; ocultar ferramenta necessária em contexto imersivo |
| Dependências | Next e código existentes, sem nova infraestrutura ou stack |
| Verificação | Leitura de rotas, providers, entradas e testes; preservar URLs; não mover páginas ou ocultar elementos nesta avaliação |
| Aceite | Três contextos explicados e diferenças documentadas; proposta com riscos, testes e rollback antes de implementar |

O plano mestre exige aprovação antes de avançar. Esta proposta é somente de diagnóstico e não autoriza reestruturação de rotas ou mudanças de interface.
