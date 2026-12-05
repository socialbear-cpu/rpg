# @rpg/contracts

Contratos internos por domínio, sem dependência de Fastify, Supabase, ambiente ou código de servidor. Além do perfil próprio, os schemas dos 13 domínios existentes e os contratos de mensagens/grupos são compartilhados pelo backend.

## HTTP e documentação

Os tipos de transporte dos módulos da API frontend estão em `src/http/`, acessíveis por `@rpg/contracts/http/<domínio>`. Eles preservam campos opcionais legados e diferenças entre HTTP, entrada normalizada e retorno de RPC. Mensagens, eventos e XP reutilizam os tipos inferidos dos schemas quando o formato coincide. Consumidores frontend importam somente tipos; as fachadas antigas continuam exportando os nomes públicos.

`npm run contracts:generate` gera `src/http-schemas.ts` a partir desses tipos com o compilador TypeScript instalado. `npm run contracts:check` detecta divergência entre fonte e artefato. O gerador falha em tipos recursivos/não suportados, sem inventar um schema genérico para esses casos. Constraints de domínio e normalização continuam nos schemas Zod; o gerador não tenta inferir regras de negócio de tipos estruturais.

O backend usa os contratos HTTP na documentação OpenAPI, após os transforms específicos das rotas. Isso não instala serializers nem validação global de respostas no navegador. Os testes verificam cobertura das respostas de sucesso, entradas estritas, formatos e compatibilidade dos exports.

## Perfil

```ts
// Backend: validação antes de usar os dados.
import { profilePatchSchema } from '@rpg/contracts/profile';
import type { ProfilePatch } from '@rpg/contracts/profile';

// Frontend: apenas tipos, sem carregar o schema em runtime.
import type { Profile, ProfilePatchInput } from '@rpg/contracts/profile';
```

`ProfilePatchInput` descreve o payload antes do parse; `ProfilePatch` descreve a saída normalizada. O schema mantém strictness, limites, trim, lowercase de username, HTTPS e regras entre campos. `profileResponseSchema` é o JSON Schema de serialização/documentação existente; o piloto não adiciona validação de resposta no navegador.

## Build

Na raiz: `npm ci` e `npm run build --workspace @rpg/contracts`. Os exports públicos resolvem somente `dist/*.js` e `dist/*.d.ts`; `dist` é gerado e ignorado pelo Git.

Os scripts npm de dev, test, typecheck e build de backend/frontend compilam este pacote antes de usá-lo. Após editar o contrato durante um servidor de desenvolvimento já aberto, execute novamente o build do pacote ou reinicie `npm run dev`; não há watcher adicional neste piloto. Para execução direta do backend compilado, rode seu build antes de `npm start`.

Zod 4.6.7 e TypeScript 5.9.3 usam as mesmas versões já presentes no repositório. O pacote é privado e não é publicado. Tipos/exports legados continuam disponíveis na fachada frontend e no módulo de schema backend.
