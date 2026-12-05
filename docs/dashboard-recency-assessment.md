# Dashboard — avaliação de sistemas abertos recentemente

Data: 2026-12-04. O usuário definiu “recentes” como **últimos sistemas abertos por mim**, em vez de sistemas recém-criados. Esta entrega é diagnóstico e proposta, sem implementar persistência ou ordenação.

## Fonte atual e alternativas

Não foi encontrado um histórico reutilizável de aberturas nas fontes locais pesquisadas. `GameSystem` não expõe último acesso; a lista do backend é ordenada por nome e acrescenta arquivados permitidos. Conversas recentes e marcadores de leitura de mensagens têm outras semânticas e não podem representar abertura de sistemas.

Já existe um padrão de armazenamento local por usuário para marcadores de mensagens. O perfil carregado pela página do dashboard fornece `Profile.user_id`, mas esse ID ainda não é passado para `Dashboard`. É possível usá-lo sem acrescentar chamada de Auth ou decodificador de token.

| Alternativa | Troca envolvida |
| --- | --- |
| Histórico local por conta e navegador | Menor recorte, sem backend/migração; não acompanha a pessoa entre dispositivos nem representa todas as entradas possíveis |
| Histórico persistido no servidor | Pode suportar sincronização e entradas por outras rotas, mas exige contrato, retenção, autorização, migração e ensaio próprios |
| Datas de criação ou mensagens | Não representam o critério escolhido; descartadas como substituto de último acesso |

Recomenda-se o primeiro recorte local, com seus limites explicitamente aprovados antes de implementação.

## Limite semântico do primeiro recorte

Registrar o acionamento de **Jogar no dashboard**, associado à navegação para a seleção de personagens daquele sistema. Isso registra a abertura por esse fluxo; não é comprovação de entrada autorizada numa mesa, carregamento bem-sucedido de todos os dados ou permanência em sessão.

Não registrar gestão, criação, carrossel ou simples visualização de card. Não registrar sistemas em pausa, que continuam sem a ação Jogar. Não capturar neste piloto URL digitada, favorito externo, outras páginas ou outro dispositivo. Não apresentar esse histórico como auditoria de acesso ou sincronização de conta.

Se o objetivo exigir todas as aberturas bem-sucedidas em qualquer rota/dispositivo, escolher a alternativa de servidor ou um recorte mais amplo antes de implementar; não ampliar silenciosamente o escopo local.

## Persistência proposta

Usar uma chave versionada por ID de conta, por exemplo `bifrost:recent-systems:v1:<userId>`, guardando apenas uma lista ordenada de **até 20 IDs**. O primeiro é o mais recentemente aberto por Jogar. Reabrir um ID move-o para o início, sem duplicar.

Não guardar nomes, conteúdo de sistemas, perfil, telefone, mensagens, tokens ou credenciais. Não são necessários timestamps para ordenar uma sequência de aberturas. O histórico fica no navegador e pode ser perdido ao limpar dados locais; não muda regras de Auth ou acesso.

Validar a estrutura lida, limitar a lista e ignorar JSON corrompido, versão incompatível ou entradas inválidas. Ausência/bloqueio de storage não pode impedir Jogar, o carregamento ou a navegação; no máximo a preferência deixa de persistir. Um fallback em memória pode preservar a ordem na sessão atual, sem prometer persistência quando a gravação falha.

Não ler ou gravar com identidade ausente. O `user_id` é recebido do perfil já carregado; não derivar chave de nome, username ou flag de admin. Ao mudar de conta, descartar a projeção em memória anterior antes de aplicar o histórico da conta nova.

O histórico pode permanecer guardado após logout para ser recuperado ao entrar novamente na mesma conta neste navegador, mas nunca deve ordenar a lista de outra conta. Isso é isolamento de preferência por chave, não uma barreira de segurança contra scripts da mesma origem. Não alterar storage de mensagens ou ações pendentes.

Não há proposta de sincronização live entre abas nesta rodada. Uma gravação deve considerar o registro armazenado mais recente quando disponível, reduzindo perda de aberturas feitas por outra aba; atualização de tela ao vivo e resolução de gravações simultâneas não são garantidas.

## Regra de ordenação

1. Ordenar somente a lista de sistemas atualmente retornada pela API; histórico não cria ou recupera sistemas que deixaram de estar visíveis.
2. Priorizar ativos com ID no histórico, pela ordem salva.
3. Preservar a ordem original dos ativos sem registro, sem usar nome ou data inventada como desempate novo.
4. Manter arquivados no final, com sua ordem original e sem botão Jogar, mesmo se algum ID tiver sido aberto antes de ser arquivado.
5. Ordenar uma cópia, sem mutar o array recebido ou a fonte de memberships.

Na ausência de histórico/identidade, preservar a ordem recebida. Não acrescentar contadores, datas, seção duplicada ou rótulos que sugiram sincronização. Papéis confirmados, ações de gestão, capas, estado vazio e correções de carrossel/largura permanecem.

## Integração mínima proposta

Passar `profile.user_id` da página existente para `Dashboard` como prop opcional. Ler a preferência no ciclo cliente, protegendo renderização/hidratação e transições de identidade. O registro ocorre no callback de Jogar antes de chamar o mesmo `router.push`; falha de storage não altera o destino.

Criar apenas um módulo local `dashboard/recent-systems.ts` para leitura/gravação limitada e ordenação, sem abstração genérica de storage ou mudança no módulo de Auth. Testar a ordenação separadamente do I/O e controlar o storage nos testes.

Acrescentar uma descrição factual breve à seção já existente de armazenamento no navegador em `/privacidade`: IDs locais por conta para ordenar sistemas abertos por Jogar, sem sincronização entre dispositivos. Não reescrever o documento nem afirmar conformidade jurídica.

## Proposta para aprovação

| Item exigido pelo plano | Proposta concreta |
| --- | --- |
| Problema | A lista não prioriza os sistemas abertos pelo usuário segundo o critério escolhido |
| Evidência | Não há campo/registro de último acesso no contrato atual; identidade de perfil e padrão local por conta já existem |
| Arquivos | Novo `dashboard/recent-systems.ts`; `dashboard.tsx`; `app/dashboard/page.tsx`; trecho factual de `app/privacidade/page.tsx`; testes e relatório |
| Causa | Lista serve sistemas visíveis sem preferência de abertura local |
| Solução | Histórico local versionado por conta, até 20 IDs, registro em Jogar e ordenação estável dos ativos |
| Alternativas | Manter ordem atual; projetar histórico de servidor em recorte próprio se necessário sincronizar ou cobrir outras entradas |
| Riscos | Misturar contas, bloquear navegação por storage, mutar lista, favorecer arquivado ou vender histórico parcial como acesso global |
| Dependências | Perfil/API existentes, storage do navegador e testes; sem backend, banco, Auth, serviço pago ou dependência nova |
| Verificação | Testes primeiro para parsing/limite/deduplicação/ordem/IDs invisíveis/arquivados; storage ausente/bloqueado; contas A/B e troca de identidade; callback Jogar e navegação; regressão de papéis/carrossel, typecheck/build e fixture local |
| Aceite | Aberturas por Jogar alteram a prioridade ao retornar nesta conta/navegador; outra conta não herda ordem; sem falso histórico, mudança de permissão ou bloqueio por storage |

## Evidência atual e preservação

O recorte anterior de papéis foi concluído com **45 testes**, build e **40 cenários de browser**, registrados em [dashboard-roles-validation.md](dashboard-roles-validation.md). Essas verificações não validam recência, que ainda não foi implementada.

Esta avaliação leu fontes de contratos, perfil, fluxo do dashboard e storage de mensagens, sem ler dados reais de localStorage ou de contas. O inventário com hashes está em `docs/superpowers/dashboard-recency-assessment-2026-12-04/`, área ignorada.

`git diff --check` e `git diff --cached --check` aprovados. Nenhum código, storage, contrato, CSS, API, Auth, banco, dependência ou infraestrutura foi modificado para recência. Sem Docker, serviço hospedado, deploy, commit ou push. Os trabalhos anteriores e as 111 remoções staged permanecem; o inventário privado não foi lido. A Astra continua adiada.

Reversão desta avaliação: remover apenas o relatório e artefatos locais correspondentes, se desejado, preservando a decisão do critério. O plano mestre exige aprovação antes da implementação; a definição de “recentes” não foi tratada como autorização de persistência nova.
