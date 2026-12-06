# Contratos, performance, CI e homologação

05/12/2026. Execução do pedido explícito do usuário. Sem Docker, Astra, nova infraestrutura, commit, push ou deploy.

## Contratos

- Schemas dos **13 domínios existentes** transferidos para `packages/contracts/src/`, com reexports compatíveis nos caminhos antigos do backend. Perfil preservado; mensagens/grupos ganharam contrato próprio.
- Os módulos da API frontend consomem tipos compartilhados em `@rpg/contracts/http/*`. Preservados nomes públicos, opcionais legados e diferenças entre HTTP, entrada normalizada e retorno de RPC. Mensagens, eventos e XP reutilizam tipos inferidos quando os formatos coincidem.
- **99 tipos HTTP** geram documentação reproduzível. `contracts:generate` atualiza o artefato; `contracts:check` rejeita drift. Tipos não suportados/recursivos falham explicitamente. Regras de negócio continuam nos schemas Zod; não foi adicionada validação global de respostas no navegador.
- **102 operações** têm resposta de sucesso concreta ou 204 vazio documentada. O teste reproduziu 49 lacunas antes da correção. Os transforms não instalam serializers nem alteram o parsing existente.
- Gate AST confirma imports/exports de contratos somente de tipos na API frontend, evitando carregar validators/documentação no cliente.
- Revisão independente confirmou a preservação dos schemas transferidos. Encontrou campo inexistente na resposta de moeda e representação incorreta de interseção primitiva no gerador. Ambos tiveram testes RED→GREEN e foram corrigidos.

Fontes: `packages/contracts/`, `frontend/src/api/`, schemas e rotas de mensagens/grupos do backend, `backend/src/http/{contract-documentation,response-documentation}.ts`, registro Swagger e scripts em `scripts/quality/`.

## Performance

O resumo legado de conversas não inclui a direção da mensagem. Remover as leituras de histórico sem mudar esse contrato quebraria não lidas. Foi corrigido o pico comprovado de concorrência:

| Cenário sintético: 20 conversas diretas | Antes | Depois |
| --- | ---: | ---: |
| Leituras de histórico | 20 | 20 |
| Leituras simultâneas no pico | 20 | 4 |
| Conversas preservadas | 20 | 20 |

A fila pertence a cada carregamento e também limita grupos/sistemas/salas, sem cache compartilhado entre identidades. Falhas parciais, permissões, personagens de outro sistema e não lidas continuam cobertos. O ganho é controlar pressão simultânea; não é redução da quantidade total nem promessa de menor latência individual.

`perf:build` registra totais gzip e aplica orçamentos iniciais de **500.000 bytes JS / 80.000 bytes CSS**. Build final: **434.320 / 65.723 bytes**. Antes: 434.236 / 65.723. São artefatos agregados, não download inicial por rota ou Web Vitals. Os tipos compartilhados não introduzem validators no cliente.

Na homologação remota, nove chamadas autenticadas levaram 305–984ms, média aproximada de 562ms, incluindo rede, identidade e banco. É amostra funcional pequena, sem comparação de carga, percentis confiáveis ou SLA. Não justifica nova infraestrutura.

## CI

Workflow `.github/workflows/quality.yml`: PR, push em main/master e acionamento manual; Node24, permissões de leitura, cancelamento de runs redundantes e limite de 25 minutos. Sem secrets hospedados, Docker ou deploy.

Gates: lockfile, contratos gerados/fronteira cliente, typechecks, suítes completas, migrações, auditoria, build backend, build frontend e homologação Chromium, orçamento de artefatos. Falhas preservam relatório, screenshot e trace por três dias.

Playwright 1.65.2 e esbuild 0.28.2 declarados com versões fixas. Duas dependências transitivas com avisos confirmados foram atualizadas dentro dos intervalos existentes; auditoria final: **zero vulnerabilidades**. Preparação do navegador segue a [documentação oficial do Playwright](https://playwright.dev/docs/ci).

`test:e2e` compila/inicia a aplicação de produção com provider local sintético. Usa arquivos versionáveis e origem localhost consistente com Next, mantendo a verificação de Origin. Esse build sintético não deve ser publicado; o build normal foi restaurado ao final. Instruções em `scripts/quality/README.md`.

**Não houve execução do workflow no GitHub**, pois não houve commit/push. Os **12 testes Playwright** foram descobertos por `--list`; os fluxos de navegador foram executados pela ferramenta de navegação disponível, sem alegar um run do runner Playwright.

## Homologação

**Integração local:** build de produção real, frontend, cookie HttpOnly, API Next/Fastify e SDK de Auth, com provider sintético. Confirmados saída, rota protegida sem sessão, login, recarga com sessão restaurada, dashboard sem erro, perfil e painel de mensagens. O teste respeita o redirecionamento legado de `/messages` e usa o launcher real.

**Layout/fluxo:** privacidade e termos em 360/768/1024/1440/1920px (dez casos); editor nas mesmas cinco larguras (cinco casos). Foco por Enter, ausência de overflow, rascunho, correspondência da prévia e salvamento pelo schema real confirmados. Editor com componentes reais e transporte simulado. Não é comparação pixel a pixel com baseline.

**Staging com Auth real:** **14 verificações aprovadas**, usando duas contas descartáveis: login por senha, rejeição de anônimo/token inválido, perfil próprio, RLS ocultando outro perfil privado, grupo, administração negada ao não dono, mensagens de grupo/diretas e payload malformado. Backend corrente por HTTP inject até Auth/PostgREST/RPC reais. Sem e-mail, dados de produção ou migrações.

Sessões encerradas e fixtures removidas. Conferência final: **0 contas, 0 perfis, 0 grupos e 0 mensagens** das fixtures. Credenciais temporárias apagadas, sem Git ou inclusão neste relatório. A evidência local ignorada não contém tokens no relatório de resultados.

A amostra não certifica todos os fluxos de produção, restauração de backups ou revisão jurídica. Os avisos jurídicos foram preservados; sua validação continua com o responsável jurídico.

## Verificação e reversão

`npm run quality` passou, exit0: **373 testes backend, 535 frontend**, typechecks, 99 tipos, fronteira cliente, verificador **63/66 migrações**, um teste do manifesto, build normal e orçamento. Auditoria e `git diff --check` passaram. Launcher sintético também compilou/iniciou a aplicação antes da inspeção. Servidores e abas temporários encerrados.

Preservadas **111 exclusões staged** anteriores e o ignore do inventário privado, sem leitura. Baselines/plano/ledger em `docs/superpowers/quality-completion-2026-12-05/`. Rollback somente dos diffs desta tarefa: restaurar extração HTTP e depois as cópias iniciais de mensagens/eventos/XP; restaurar schemas pelos baselines; retirar novos helpers, geradores, testes e workflow. Conferir lockfile/exports em conjunto, preservando o pacote de perfil e todas as alterações anteriores. Não usar reset global.
