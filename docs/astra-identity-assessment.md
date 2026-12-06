# Identidade visual e Astra — avaliação da seção 4.5

Data: 2026-12-04. Escopo: inventário e proposta, sem gerar imagens, converter ativos ou alterar interface nesta avaliação.

## Decisão posterior do usuário

A Astra foi explicitamente adiada: "vamos ficar sem a astra por enquanto". A proposta de adoção/conversão abaixo não foi aprovada e não deve ser executada. Manter o SVG atual do dashboard e a referência original intactos. O avanço para a seção 5.1 não reabre essa decisão nem autoriza novos assets ou integração da mascote.

## Resultado

Preservar a marca de ponte/runas, as artes de fantasia, a paleta existente, o catálogo de ícones e o loading Bifrost. Há uma imagem local identificada como referência da Astra em protótipos, mas ela ainda não é um asset de produto. Não foi encontrado registro local que a confirme como versão oficial aprovada.

Propor sua adoção explícita em **um único ponto**: substituir a ilustração decorativa do estado vazio de “Meus sistemas”, mantendo textos, CTA e condições atuais. A aprovação deve abranger a imagem identificada abaixo e uma versão leve obtida por redimensionamento técnico local, sem geração por IA ou redesenho.

## Inventário de identidade

| Elemento | Evidência atual | Decisão |
| --- | --- | --- |
| Marca | `shell/bifrost-brand.tsx`: ponte geométrica, runas e identificação RPG | Preservar; não substituir por mascote |
| Favicon | `public/favicon.svg`: mesma linguagem de ponte e paleta | Preservar |
| Ícones | `shell/ui-icon.tsx`: 15 nomes tipados, SVG com traço de 1,5, `currentColor`, ocultação decorativa | Reutilizar; não criar catálogo paralelo |
| Loading | Canvas da cena Bifrost, runas, variantes e preferência de movimento reduzido | Preservar; não inserir Astra em cada carregamento |
| Artes de produto | `bifrost-portal-hero.png` e `images/codex-landscape.png` | Preservar; não substituir fundos neste recorte |
| Referência da Astra | `.superpowers/brainstorm/astra-review/content/astra-chibi-preview.png` | Submeter à adoção explícita para o piloto |
| Protótipos da Astra | Três HTML locais; duas versões referenciam a imagem pelo caminho de protótipo `/files/astra-chibi-preview.png` | Referências de design, não páginas ou caminhos de asset do produto |

Busca por palavras inteiras `Astra`, `mascote`, `mascot` e `chibi` no código/ativos textuais do frontend não encontrou referência explícita de produto. Busca simples por substring produz falsos positivos como “cadastrado”; esses resultados não foram tratados como presença da mascote. Essa pesquisa por nomes não prova ausência de toda ilustração semelhante sem identificação textual.

Os protótipos também contêm arranjos de navegação diferentes. Não copiar sua estrutura, sidebar, textos ou layout para o dashboard atual. O recorte usa somente a personagem, se aprovada, e mantém a navegação horizontal existente.

## Referência inspecionada

Arquivo: `.superpowers/brainstorm/astra-review/content/astra-chibi-preview.png`.

- PNG de **1136 × 1385 px**, **1.450.842 bytes**, com canal alpha.
- SHA-256: `8319bd24dbf9542eab576b6d98767d759acaed7351f2ee6dc041a32837bdbe59`.
- Inspeção visual: personagem chibi de cabelo lilás, capuz e capa roxos, ornamentos dourados/estrelas e livro. A referência é compatível com a direção cromática atual, sem substituir a marca rúnica.

A imagem foi aberta e inspecionada nesta avaliação. Os demais assets foram inventariados por metadados e referências de código, sem nova auditoria visual integral das telas. O arquivo original deve permanecer intacto.

O PNG é grande para uma ilustração pequena. O processador `sharp` já está disponível nas dependências locais; não é necessário instalar ferramenta ou contratar serviço para uma derivação técnica. A avaliação apenas verificou sua disponibilidade, sem executar conversão.

## Uso pontual recomendado

`SystemsSection` já possui um bloco `.worlds-empty` condicionado a:

```tsx
!loading && !error && systems.length === 0
```

O bloco contém uma ilustração SVG decorativa de 64 × 64 px, overline, título, texto e o botão “Criar meu primeiro sistema”. A proposta substitui somente essa ilustração por Astra, com classe própria e presença discreta, aproximadamente 96 px de largura, mantendo sua proporção.

Não acrescentar outro bloco de boas-vindas, duplicar CTA ou inserir mascote em cards de sistemas, erros, skeletons, formulários, mesas ou transições. Não representar Astra como chatbot ou ferramenta com capacidade que o produto não oferece.

### Contrato do piloto proposto

- Derivar `frontend/public/images/astra-guide.webp` do PNG identificado, por redimensionamento/conversão local com `sharp`, **sem geração por IA, redesenho ou mudança de personagem**.
- Gerar largura de 192 px, preservando proporção e alpha, para exibição em aproximadamente 96 px; definir dimensões intrínsecas com base no resultado real, sem distorção. Meta de até 100 KB para a derivação; medir e inspecionar o resultado antes de integrá-lo.
- Usar imagem local decorativa, `alt=""`, com dimensões reservadas e classe específica. Não tornar a imagem foco/controle nem substituir o texto ou o nome acessível do botão.
- Manter os textos, callback `onCreate`, guard de estado vazio, layout de navegação, arte de fundo e regras de permissão. Reservar a presença da mascote ao estado vazio válido, sem aparecer durante erro/carregamento ou quando há sistemas.
- Editar apenas o asset derivado, `systems-section.tsx`, a regra específica em `worlds-dashboard.css`, testes e relatório. Preservar a referência original e demais assets.

O tamanho da ilustração muda intencionalmente em relação ao SVG atual; portanto, verificar espaço ocupado e posição do CTA em mobile/desktop, sem alegar equivalência geométrica integral com a versão anterior.

## Outras oportunidades, sem implementação proposta agora

Tutoriais e orientações contextuais precisam primeiro de fluxos e textos reais; não adicionar decoração sem uma tarefa útil. Carregamentos já possuem identidade e controle de movimento. Boas-vindas para usuários com sistemas não precisam competir com cards e ações. Não há justificativa nesta rodada para espalhar a personagem por esses contextos.

`UiIcon` já oferece semânticas reconhecíveis para ficha, inventário, mensagens, usuários, modalidade e busca. Manter a distinção entre ornamento rúnico e ação funcional. Nenhuma troca de ícone foi demonstrada como necessária neste diagnóstico.

## Proposta para aprovação

| Item exigido pelo plano | Proposta |
| --- | --- |
| Problema | Há referência da Astra apenas em protótipo; falta um uso pontual aprovado e um asset adequado ao tamanho de exibição |
| Evidência | PNG inspecionado de 1,45 MB fora de `public/`; estado vazio existente com ilustração decorativa e CTA |
| Arquivos | PNG original apenas como fonte; novo `public/images/astra-guide.webp`; `dashboard/systems-section.tsx`, `dashboard/worlds-dashboard.css` e teste de estado vazio |
| Causa | Referência visual não foi integrada como asset leve ao produto |
| Solução | Adotar explicitamente esta referência, preparar derivação técnica local sem IA e substituir apenas a ilustração do estado vazio |
| Alternativas | Manter o SVG atual; definir outra imagem antes da integração. Não gerar nova arte ou redesenhar o dashboard nesta rodada |
| Riscos | Adotar imagem diferente da Astra desejada, transferir PNG excessivo, distorcer proporção ou aumentar excessivamente o bloco vazio |
| Dependências | Asset existente, `sharp` local, React/CSS/testes existentes; sem dependência, serviço pago ou imagem remota |
| Verificação | Hash do original intacto; dimensões/alpha/peso do WebP; inspeção da derivação; testes dos estados vazio/loading/erro/com sistemas e callback; typecheck/build e browser mobile/desktop |
| Aceite | Imagem aprovada aparece somente no estado vazio; derivação leve e proporcional; texto, ação, navegação e demais identidades preservados |

## Verificação da avaliação e limites

Comando executado:

```text
npm test --workspace @rpg/frontend -- test/dashboard-worlds-render.test.ts test/dashboard-carousel-render.test.ts test/app-header-render.test.ts test/loading-skeleton.test.ts test/bifrost-loading.test.ts test/bifrost-loading-scene.test.ts
```

Resultado: **6 arquivos e 33 testes aprovados**, saída 0. Verificam a identidade e os estados existentes; não validam a integração proposta de uma imagem que ainda não foi produzida. Não houve build ou navegador nesta avaliação.

Inventário e hashes de fontes/ativos relevantes estão em `docs/superpowers/astra-assessment-2026-12-04/`, área ignorada. `git diff --check` e `git diff --cached --check` aprovados. Nenhum asset foi convertido, gerado ou incluído em `public/`; nenhum código/CSS, dependência, API, Auth, banco ou infraestrutura foi alterado. Sem deploy, commit ou push. Os trabalhos anteriores e as 111 remoções staged permanecem; o inventário privado não foi lido.

Reversão desta avaliação: remover apenas o relatório e o inventário local correspondente, se desejado. O plano mestre exige aprovação antes de implementar. A aprovação solicitada inclui a adoção desta imagem para o piloto e sua conversão técnica local sem IA; não equivale a autorizar outros usos ou novas artes.
