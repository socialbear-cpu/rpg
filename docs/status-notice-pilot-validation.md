# Componentes compartilhados — validação do aviso de status

Data: 2026-12-04. Recorte explicitamente aprovado a partir de [shared-components-assessment.md](shared-components-assessment.md).

## Resultado

Criado `frontend/src/features/shell/status-notice.tsx`, componente puro com `message: string | null` e `isError: boolean`. Substituídos somente os cinco avisos idênticos de calendário público/admin, XP, participação e trocas.

O componente retorna ausência de markup para `null` ou string vazia. Para mensagens presentes, mantém um único `p`, a classe `notice` ou `notice error`, `role="status"`, `aria-live="polite"` e escaping textual do React. Espaços não são removidos. Não adiciona estado, efeitos, foco, ícone, wrapper ou CSS.

As decisões de negócio, mensagens, hooks, requisições e handlers permanecem nos consumidores. Conta e perfil ficaram fora, preservando suas diferenças de anúncio. O componente não é um substituto genérico para alerts, notificações ou mensagens que exijam semântica diferente.

## Arquivos deste recorte

| Arquivo | Alteração |
| --- | --- |
| `frontend/src/features/shell/status-notice.tsx` | Apresentação compartilhada no shell existente |
| `frontend/src/features/daily-login/daily-login-card.tsx` | Import e substituição de um aviso |
| `frontend/src/features/daily-login/daily-login-admin-card.tsx` | Import e substituição de um aviso |
| `frontend/src/features/experience/experience-admin-card.tsx` | Import e substituição de um aviso |
| `frontend/src/features/system-membership/system-membership-card.tsx` | Import e substituição de um aviso |
| `frontend/src/features/trading/trading-card.tsx` | Import e substituição de um aviso |
| `frontend/test/status-notice.test.ts` | Seis casos de contrato de apresentação |

O diff de trocas em relação a HEAD contém trabalhos anteriores. O limite deste piloto é o baseline imediatamente anterior, não a totalidade desse diff.

## Verificação

| Verificação | Resultado |
| --- | --- |
| Teste antes da implementação | Import inicialmente ausente; após scaffold vazio, quatro expectativas de renderização falharam e dois casos de ausência passaram |
| Contrato novo + regressão dos domínios | **5 arquivos, 40 testes aprovados**, saída 0 |
| `npm run typecheck --workspace @rpg/frontend` | Aprovado, incluindo geração de tipos Next e TypeScript |
| Comparação AST dos consumidores | **Cinco arquivos equivalentes** ao baseline ao desfazer somente o import e a substituição aprovada |
| Comparação de markup SSR | **50 combinações equivalentes** entre os avisos anteriores e o componente novo |
| Revisão independente | Aprovada, sem problemas acionáveis |
| `git diff --check` e `git diff --cached --check` | Aprovados |

Comando dos testes:

```text
npm test --workspace @rpg/frontend -- test/status-notice.test.ts test/daily-login-render.test.ts test/experience-render.test.ts test/system-membership-render.test.ts test/trading-render.test.ts
```

Os seis casos novos cobrem sucesso, erro visual mantendo anúncio de status, null, vazio, espaços e escaping. O verificador local compara cinco mensagens em ambos os estados de erro para cada um dos cinco consumidores. A comparação AST confirma que handlers e demais expressões não foram modificados neste recorte.

A revisão React do recorte verificou imports diretos, componente declarado no módulo, props simples, ausência de hooks novos ou memoização desnecessária e preservação dos atributos. Não foram aplicadas sugestões de troca de biblioteca/CSS que extrapolassem o plano.

A revisão independente executou o comparador AST/markup, conferiu os cinco hashes do baseline e confirmou os cinco consumidores e a pureza do componente. Não repetiu testes, typecheck ou navegador.

## Limites e preservação

Não houve build completo ou navegador nesta rodada: o recorte preserva markup e não altera CSS, foco ou interação. Os testes SSR não comprovam o anúncio real em todos os leitores de tela. Nenhuma mudança dessa semântica foi proposta ou implementada.

Baseline, candidatos, comparador AST/markup, plano e ledger ficam em `docs/superpowers/status-notice-pilot-2026-12-04/` e no plano local correspondente, áreas ignoradas. Sem nova dependência, biblioteca de UI, API, Auth, banco, infraestrutura, Docker, deploy, commit ou push. Os demais trabalhos anteriores e as 111 remoções staged foram preservados. O inventário privado não foi lido.

## Reversão e status da seção 4.2

Para reverter somente este piloto, restaurar os cinco consumidores ao baseline deste recorte e remover apenas o componente e teste novos. Conferir mudanças posteriores antes de restaurar. Não desfazer o diff completo de trocas ou outros trabalhos em relação a HEAD.

A revisão inicial da seção 4.2 entrega o inventário dos grupos solicitados, o reaproveitamento da infraestrutura existente e este primeiro componente extraído por duplicação comprovada. Não foi demonstrada necessidade de outra biblioteca ou de wrappers universais. Menus, modais, estados vazios, cards e confirmações com contratos diferentes continuam em seus contextos, conforme o diagnóstico. Refactors futuros dessas áreas exigem benefício concreto e testes próprios, sem compromisso de uniformização artificial.

## Próxima proposta — avaliação de CSS da seção 4.3

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Investigar duplicações comprovadas, especificidade, estilos obsoletos e inconsistências nas folhas prioritárias |
| Evidência inicial | As folhas têm camadas de regras locais e overrides; a fundação preservou a cascata, sem declarar tais regras removíveis |
| Arquivos | `characters.css`, `workspace.css`, `dashboard.css`, `system-creation.css`, `overlays.css` e `voice-lobby.css`; consumidores e testes quando necessários |
| Causa | Não presumida; repetição sintática e seletor não encontrado em busca simples não provam obsolescência |
| Entrega | Diagnóstico com regras candidatas, referências de uso e menor proposta verificável |
| Alternativas | Manter overrides intencionais; consolidar declaração equivalente; corrigir conflito somente quando reproduzido |
| Riscos | Remover comportamento responsivo, pseudoestado ou estilo dependente da ordem de carga |
| Dependências | CSS, código e ferramentas locais; sem Tailwind, framework novo ou dependência adicional |
| Verificação | Inventário AST, imports/consumidores, media queries e testes locais focados; sem editar CSS nesta avaliação |
| Aceite | Duplicação comprovada separada de diferença intencional; proposta concreta com baseline e rollback antes de implementar |

O plano mestre exige aprovação antes de avançar. Esta proposta é de diagnóstico; não autoriza exclusão de regras ou migração de CSS.
