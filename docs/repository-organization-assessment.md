# Organização do repositório — avaliação da seção 3.5

Data: 2026-12-04. Escopo aprovado: inventário e proposta, sem excluir arquivos, alterar o índice Git ou editar o `.gitignore`.

## Resultado

Preservar os mockups, as referências visuais, a documentação e os resultados atuais da análise de arquitetura. Propor a exclusão do versionamento de 111 artefatos de trabalho, mantendo suas cópias locais: 106 arquivos de uma lixeira de análise, um resultado intermediário e quatro estados de sessões de prototipagem. Não há proposta de apagar arquivos físicos ou reescrever histórico.

## Inventário local

Contagens obtidas com `git ls-files` e enumeração de arquivos locais. Os tamanhos são a soma dos bytes dos arquivos, sem tamanho do histórico Git.

| Área | Arquivos locais | Versionados | Bytes locais | Decisão proposta |
| --- | ---: | ---: | ---: | --- |
| `.ua/` | 113 | 113 | 5.297.467 | Preservar seis arquivos atuais; retirar do versionamento a lixeira e o resultado intermediário |
| `.superpowers/` | 24 | 24 | 1.611.484 | Preservar vinte arquivos de conteúdo visual; retirar quatro estados de sessão do versionamento |
| `work/` | 30 | 30 | 1.490.817 | Preservar todos os mockups, CSS e script de preparação |
| `docs/superpowers/` | 39 | 0 | 1.186.681 | Preservar localmente; exclusão já existente no `.gitignore` |

Os seis arquivos atuais de `.ua/` a preservar são `.understandignore`, `code-lessons.json`, `config.json`, `fingerprints.json`, `knowledge-graph.json` e `meta.json`. Não foi avaliada a atualidade do grafo nem executada a ferramenta Understand Anything. O inventário não exige abrir o conteúdo dos grafos ou dos arquivos de estado.

### Artefatos candidatos a permanecer apenas locais

| Caminho | Versionados | Evidência e motivo |
| --- | ---: | --- |
| `.ua/.trash-1794965125/` | 106 | Área de descarte com batches, resultados intermediários e scripts de análise; não é a saída atual de `.ua/` |
| `.ua/intermediate/scan-result.json` | 1 | Resultado intermediário da varredura; preservar localmente para eventual uso da ferramenta |
| `.superpowers/brainstorm/*/state/` | 4 | Dois `server-info` e dois `server-stopped`; estado local de sessões, separado dos HTML/SVG/PNG de referência |

Os quatro estados pertencem às sessões `astra-review`, `character-sheet-visual`, `codex-cards-20261115` e `sheet-mockup`. Seu conteúdo não foi reproduzido no relatório.

### Materiais a preservar

- Os vinte arquivos visuais em `.superpowers/brainstorm/`, incluindo versões de cards, layouts de ficha, dashboards, comparação SVG e imagem de referência. Não foi demonstrado que versões anteriores sejam dispensáveis.
- Os trinta arquivos de `work/`, incluindo `mockups/` e `prepare-bifrost-mockup.cjs`. Esse script lê a aplicação e atualiza um mockup; é ferramenta de apoio, não script de build identificado. Não foi executado nesta avaliação.
- Documentação pública de arquitetura, validação, segurança e operação em `docs/`. Os relatórios recentes ainda não versionados devem ser revisados no fechamento dos respectivos recortes, sem `git add .` ou remoção por extensão.
- Os 39 arquivos locais em `docs/superpowers/`: relatórios anteriores apontam para planos, baselines e scripts de comparação nessa área. A exclusão já existente deve ser mantida.
- Assets de produto em `frontend/public/`, como imagens usadas pelo dashboard e lobby. Uma extensão de imagem não caracteriza artefato descartável.

## Referências e alcance da inspeção

Foram buscadas referências literais a `.ua/`, `.superpowers/` e `work/` no código, testes, banco, pacotes e manifestos de execução. Não foram encontrados consumidores nessas áreas de produto. Os workspaces apontam para backend, frontend e contratos; os includes TypeScript inspecionados estão dentro dos respectivos projetos. Essa busca não prova ausência de scripts externos ou dependência de ferramentas locais.

O documento `security-release-status.md` referencia historicamente um catálogo operacional em `.superpowers/sdd/`. Esse diretório não está presente nesta árvore. Recomenda-se uma regra preventiva específica para futuros artefatos dessa área, preservando a referência documental. Nenhum catálogo foi lido ou copiado.

Na busca por nomes de temporários fora das áreas de análise e dos diretórios gerados excluídos, não apareceram arquivos com extensões `.bak`, `.old`, `.tmp`, `.orig` ou `.rej`, nem diretórios denominados `tmp`, `temp`, `artifacts`, `screenshots` ou `prototypes`. Isso é um resultado por nomes, não uma classificação completa de todo o conteúdo do repositório.

## Alteração concreta proposta, ainda não aplicada

Acrescentar apenas estas regras ao `.gitignore`:

```gitignore
# Local analysis intermediates and discarded runs
/.ua/.trash-*/
/.ua/intermediate/

# Local brainstorming session state and operational investigation artifacts
/.superpowers/brainstorm/**/state/
/.superpowers/sdd/
```

O `.gitignore` não retira arquivos já versionados. Portanto, o mesmo recorte deve retirar **somente os 111 caminhos enumerados acima do índice Git**, mantendo cada arquivo no disco. As entradas de remoção aparecerão no diff até um eventual commit; nenhum commit está incluído na proposta. Não aplicar `git rm` sem preservação das cópias locais, nem limpeza recursiva.

As regras existentes para `/docs/destinos-fase1.md`, `/docs/superpowers/` e `/work/sites/saguao-voz/` devem permanecer. Não adicionar exclusão ampla de `work/`, `.superpowers/`, `.ua/`, documentos ou imagens.

| Item do processo | Proposta para implementação posterior |
| --- | --- |
| Problema | Estados locais e resíduos de análise estão versionados junto ao produto |
| Evidência | 106 arquivos de lixeira, um intermediário e quatro estados confirmados no índice |
| Arquivos | `.gitignore` e os 111 caminhos delimitados; cópias locais preservadas |
| Causa | As exclusões atuais não abrangem essas áreas de trabalho |
| Solução | Quatro regras específicas e retirada dos 111 caminhos do índice, sem apagar arquivos |
| Alternativas | Apenas ignorar novos arquivos, mantendo os atuais versionados; manter todo o material como hoje |
| Riscos | Perda de rastreamento compartilhado de estados antigos; o histórico existente e as cópias locais permanecem. Não há garantia de saneamento retroativo de informações |
| Dependências | Git local e permissão de alteração do índice deste worktree; sem Docker ou infraestrutura |
| Testes | Confirmar seleção exata, hashes e presença local antes/depois; preservar conteúdo visual e exclusões privadas; revisar diff de `.gitignore` e índice |
| Aceite | Exatamente 111 arquivos deixam de ser rastreados, nenhum arquivo físico é removido, os demais 56 arquivos dessas três áreas continuam rastreados |

## Verificação desta avaliação

- Simulação com arquivo temporário externo de exclusões e `git check-ignore --no-index -z --stdin`: **167 caminhos versionados avaliados, 111 selecionados e 56 preservados**. Asserções confirmaram a distribuição 106/1/4; arquivo temporário removido após a simulação.
- Controles da simulação: futuro catálogo em `.superpowers/sdd/` selecionado; grafo atual, mockup de mensagens e layout visual de ficha preservados.
- `git check-ignore -v` confirmou as três exclusões locais existentes citadas acima. `git ls-files --error-unmatch` confirmou que o inventário privado não está no índice, retornando o erro esperado de caminho não versionado; seu conteúdo não foi lido.
- `git diff --check` aprovado. Sem testes de aplicação: a entrega altera apenas este relatório.

Nenhum arquivo foi excluído ou retirado do índice, e o `.gitignore` existente não foi alterado nesta avaliação. Não houve execução de protótipos, acesso remoto, banco, deploy, commit ou push. A proposta não implica autorização de release nem encerramento dos gates de fases anteriores.

Reversão desta entrega: remover apenas este relatório. Para uma implementação futura, registrar antes o estado do índice e os hashes locais, e permitir restaurar somente os caminhos do recorte sem interferir no trabalho anterior.

O plano mestre exige aprovação antes de modificar código e antes de avançar. A implementação acima depende dessa aprovação; a avaliação concluída não autoriza exclusão física ou reescrita de histórico.

## Implementação aprovada e executada

Após a aprovação explícita do recorte, em 2026-12-04, foram acrescentadas as quatro regras propostas ao `.gitignore`. Os 111 caminhos foram retirados do índice com `git rm --cached`, usando uma lista delimitada por NUL, sem apagar arquivos locais. A parte de avaliação acima descreve o estado anterior e a proposta que recebeu aprovação.

Verificação após a execução:

- SHA-256 dos **167 arquivos locais** idêntico ao baseline anterior à alteração; presença de todos confirmada pela leitura usada no cálculo.
- **111 remoções no índice**, com igualdade exata entre os caminhos aprovados e o diff staged; nenhuma outra alteração staged.
- **56 arquivos continuam versionados** nas três áreas, com igualdade exata em relação ao conjunto preservado.
- Os 111 caminhos retirados agora são ignorados; regras anteriores preservadas, incluindo o inventário operacional privado, que continua fora do índice e não foi lido.
- `git diff --check` e `git diff --cached --check` aprovados.

Uma revisão independente somente leitura confirmou o recorte sem problemas acionáveis: seleção 106/1/4, hashes locais dos 167 arquivos, preservação integral das entradas do índice dos outros 56 e adição apenas das regras/comentários previstos ao baseline do `.gitignore`. A revisão não abrangeu diffs anteriores ou conteúdo operacional privado.

O baseline de hashes, as entradas anteriores do índice, a lista de caminhos e a cópia anterior do `.gitignore` ficam em `docs/superpowers/repository-organization-2026-12-04/`, já ignorado. Não houve testes de aplicação, pois nenhuma regra de produto foi modificada.

As 111 remoções estão staged; `.gitignore` e este relatório não foram adicionados ao índice por esta execução. Não houve commit, push, limpeza física ou reescrita de histórico. A exclusão atual não remove conteúdo de commits antigos.

Para reverter apenas este recorte antes de um commit: restaurar ao índice somente os 111 caminhos registrados no baseline e retirar somente as quatro novas regras do `.gitignore`, preservando a regra privada e todos os demais trabalhos anteriores. Conferir os hashes e o diff antes de qualquer restauração; não usar reset geral da árvore de trabalho.
