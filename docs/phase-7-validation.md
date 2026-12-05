# Fase 7 — Central do Mestre

05/12/2026. Continuidade automática autorizada pelo usuário.

## Alterações e verificações

7.1: preservadas as oito categorias e sidebar. Identidade e configurações indicam alterações não salvas, inclusive imagem e senha; falha mantém o aviso, sucesso usa os valores salvos. Campos ficam bloqueados durante esse salvamento. XP e calendário comparam o rascunho com a versão salva, preservando o estado ao trocar categorias. O aviso não salva automaticamente nem impede navegação; formulários desmontados precisam ser salvos antes de trocar a seção.

7.2: editor de fichas indica rascunho; respostas antigas não substituem uma edição mais recente ou o contexto de outro sistema. Condições, opções e modo de criação preservados. A prévia continua usando CharacterSheetStepRenderer, compartilhado com a renderização do jogador. Snapping, guias e desfazer/refazer permanecem fora deste recorte de estabilização.

7.3: revisão de membros/papéis e fronteiras existentes. API transforma respostas de falta de permissão em rejeição; RPC de moderação verifica auth.uid(), papel owner, membro alvo e bloqueia a linha antes de alterar user/mod. Sem alteração de permissões. Eventos mantêm verificação owner/admin no servidor e políticas existentes. Isso é revisão de fonte e regressão local, não certificação do banco remoto.

7.4: loja já possui autosave com estados explícitos, validação e revisão por campo. XP e recompensas receberam os avisos descritos acima. Eventos e transações existentes foram preservados. Nenhuma necessidade demonstrada de substituir esses fluxos.

7.5: a prévia da ficha já permite conferir a renderização para jogadores. Uma simulação completa do universo exigiria separar modo de exibição de autorização e definir navegação/personagem. Não foi acrescentada impersonação nem alterado personagem ativo; a prévia completa permanece uma possibilidade avaliada, sem implementação especulativa.

## Evidência e limites

- 85 testes de frontend passaram em 12 arquivos focados; sete testes novos reproduziram falhas antes da implementação.
- 82 testes de backend passaram em sete arquivos de pessoas, eventos, loja, XP e recompensas.
- Build de produção e TypeScript passaram após as alterações de lógica. Ajuste posterior de CSS verificado no navegador e incluído no próximo build final.
- Retomada de 05/12/2026: build final das fases7/8 aprovado, exit 0, incluindo esse ajuste de CSS.
- Quatro cenários responsivos em 320, 390, 760 e 1440 px: indicador antes/depois do salvamento, edição refletida na prévia e ausência de overflow. Fixture com DetailsEditor, SheetEditor e builder reais; APIs simuladas, sem uploads ou escrita remota.
- Revisão independente final: nenhum achado acionável.

Baseline de seis fontes, fixture e resultados em `docs/superpowers/phase-7-2026-12-05/`, local e ignorado. Rollback por comparação com essas cópias, restaurando somente este recorte e removendo seus três testes novos. Não usar reset global no worktree com alterações anteriores.

Sem migração, nova infraestrutura, Docker, Astra, commit, push ou deploy. A homologação com sessão e banco reais permanece externa a esta validação local.
