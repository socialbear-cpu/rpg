# Fase 3.3 — controles de administração de grupos

Data: 04/12/2026. Extração de apresentação aprovada após a [separação da criação de grupos](group-creation-extraction-validation.md).

## Alteração

`frontend/src/features/messages/group-administration.tsx` apresenta os detalhes do grupo, renomeação, membros, busca/adição de jogador, remoção, transferência de administração e saída. Recebe os dados e callbacks correspondentes, sem estado, effects, chamadas API ou import de código de servidor.

O painel continua responsável pelo grupo carregado, `owner`/`ready`, busca, busy agregado, token de operação, erros, navegação e chamadas à API. O componente permanece sob as mesmas condições de grupo/conversa carregados. O formulário de renomeação continua prevenindo o submit nativo antes de chamar o callback.

Preservados: ocultação das ações de Owner para outros membros, ausência de remover/transferir a si próprio, bloqueio durante busy, bloqueio de nome vazio e adição de membro existente, indicação do criador e mensagem de transferência antes de sair. As autorizações reais permanecem no backend.

## Verificação

| Verificação | Resultado |
| --- | --- |
| Baseline antes da mudança | **32 testes aprovados**, em quatro arquivos |
| Mesma rodada após a extração | **32 aprovados**, sem alteração de expectativas |
| Testes montados incluídos | 24 cenários de criação/administração, ações corretas, erros, duplicação e respostas tardias |
| Typecheck frontend | Aprovado |
| Build frontend de produção | Aprovado, exit code 0, incluindo TypeScript e geração das páginas |
| Comparação AST do painel | Todos os statements fora do `return` idênticos; estados, effects e handlers preservados |
| Comparação do bloco extraído | Tags, nomes/valores estáticos dos atributos e textos preservados; nenhum wrapper adicional |
| `git diff --check` | Aprovado |
| Revisão independente somente leitura | Sem achados; confirmou callbacks, gates de Owner, busy, membros e markup |

Comandos:

```powershell
npm test --workspace @rpg/frontend -- test/messages-groups-async.test.ts test/group-creation-form.test.ts test/messages-render.test.ts test/messages-popup.test.ts
npm run typecheck --workspace @rpg/frontend
npm run build --workspace @rpg/frontend
git diff --check
```

Checklist React aplicada: componente no escopo do módulo, props tipadas, imports de contratos apenas como tipos, nenhuma nova busca/effect/assinatura, keys e labels existentes preservadas, sem memoização ou abstrações adicionais. Não houve mudança de CSS, API, dependência ou fluxo assíncrono.

## Limites

Não foi repetida a suite completa para esse deslocamento de apresentação: a rodada focada inclui o painel real montado e seus formulários/popup. Não houve ensaio visual em browser ou chamadas reais de negócio. Os baselines e a comparação AST ficam no diretório local já ignorado `docs/superpowers/`.

Sem mudanças backend, banco, Auth ou infraestrutura; sem Docker, deploy, commit ou push. As limitações de requisições já enviadas e validação de produção continuam como registradas nos relatórios anteriores.
