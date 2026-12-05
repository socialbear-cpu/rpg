# Layouts — validação do rodapé por contexto

Data: 2026-12-04. Implementação do recorte explicitamente aprovado em [layout-context-assessment.md](layout-context-assessment.md).

## Resultado

`frontend/src/features/shell/app-footer.tsx` recebeu somente um guard adicional: a home exata `/systems/:systemId/home/:characterId`, com segmentos não vazios e uma barra final opcional, não renderiza o rodapé global.

A home usada por texto, voz e mesa fica sem esse elemento institucional, inclusive em seus estados de loading/erro. Não há dependência de query, modalidade, dados ou sessão para essa decisão de apresentação.

Os casos anteriores de pathname ausente e `/` continuam sem rodapé. Seleção de personagens, salas, ajustes, criação/gestão de sistemas, plataforma e documentos mantêm o rodapé e seus links. Caminhos incompletos, segmentos adicionais e nomes parecidos não são tratados como a home alvo.

O markup quando visível permanece literalmente igual. Não houve mudança no layout raiz, árvore de rotas, URLs, providers, cabeçalhos, navegação contextual, launcher de mensagens, ferramentas de personagem ou CSS.

## Verificação

| Verificação | Resultado |
| --- | --- |
| Teste antes da mudança | Três homes falharam como esperado; 24 casos de preservação passaram |
| Testes do rodapé e regressão | **6 arquivos, 49 testes aprovados**, saída 0 |
| `npm run typecheck --workspace @rpg/frontend` | Aprovado, incluindo geração de tipos Next e TypeScript |
| Comparação do componente com baseline | Única diferença: guard exato adicional; markup e imports idênticos |
| Hashes dos demais arquivos inventariados | **21 arquivos intactos**, incluindo 17 páginas, layout raiz, boundary, provider de loading e launcher |
| Revisão independente | Aprovada, sem problemas acionáveis |
| `git diff --check` e `git diff --cached --check` | Aprovados |

Comando executado:

```text
npm test --workspace @rpg/frontend -- test/app-footer.test.ts test/app-header-render.test.ts test/messages-launcher.test.ts test/character-home-layout.test.ts test/voice-system-home.test.ts test/session-persistence.test.ts
```

O novo `frontend/test/app-footer.test.ts` cobre 27 casos: três homes, dois casos já omitidos e 22 caminhos com rodapé, incluindo plataforma, documentos, administração, seleção, salas, caminhos incompletos e segmentos extras. Os testes conferem também os links e texto institucional nos casos preservados.

O matcher é somente de apresentação. Não valida IDs, não autoriza acesso e não substitui a lógica de Auth ou permissões.

A revisão independente conferiu o guard, os 27 casos, a comparação literal do componente e os outros 21 hashes. Não repetiu testes ou navegador.

## Limites

Não houve build completo ou navegador nesta rodada, pois o recorte acrescenta somente um guard ao componente e preserva todo o restante. Não se afirma que os testes de renderização ou doubles de sessão comprovem o funcionamento real de todos os navegadores, leitores de tela ou sessões autenticadas.

Baseline, hashes, plano e ledger ficam em `docs/superpowers/footer-context-pilot-2026-12-04/` e no plano local correspondente, áreas ignoradas. Não houve nova dependência, biblioteca, Auth, banco, API, infraestrutura, Docker, serviço hospedado, deploy, commit ou push. Os demais trabalhos anteriores e as 111 remoções staged foram preservados; o inventário privado não foi lido.

## Reversão e status da seção 4.4

Para reverter o recorte, retirar somente o novo guard e o teste dedicado, ou restaurar o componente ao baseline após conferir alterações posteriores. Não restaurar a árvore inteira nem desfazer o diff completo em relação a HEAD.

A revisão inicial da seção 4.4 entrega o mapa dos três contextos e o ajuste localizado aprovado. A criação de novos route groups/layouts não foi justificada nesta rodada; a composição existente e as URLs foram preservadas. Mudanças estruturais futuras precisam demonstrar benefício próprio e testar montagem de providers, navegação e estados.

## Próxima proposta — avaliação da identidade visual e Astra, seção 4.5

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Identificar o uso atual da identidade rúnica, ícones e eventual presença da Astra, para propor usos pontuais coerentes |
| Evidência inicial | Marca, ponte, runas, `UiIcon` e loading já existem; ativos oficiais e presença da mascote ainda precisam ser inventariados |
| Arquivos | Componentes de marca/ícones/loading, assets de produto e referências visuais locais pertinentes |
| Causa | Não presumida; não assumir que ausência de mascote em uma tela seja defeito |
| Entrega | Inventário de ativos e usos, diferenças entre referência e asset de produto e menor proposta útil |
| Alternativas | Reaproveitar ativos existentes; manter identidade sem nova imagem; propor criação de asset apenas se necessário e aprovado |
| Riscos | Alterar marca, usar referência não oficial como definitiva, adicionar mascote em excesso ou reduzir clareza de ações |
| Dependências | Código e ativos locais existentes; sem serviço pago ou nova biblioteca |
| Verificação | Referências de uso, metadados e inspeção visual dos ativos necessários; sem gerar imagem ou alterar interface nesta avaliação |
| Aceite | Identidade existente preservada, usos pontuais justificados e proposta concreta antes de implementação |

O plano mestre exige aprovação antes de avançar. Esta proposta é somente de avaliação; não autoriza gerar novas artes, substituir a marca ou acrescentar a mascote às telas.
