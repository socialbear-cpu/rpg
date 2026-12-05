# Dashboard — avaliação dos papéis nos cards

Data: 2026-12-04. Diagnóstico aprovado da identificação de participação na seção 5.1. Nenhum rótulo, estado ou contrato foi alterado nesta avaliação.

## Resultado recomendado

Mostrar o papel somente quando existir membership confirmada para aquele sistema. Usar `owner` → **Mestre**, `mod` → **Moderador** e `user` → **Jogador**. Ausência de vínculo, requisição pendente ou falha ficam sem rótulo; não atribuir “Jogador” ou “Visitante” por exclusão.

Ser administrador global não é membership de mestre. Um admin pode continuar vendo a ação de gestão já existente sem receber um rótulo falso de participação.

## Fonte dos dados

`getMySystemMemberships()` já retorna `SystemMemberships`, com `is_platform_admin` e array de `game_system_id`, `game_system_name` e `role`. Os tipos estão em `frontend/src/api/systems.ts`. O repository do backend chama `get_my_system_memberships` e valida o resultado com schema estrito de papéis `owner/mod/user`.

O dashboard atualmente descarta os papéis `mod/user` e retém somente um conjunto de IDs de owners e uma flag de admin para a ação de gestão. `SystemsSection` usa `ownerSystemIds.has(system.id) || isPlatformAdmin`, sem rótulo de participação.

A lista de sistemas visíveis é carregada separadamente. Visibilidade e administração não comprovam participação. Este diagnóstico rastreia o contrato local; não executa SQL nem certifica todas as políticas do banco.

## Matriz de apresentação e ações

| Resposta de acesso | Membership do card | Rótulo proposto | Ação de gestão |
| --- | --- | --- | --- |
| Resolvida, não admin | `owner` | Seu papel: Mestre | Mantém disponível |
| Resolvida, não admin | `mod` | Seu papel: Moderador | Não acrescentar |
| Resolvida, não admin | `user` | Seu papel: Jogador | Não acrescentar |
| Resolvida, não admin | Ausente | Sem rótulo | Não acrescentar |
| Resolvida, admin | Ausente | Sem rótulo | Mantém disponível por admin |
| Resolvida, admin | Qualquer papel conhecido | Papel da membership, não da flag global | Mantém disponível por admin |
| Pendente ou falha | Desconhecida | Sem rótulo | Mesma ausência de sinalização de gestão do estado não resolvido atual |

Em sistemas arquivados, o papel conhecido pode ser exibido, mas “Em pausa” e a ausência do botão Jogar continuam iguais. O rótulo descreve participação no sistema, não o papel de uma pessoa numa mesa específica.

Os termos técnicos Owner/Mod/User usados em outras telas não serão renomeados globalmente por este piloto.

## Modelo de dados proposto no cliente

Guardar a resposta completa já existente de memberships em um único estado `SystemMemberships | null` no dashboard. Derivar dela os IDs de owners, a flag de admin e um mapa por sistema para a apresentação. Não manter três cópias independentes da mesma resposta.

Preservar o endpoint e a chamada existente, sem nova requisição. `null` significa acesso ainda não disponível para apresentação, tanto enquanto pendente quanto após falha. Resposta resolvida sem membership significa ausência confirmada desse vínculo. Como os três casos não exibem rótulo, não adicionar mensagens ou estados visuais diferentes sem necessidade.

Ao iniciar nova carga de memberships, limpar a projeção anterior. Ignorar resultados de uma execução já encerrada do effect para evitar aplicar papel antigo após mudança de geração/desmontagem. Essa proteção é limitada à carga de acesso deste recorte; não refatorar a requisição de sistemas nem declarar corrigidas todas as possíveis corridas do dashboard.

`SystemsSection` recebe um mapa opcional/read-only de papéis por ID, além das props existentes de gestão. Não derivar permissões do texto do rótulo. A expressão atual de owner/admin continua sendo a regra de exposição da ação.

## Apresentação proposta

Acrescentar uma linha textual discreta após o nome do sistema: “Seu papel: Mestre”, “Seu papel: Moderador” ou “Seu papel: Jogador”. Usar tipografia e cores existentes, sem ícone novo, cor como única indicação, botão, tooltip ou anúncio live.

Reservar uma linha curta de altura mínima também quando o papel ainda não é conhecido, sem texto de placeholder ou badge vazio visível. Isso evita crescer o card quando a resposta de memberships chega depois da lista de sistemas e mantém alinhamento entre cards com/sem vínculo. O espaço reservado é uma decisão de layout a verificar no navegador, não um novo estado de negócio.

Não mudar capas, foco da imagem, descrições, ordem dos sistemas, links, CTA, estado vazio, carrossel ou background. A Astra permanece adiada. Busca, filtros e recência continuam fora deste recorte.

## Alternativas

Manter os cards sem rótulo evita mudanças, mas não atende a identificação de papel pedida na seção 5.1. Inferir “Jogador” por não ser owner foi descartado por ser semanticamente incorreto. Colapsar moderador em mestre ou jogador ocultaria uma distinção já presente no contrato; recomenda-se manter os três rótulos.

Não é necessário criar um componente genérico de permissões, uma API ou novos dados no banco. A mudança usa uma informação que já chega ao cliente.

## Proposta para aprovação

| Item exigido pelo plano | Proposta concreta |
| --- | --- |
| Problema | Cards não identificam o papel de participação, embora a resposta de memberships já o contenha |
| Evidência | Projeção atual mantém apenas owners/admin; contrato validado distingue owner/mod/user |
| Arquivos | `dashboard.tsx`, `systems-section.tsx`, `worlds-dashboard.css`, testes de renderização/carga e relatório |
| Causa | Dados projetados originalmente só para gestão, sem a apresentação dos demais papéis |
| Solução | Resposta de acesso única, projeções locais e linha de papel apenas para vínculo confirmado; manter gestão owner/admin |
| Alternativas | Preservar ausência de rótulo; não inferir papel por visibilidade ou flag de admin |
| Riscos | Papel falso em carga/falha, resposta antiga sobrescrevendo nova, gestão acidental para mod/user, quebra de alinhamento ou aumento excessivo de cards |
| Dependências | Contratos e ferramentas existentes; sem backend, banco, biblioteca, storage ou requisição nova |
| Verificação | Testes primeiro para matriz de papéis/admin/ausência/loading/falha e resposta encerrada; ações/callbacks; typecheck/build; fixture com papéis e nomes longos em 320/390/650/651/1440 px |
| Aceite | Três papéis corretos apenas quando confirmados; nenhum papel inventado; gestão e entrada preservadas; linha estável sem overflow ou corte de ações |

Os testes montados de carga devem controlar promessas de memberships separadamente das de sistemas, demonstrando que a chegada/falha do acesso não bloqueia a lista nem produz rótulo indevido. Conferir também limpeza de dados antigos e resultado após encerramento do effect. A renderização estática isolada não prova esses cenários assíncronos.

## Verificação desta avaliação

Comando executado:

```text
npm test --workspace @rpg/frontend -- test/dashboard-worlds-render.test.ts test/system-creation-render.test.ts test/system-membership-render.test.ts
```

Resultado: **3 arquivos e 20 testes aprovados**, saída 0. Validam o comportamento existente de cards, gestão e memberships; ainda não cobrem a projeção/rótulo novo. Não houve build ou navegador nesta avaliação documental.

Hashes dos seis arquivos de contrato/consumidores relevantes e a matriz proposta estão em `docs/superpowers/dashboard-roles-assessment-2026-12-04/`, área ignorada. `git diff --check` e `git diff --cached --check` aprovados. Código, CSS e contrato mantiveram os hashes durante a avaliação.

Sem mudança de API, Auth, banco, dados reais, dependência, infraestrutura, Docker, deploy, commit ou push. Os demais trabalhos anteriores e as 111 remoções staged permanecem; o inventário privado não foi lido.

Reversão desta avaliação: remover apenas o relatório e artefatos locais correspondentes, se desejado. O plano mestre exige aprovação antes de implementar o recorte. A seção 5.1 e a decisão de adiar a Astra permanecem como estão.
