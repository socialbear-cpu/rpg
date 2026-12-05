# Fase 5 — autorização e continuidade

Atualizado em 2026-12-05, fuso America/Sao_Paulo.

## Aprovação geral

O usuário declarou: **“Deixo minha aprovação para todas as versões do 5 no plano”**. No contexto do plano mestre, isso autoriza a execução das subseções **5.1 a 5.8**, sem novas perguntas de aprovação entre diagnósticos, propostas, pilotos ou versões dentro desse escopo.

Esta instrução posterior prevalece sobre os pontos de aprovação repetidos do plano mestre e sobre frases de “aguardar aprovação” em relatórios anteriores da Fase5. Esses documentos preservam o histórico da autorização na data em que foram escritos; não devem bloquear a continuação agora autorizada.

O usuário acrescentou “Ao acabar uma sessão já siga para a próxima”. Interpretado como continuidade automática entre seções do plano autorizado: concluir, verificar e iniciar a seguinte, sem encerrar o trabalho ou pedir confirmação entre5.4–5.8. Preferência mantida para próximas execuções dentro do escopo autorizado.

Continuam necessários diagnóstico, mudanças pequenas, preservação das regras e dados, testes proporcionais, evidências e relatórios. A aprovação geral não dispensa esses passos nem converte dependências ausentes em funcionalidades existentes. Ambiguidades que impeçam uma decisão correta devem ser esclarecidas; escolhas rotineiras de implementação dentro do plano não exigem nova confirmação.

## Restrições mantidas

- Sem Docker. A Astra continua adiada, incluindo novas artes e integração da referência existente.
- Preservar limites, permissões, fichas personalizadas, economia/moeda e regras configuradas pelos mestres.
- Não inventar retratos, disponibilidade de slots, níveis, presenças, regras universais ou dados de uso.
- Inventário operacional privado continua ignorado; não ler ou versionar seus dados.
- Preservar alterações anteriores e as111 remoções staged em andamento.
- Esta autorização de evolução da interface não solicita commit, push, deploy, migração remota ou alteração de infraestrutura. Avaliar autorização específica se essas ações se tornarem necessárias.
- A Fase6 não está incluída nesta aprovação geral.

## Situação e próximo passo

| Subseção | Estado atual | Encaminhamento autorizado |
| --- | --- | --- |
| 5.1 Dashboard | Pilotos de carrossel, largura, papéis, recência e capas/cards entregues localmente | Busca/filtros condicionais em observação; não acrescentar sem necessidade demonstrada |
| 5.2 Seleção | Estado vazio, controles e criação na página parcial entregues; nome/nível/destaque/ações existentes preservados | Retratos continuam condicionados a fonte explícita; não criar upload/coluna ou persistência de seleção por inferência |
| 5.3 Criação | Modos, etapas completas, erros por campo e retenção entre etapas implementados; editor preserva modo ao salvar |48 testes, build e20 cenários; ver character-creation-validation.md. Sem rascunho persistente novo |
| 5.4 Saguões | Descrição expansível compartilhada entregue; capas, ferramentas e funções específicas preservadas | Unificação do corpo avaliada; preservar diferenças de salas/chat/voz. Ver relatório final |
| 5.5 Ficha | Progresso real, ampliação e retorno redundante no modal corrigidos | Composições/regras mantidas; relatório final |
| 5.6 Inventário | Busca, filtro configurado e detalhes coerentes entregues sobre apresentação própria existente | Sem novos limites ou ações não suportadas; relatório final |
| 5.7 Loja | Confirmação, saldo insuficiente e imagem do catálogo entregues | Economia e endpoint existentes preservados; relatório final |
| 5.8 Trocas | Revisão explícita e teclado/semântica das abas entregues | Negociação/quantidades/contrapropostas/estados existentes preservados; relatório final |

Não apresentar toda a Fase5 como concluída. A autorização permite avançar continuamente; cada entrega deve registrar o que foi implementado, testado e o que ainda depende de dados/contratos.

## Referências de continuidade

- [Revisão do dashboard](dashboard-section-review.md).
- [Diagnóstico da seleção](character-selection-assessment.md).
- [Estado vazio](character-empty-validation.md).
- [Controles da galeria](character-controls-validation.md).
- [Criação na página parcial](character-partial-validation.md).
- [Validação das seções5.4–5.8](phase-5-final-sections-validation.md).

As evidências de teste desses relatórios pertencem às respectivas entregas. Esta atualização registra autorização e sequência; não executa nova suíte nem altera produto.
