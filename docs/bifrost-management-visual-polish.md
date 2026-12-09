# Polida visual dos controles administrativos

Pedido: alinhar o gerenciamento à identidade Bifrost, com prioridade para os botões. Data:08/12/2026.

## Alterações
- Camada system-management-controls.css limitada ao gerenciamento e seus modais.
- Primários em lavanda com texto escuro; secundários discretos com borda; destrutivos em vinho/vermelho.
- Tokens existentes de cor, fonte, raio5px, altura mínima44px e movimento. Hover, foco visível, desabilitados, textos longos e redução de movimento contemplados.
- Classes de intenção em salvar/confirmar/publicar/revogar e confirmações de eventos. Handlers preservados.
- Menu administrativo, widgets de calendário/editor e controles externos preservam seus estilos próprios. Fundo, marca e recursos gráficos existentes mantidos.

## Verificação
- RED: controle administrativo nativo abaixo de44px em360px.
- GREEN: estilos computados em360/768/1440, contraste de texto mínimo4.5:1, foco, desabilitados, redução de movimento, ausência de overflow e preservação dos widgets.
- 18testes funcionais focados passaram.
- Build Next.js e3cenários Chromium na aplicação real passaram, incluindo ações e modais.
- Typecheck frontend e diffcheck passaram na versão final.
- Capturas desktop/celular inspecionadas. Revisão independente somente leitura aprovada sem achados.

## Entrega
Integrar à main local para push manual do usuário. Sem push/deploy, novas dependências, custos, alterações de banco ou novas migrações nesta polida.
