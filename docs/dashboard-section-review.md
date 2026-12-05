# Dashboard — revisão consolidada da seção 5.1

Atualização de 05/12/2026: o usuário reabriu e aprovou busca, filtros e carrossel contextual. A implementação e as evidências atuais estão em [complemento da seção 5.1](dashboard-complement-validation.md). As condições de busca/filtros descritas abaixo registram a decisão anterior.

Data: 2026-12-04. Branch `codex/phase-1-security`, HEAD `3111811`. Revisão documental após os pilotos aprovados. As alterações permanecem locais e não commitadas; este documento não afirma que estejam implantadas.

## Requisitos e situação atual

| Requisito do plano mestre | Situação e evidência |
| --- | --- |
| Preservar navegação horizontal | Composição de AppHeader preservada; nenhum piloto substituiu suas rotas ou navegação |
| Preservar fundo atual | LoginBridge e fundo Bifrost permanecem no dashboard; Astra adiada |
| Melhorar carrossel | Controles de 44 px, navegação por teclado limitada ao grupo e slides manuais preservados; [validação](dashboard-carousel-validation.md) |
| Reduzir introdução | Compactação medida no piloto do carrossel; topo preservado nos pilotos posteriores |
| Priorizar sistemas recentes | Últimos abertos por Jogar, até 20 IDs por conta/navegador, sem sincronização; [validação](dashboard-recency-validation.md) |
| Destacar capas | Área aumentada de 88 para 128 px, preservando foco e fallback; [validação](dashboard-cards-validation.md) |
| Melhorar cards | Gestão ampliada para 44×44 px, ícone de 16 px, conteúdo/ações e geometria responsiva preservados; mesma validação de capas |
| Identificar mestre e jogador | Papéis confirmados por membership: Mestre, Moderador e Jogador; ausência de papel não é inferida como Jogador; [validação](dashboard-roles-validation.md) |
| Busca/filtros quando necessários | **Condicional em observação**, não implementado nem considerado requisito incondicional concluído |
| Integrar ações principais aos cards | Jogar e gestão já integrados, com destinos e regras preservados nos testes e fixtures |
| Preservar criação | Botões de criação e estado vazio mantidos; destino conferido no último piloto |
| Evitar contadores desnecessários | Nenhuma métrica nova nos pilotos; indicador do carrossel continua representando a posição dos destaques |

A correção específica para largura de 320 px está documentada em [dashboard-overflow-validation.md](dashboard-overflow-validation.md). O mínimo global das outras páginas não foi alterado.

## Busca e filtros: decisão proposta

Não foi fornecida evidência de uma lista real em que encontrar um sistema seja difícil. As listas sintéticas usadas para verificar layout não demonstram necessidade de busca; o contrato `getGameSystems` e a ausência de controles no componente também não provam, sozinhos, que a funcionalidade seja necessária ou desnecessária.

Recomendação: manter busca/filtros em observação e avançar para o diagnóstico da seção 5.2, mediante aprovação. Custo: usuários com listas extensas continuam dependendo da lista e da prioridade por recência. Se houver relato ou demonstração de dificuldade para localizar um sistema, reabrir esse recorte com um caso concreto e escolher busca por nome e/ou filtros relevantes. Não fixar um limite arbitrário de quantidade nem criar telemetria para justificar a decisão.

Alternativa: tratar busca/filtros como prioridade agora, começando pela definição do problema de localização e dos critérios desejados. Isso adia o diagnóstico da seleção de personagens e requer uma proposta própria antes de alterar o dashboard.

## Evidências e limites

Esta revisão inspecionou as fontes atuais do dashboard, contrato da lista, CSS e os relatórios anteriores. Os resultados abaixo pertencem aos respectivos pilotos, não a uma suíte nova executada nesta revisão:

- Recência: 59 testes focados, build e 130 verificações no navegador, com dados sintéticos.
- Capas/cards: 24 testes focados, build e 20 cenários comparativos no navegador; teclado e foco conferidos no preview de 390 px.
- Papéis, carrossel e largura: comandos, resultados e limites nos relatórios vinculados.

Não somar esses resultados como testes distintos: há sobreposição entre as suítes. As fixtures substituem API, router e header; não certificam uma implantação autenticada nem o enquadramento de todas as capas reais. Sem auditoria de dados de produção, consulta remota ou leitura do inventário privado.

## Próximo recorte proposto: diagnóstico da seleção de personagens (5.2)

**Escopo:** ler a rota `frontend/app/systems/[systemId]/characters/page.tsx`, os componentes existentes em `frontend/src/features/characters/` e os testes associados. Confrontar o comportamento atual com slots vazios identificáveis, criação por slot disponível, retratos existentes, personagem selecionado, nome/nível e proximidade das ações.

**Preservação:** limites de slots, permissões, regras de criação e dados de personagem. Não substituir ficha personalizada, inventar retratos ou alterar backend/banco durante o diagnóstico.

**Entrega:** diagnóstico atualizado, problemas confirmados com arquivos/evidências, alternativas, riscos, dependências, complexidade e primeiro piloto pequeno com testes e aceite. Nenhuma implementação de 5.2 antes da aprovação dessa proposta futura.

**Aceite do diagnóstico:** separar o que já funciona do que precisa de mudança; confirmar a origem das regras de slots e dos dados exibidos; propor somente mudanças sustentadas pelas fontes e, se necessário, por fixture sintética. Não atribuir defeitos ao produto sem reprodução ou evidência suficiente.

**Riscos:** confundir slot indisponível com ação de criar, oferecer criação acima do limite, alterar o personagem selecionado ou esconder ações por uma escolha puramente visual. O diagnóstico deve rastrear esses contratos antes de desenhar novos estados.

## Preservação e aprovação

Esta rodada acrescentou somente esta revisão e uma nota de atualização no diagnóstico inicial da seção 5.1. Nenhum código de produto foi alterado. As 111 remoções staged anteriores permanecem. Sem Docker, nova dependência, serviço pago, Auth, banco, deploy, commit ou push. A Astra continua adiada.

Reversão: remover somente esta revisão e sua nota de referência, preservando os relatórios e implementações anteriores. O plano mestre exige “Aguardar aprovação antes de avançar”; por isso, a seleção de personagens é proposta como próximo diagnóstico, não iniciada como implementação.
