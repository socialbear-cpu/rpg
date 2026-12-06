# Dashboard — validação de sistemas recentes

Data: 2026-12-04. Implementação do piloto aprovado em [dashboard-recency-assessment.md](dashboard-recency-assessment.md), no recorte de sistemas abertos pelo botão **Jogar** no dashboard.

## Resultado

O dashboard prioriza os sistemas ativos abertos por esta conta neste navegador. Reabrir um sistema move seu ID ao início do histórico; a lista contém até 20 IDs distintos, sem nomes, conteúdo ou timestamps. A chave versionada usa o `user_id` do perfil já carregado, sem nova requisição ou derivação de credenciais.

Somente sistemas retornados pela API são ordenados: ativos recentes primeiro, demais ativos na ordem recebida e arquivados no final. IDs invisíveis não criam cards. Sem histórico ou identidade, a ordem recebida é preservada. Criar e gerenciar não registram abertura. Os destinos das ações e os papéis confirmados permanecem.

Leitura inválida, versão incompatível, valor excessivo, storage ausente ou bloqueado não impedem Jogar. Se uma gravação falhar, a ordem pode continuar em memória durante a montagem atual; não há promessa de persistência nesse caso. A projeção é vinculada à conta para impedir reaproveitamento da ordem ao trocar ou remover a identidade.

## Arquivos do recorte

| Arquivo | Alteração |
| --- | --- |
| `frontend/src/features/dashboard/recent-systems.ts` | Novo helper de leitura, gravação limitada e ordenação por IDs |
| `frontend/src/features/dashboard/dashboard.tsx` | Estado por identidade, ordenação da cópia e registro no callback Jogar |
| `frontend/app/dashboard/page.tsx` | Passagem de `profile.user_id` para o dashboard |
| `frontend/app/privacidade/page.tsx` | Parágrafo factual sobre a preferência local e sua remoção |
| `frontend/test/recent-systems.test.ts` | 16 casos para persistência, validação, falhas, isolamento e ordenação |
| `frontend/test/dashboard-recency.test.ts` | 5 casos montados para ações, contas, remount e falhas de storage |

## Verificação

Os testes foram criados antes da implementação. O RED funcional inicial apresentou 12 falhas e 6 passes com o módulo ainda sem comportamento; a implementação levou os casos a GREEN. A revisão independente não encontrou desvio dos requisitos e observou um caso adicional de resiliência: leitura funcionando com gravação por quota falhando podia sobrepor a ordem da memória com o histórico antigo. Esse caso foi reproduzido em teste falhando e corrigido, priorizando a sequência em memória quando a gravação lança erro.

Comando final: `npm test --workspace @rpg/frontend -- test/recent-systems.test.ts test/dashboard-recency.test.ts test/dashboard-roles.test.ts test/dashboard-worlds-render.test.ts test/runic-carousel-interaction.test.ts test/auth-navigation.test.ts` — **6 arquivos, 59 testes aprovados**.

`npm run build --workspace @rpg/frontend` — build de produção e TypeScript aprovados após a correção final. `git diff --check` e `git diff --cached --check` aprovados.

No Brave, uma fixture local executou Dashboard, SystemsSection, RunicCarousel e LoginBridge reais, com API, router e header substituídos por dados sintéticos. Foram **130 verificações aprovadas**: 13 verificações em cada combinação das larguras 320, 390, 650, 651 e 1440 pixels com scrollbar nativa ou oculta. Cobertura: restauração, IDs invisíveis, arquivados, gestão/criação sem gravação, destino e ordem após Jogar, conteúdo persistido, remontagem, contas A/B, identidade ausente, retorno à conta, papéis/ações, storage bloqueado e ausência de overflow horizontal.

Esse ensaio valida o componente e o estado local; não substitui teste autenticado contra uma implantação real. Nenhuma conta real, token ou dado de produção foi usado. O servidor temporário foi encerrado e a aba de teste fechada.

## Preservação e limites

O baseline confirma mudanças nos três arquivos existentes previstos. SystemsSection, API de sistemas/perfil, contrato de perfil e storage de mensagens mantêm seus hashes. Não houve mudança de CSS, Auth, backend, banco, dependências ou infraestrutura neste recorte. As 111 remoções staged anteriores permanecem. O inventário privado não foi lido e continua ignorado pelo Git. A Astra segue adiada. Sem Docker, deploy, commit ou push.

O histórico cobre apenas Jogar no dashboard, nesta conta e navegador. Não cobre URL digitada, outras entradas ou dispositivos, nem confirma acesso bem-sucedido a uma mesa. Não há sincronização de tela entre abas ou garantia para gravações simultâneas; ao gravar normalmente, o helper considera o storage mais recente disponível. O histórico pode sobreviver ao logout e é removido ao limpar o armazenamento do navegador. Isolamento por chave é uma preferência, não uma barreira contra scripts da mesma origem.

Artefatos sintéticos, baseline, plano, ledger e resultados estão em `docs/superpowers/dashboard-recency-pilot-2026-12-04/`, área ignorada. Nenhum desses arquivos contém credenciais ou destinos operacionais.

## Reversão

Reverter somente o delta deste recorte nos três arquivos existentes, usando suas cópias `before/` do piloto como referência; remover o helper novo e os dois testes de recência. Não restaurar a árvore inteira nem usar HEAD como baseline, pois existem alterações anteriores em andamento. Remover o relatório e os artefatos locais apenas se desejado. Chaves locais podem permanecer inertes até a limpeza dos dados do navegador; não limpar storage de mensagens ou outras preferências.

Este resultado conclui o piloto de recência aprovado; não representa conclusão de toda a seção 5.1 nem autorização para ampliar seu escopo.
