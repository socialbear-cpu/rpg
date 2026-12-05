# Dashboard — validação dos papéis confirmados

Data: 2026-12-04. Recorte aprovado em [dashboard-roles-assessment.md](dashboard-roles-assessment.md).

## Resultado

Os cards mostram **Seu papel: Mestre**, **Seu papel: Moderador** ou **Seu papel: Jogador** somente quando há membership confirmada para o sistema. Admin global sem vínculo, ausência de participação, acesso pendente e falha ficam sem rótulo.

O dashboard mantém a resposta de acesso em um único estado e deriva owners, flag de admin e mapa de papéis. A projeção anterior é limpa ao iniciar outra carga; sucesso e rejeição de uma geração encerrada são ignorados. Isso se limita à carga de memberships: a requisição de sistemas não foi refatorada.

`SystemsSection` recebe um mapa opcional/read-only. A expressão de gestão continua `ownerSystemIds.has(system.id) || isPlatformAdmin`; o mapa de apresentação não concede permissões. Sistemas em pausa mantêm o estado e a ausência de Jogar.

Uma linha textual com mínimo de 18 px é reservada após o nome, inclusive sem texto enquanto o papel não é conhecido. Não há placeholder, badge vazio visível, ícone novo ou anúncio live. Os termos técnicos em outras telas não foram renomeados.

## Arquivos e verificação

| Arquivo | Alteração |
| --- | --- |
| `dashboard/dashboard.tsx` | Estado único de acesso, projeções e proteção do ciclo de memberships |
| `dashboard/systems-section.tsx` | Prop de papéis e linha de participação |
| `dashboard/worlds-dashboard.css` | Uma regra local da linha reservada |
| `frontend/test/dashboard-roles.test.ts` | 14 cenários montados |

| Verificação | Resultado |
| --- | --- |
| Testes antes da implementação | Nove falhas esperadas de apresentação/carga; quatro casos preservados passaram |
| Matriz e regressão final | **5 arquivos, 45 testes aprovados**, saída 0 |
| `npm run build --workspace @rpg/frontend` | Aprovado, incluindo CSS, TypeScript e geração de páginas |
| CSS | Somente uma regra adicionada; todos os demais nós preservados |
| Contratos/backend | Três arquivos inventariados mantiveram hashes; nenhuma mudança de contrato |
| Browser | **40 cenários aprovados**, sem overflow, com ações preservadas e altura estável na chegada da participação |
| Revisão independente | Revisão estática recebida sem problemas acionáveis; 14 testes específicos reexecutados com sucesso |
| `git diff --check` e `git diff --cached --check` | Aprovados |

Comando da regressão:

```text
npm test --workspace @rpg/frontend -- test/dashboard-roles.test.ts test/dashboard-worlds-render.test.ts test/system-creation-render.test.ts test/system-membership-render.test.ts test/runic-carousel-interaction.test.ts
```

Os testes cobrem os três papéis, admin sem vínculo e com participação, sistema visível sem vínculo, carregamento independente, falha, limpeza de papel anterior, sucesso/rejeição atrasados, mapa sem concessão de gestão, arquivados e destinos de entrada/gestão/criação.

O primeiro build detectou inferência genérica de `Map<string, string>` no teste novo. O mapa foi tipado explicitamente com `SystemRole`; a regressão e o build final passaram. Não foi alterado o contrato para acomodar o teste.

## Browser e limites

A fixture comparou antes/depois com cinco cards de nomes longos, incluindo capa local e sistema em pausa. Foram exercitadas larguras de **320, 390, 650, 651 e 1440 px**, scrollbars nativo/overlay e quatro respostas: papéis confirmados, resposta sem vínculos, falha e admin sem vínculo.

Em todos os 40 cenários, a lista apareceu enquanto memberships estavam pendentes, sem rótulos falsos. Após resolver o acesso, os rótulos corresponderam à matriz; as ações de gestão/entrada corresponderam ao baseline. Não houve overflow horizontal ou corte da linha/ação nos elementos medidos. A linha permaneceu com 18 px, e as alturas dos cards não mudaram entre a lista pendente e a resposta final. As alturas de capa foram preservadas.

São esperados cards mais altos que antes pela linha nova; não se afirma equivalência geométrica integral com a versão sem rótulo. A inspeção visual confirmou texto de papel e ação acessível num card com nome longo.

Foram usados `Dashboard` e `SystemsSection` reais, com API/router/header substituídos na fixture para evitar Auth e dados reais. Fontes externas foram removidas. O ensaio não certifica todos os leitores de tela, navegadores, permissões SQL ou conteúdo futuro. A revisão independente não repetiu browser/build; seus resultados foram estáticos e pelos testes específicos.

Servidor somente em `127.0.0.1` e aba encerrados após a coleta. Baseline, plano, ledger, bundles e resultados ficam em `docs/superpowers/dashboard-roles-pilot-2026-12-04/`, área ignorada.

Sem nova dependência, endpoint, requisição extra, storage, API, Auth, banco, infraestrutura, imagens, Docker, deploy, commit ou push. Os demais trabalhos anteriores e as 111 remoções staged permanecem; o inventário privado não foi lido. A Astra permanece adiada.

## Reversão e continuidade

Para reverter este recorte, restaurar somente os três arquivos de produto ao baseline deste piloto e remover o teste dedicado, após conferir mudanças posteriores. Isso preserva a compactação e a correção de largura anteriores. Não usar reset geral ou restaurar a árvore inteira a partir de HEAD.

A seção 5.1 continua em andamento. O usuário definiu que “recentes” significa **últimos sistemas abertos por mim**, não sistemas recém-criados. A próxima avaliação deve localizar uma fonte real e propor persistência isolada por conta, sem inventar acessos ou alterar a API antes de aprovação. Capas/cards e eventual busca/filtro continuam sujeitos a propostas próprias.
