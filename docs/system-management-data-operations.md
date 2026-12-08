# Fase 5 — Operações de dados e propriedade

Status: plano operacional. Não há endpoint de exportação/restauração, agendamento, serviço novo ou dump remoto executado nesta fase.

## Escopo e autorização

O Owner controla o conteúdo do seu sistema; Admin pode inspecionar administração conforme as permissões existentes, mas não assumir propriedade. Exportar dados de outros sistemas, credenciais de infraestrutura ou dados privados de outras contas exige autorização específica. Operações de infraestrutura cabem ao operador autorizado, em ambiente isolado.

Separar quatro ações: desativar preserva dados e impede jogo; reativar libera o jogo sem pagamentos retroativos; transferência muda titular somente após aceite; exclusão é permanente e mantém nome digitado e confirmação por e-mail no mesmo navegador.

## Exportação lógica futura por sistema

Antes de implementar, definir contrato versionado e whitelist por tabela, coluna e vínculo ao game_system_id. A identidade do sistema e a versão do esquema devem acompanhar o pacote. Não tratar um arquivo parcial como backup completo.

Manifesto JSON proposto: format_version, schema_version, source_system_id, exported_at UTC, autorização/ator, tabelas e contagens, arquivos e SHA-256, referências de mídia, exclusões e limitações. Calcular hash dos bytes exatos e verificar todas as contagens e referências antes de aceitar o pacote.

Incluir somente configurações públicas/administrativas autorizadas, módulos, conteúdo do sistema, definições publicadas, localidades e regras. Personagens, inventários, saldos, ledgers e históricos exigem um escopo explícito consistente: exportar todos os vínculos necessários ou declarar que a exportação não permite restaurar o estado de jogo. Conversas e material privado não entram por conveniência.

Excluir auth.users, sessões, JWT, refresh tokens, MFA, senhas e hashes, chaves de API, convites secretos e dados privados de contas/terceiros. Convites nominais e pedidos devem ser omitidos ou redigidos conforme finalidade e autorização. Nenhum segredo pode aparecer em logs ou manifesto.

Mídia é um conjunto separado: manifesto de objetos autorizados, tamanho, tipo e checksum; nunca URLs temporárias contendo tokens. Copiar apenas os objetos no escopo permitido e verificar ausência de referências externas privadas. Guardar pacote e mídia em armazenamento local restrito e criptografado disponível ao operador, sem provisionar serviço pago.

## Backup técnico manual

Backup de infraestrutura não é exportação de um Owner. Um operador autorizado pode ensaiar pg_dump custom-format de uma base descartável local, incluindo esquema, dados e dependências necessárias. Credenciais devem vir de canal seguro, sem linha de comando compartilhada ou logs. Conferir versão das ferramentas, extensões, funções, RLS, grants e armazenamento de mídia separado. Nunca executar em produção nesta fase.

Registrar versão do PostgreSQL/esquema, data UTC, tamanho, SHA-256 e resultado de verificação do catálogo. Definir retenção e exclusão manual dos arquivos com o responsável antes do primeiro backup real. Nenhum cron ou garantia de recuperação foi criado; sem contratação ou excedentes automáticos.

## Restauração: ensaio isolado obrigatório

1. Autorizar finalidade, destino vazio e responsável. Verificar que o destino não é produção nem base compartilhada. Preservar uma cópia do estado anterior quando houver qualquer dado necessário.
2. Conferir manifesto, checksums, versões, contagens e vínculos. Rejeitar pacote desconhecido, incompleto ou incompatível. Validar mídia separadamente.
3. Restaurar somente em PostgreSQL descartável com saída externa bloqueada e sem autenticação real. Não importar usuários/segredos de produção para o ensaio.
4. Restaurar estado consistente, sem chamar RPCs de compra, claim diário, XP, trocas ou finalização de eventos. Reexecutar essas operações duplicaria efeitos financeiros. Não fazer merge arbitrário de ledgers nem remapear identidades sem projeto específico.
5. Conferir FKs, um Owner por sistema, status/sanções, quantidades, saldos, XP, estoque, unicidade dos grants/claims, acesso e módulos. Executar testes de RLS e atomicidade e verificar que módulos desativados continuam sem operar.
6. Comparar contagens e invariantes antes/depois; emitir relatório e eliminar apenas o destino descartável autorizado após revisão. Restaurar produção exigiria outro plano, janela e aprovação explícita; não é parte desta entrega.

## Transferência implementada

Configurações mostram candidatos ativos e pedido pendente. Somente o titular solicita/cancela; reusa a confirmação por e-mail e a tela de conta. O destinatário aceita com e-mail recente, e a função revalida titular, conta ativa e membership ativa elegível após bloquear o sistema. Admin não recebe atalho de tomada de posse. Pedido não muda propriedade; aceite atômico promove destino e reduz titular anterior a User. Mudanças administrativas são auditadas sem copiar segredos.

## Critérios para implementação futura

Contrato de exportação aprovado; testes de isolamento entre sistemas; pacote versionado e verificável; mídia verificada; ensaio de restauração íntegro sem duplicar ledgers; política de acesso/retenção; autorização concreta antes de qualquer operação real. Ausência de um desses critérios impede prometer recuperação completa.

## Ensaio executado em08/12/2026

Por decisão do usuário, somente o esquema public/private foi copiado, criptografado com DPAPI CurrentUser+gzip e recuperado em PostgreSQL local descartável:51tabelas,133funções comparadas literalmente e67políticas, sem registros. Checksum e round-trip passaram. Não é backup de dados nem recuperação integral; Auth/Storage reais e arquivos de mídia não foram exportados. Produção não foi alterada. Detalhes no relatório system-management-phase-5-followup-delivery.md.
