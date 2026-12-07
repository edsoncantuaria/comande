# Decisões

## Produto

- **Comandê (PT-BR, operação pequena).** Foco em lanchonete/padaria/food truck/restaurante pequeno. Sem pagamento, sem delivery, sem iFood, sem fiscal — limites declarados no produto e no README.
- **Um processo só.** Fastify serve API, WebSocket e o front buildado. Deploy simples.

## Arquitetura

| Pasta                | Responsabilidade                                                                       |
| -------------------- | -------------------------------------------------------------------------------------- |
| `src/server/routes/` | Rotas Fastify por assunto (um plugin por domínio: auth, cardápio, pedidos, público...) |
| `src/server/domain/` | Regras puras (preço, transição de status, numeração diária)                            |
| `src/server/lib/`    | Infra de apoio (erros, auth, sessão, mailer, ownership, visão)                         |
| `src/server/db/`     | `node:sqlite` (DatabaseSync), migrações SQL versionadas, seed                          |
| `src/shared/`        | Tipos compartilhados                                                                   |
| `src/web/`           | React + Vite + Tailwind; páginas por tela                                              |
| `migrations/`        | SQL versionado, aplicado em ordem                                                      |
| `tests/`             | Vitest: domínio e integração (`fastify.inject`, WebSocket real)                        |
| `e2e/`               | Playwright + axe (fluxos reais, banco isolado)                                         |
| `examples/`          | Scripts executáveis de uso real da API e do WebSocket                                  |

## Referências de código (inspiração de estrutura, não de identidade)

| Referência (repo)              | O que espelhei                                                                       | Onde no nosso código                                                                                              | Divergência e por quê                                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cloudflare/workers-sdk`       | Scripts `check:lint`, `check:type`, `check:format` e agregado `check`                | `package.json` (`scripts`)                                                                                        | Mantivemos também `lint`/`typecheck`/`format:check` por ergonomia; o `check` agrega na ordem lint → type → format → test → build                                |
| `cloudflare/workers-sdk`       | Formato de erro com código estável + mensagem humana + dica acionável                | `src/server/lib/errors.ts`, `src/server/app.ts`, `STYLEGUIDE.md`                                                  | Não usamos o prefixo/catálogo de erros do Wrangler; o domínio aqui é pequeno e PT-BR, então o código é `snake_case` de negócio (`cooldown`, `item_unavailable`) |
| `cloudflare/workers-sdk`       | `STYLEGUIDE.md` curto e objetivo                                                     | `STYLEGUIDE.md`                                                                                                   | Focado em mensagens de erro da API (pedido do brief) e regras mínimas de código, em vez de um guia de CLI                                                       |
| `fastify/fastify`              | `eslint.config.js` flat config                                                       | `eslint.config.js`                                                                                                | Usamos `typescript-eslint` + `eslint-plugin-react-hooks` porque o projeto é TS + React; Fastify usa `neostandard` (JS puro)                                     |
| `fastify/fastify`              | Testes como cidadão de primeira classe, com injeção real (`inject`) e WebSocket real | `tests/*.test.ts`, `tests/helpers.ts`                                                                             | Usamos Vitest em `tests/` (já consolidado no projeto) em vez de `node --test` em `test/`; o comportamento coberto é o mesmo (rotas via `app.inject`, WS real)   |
| `fastify/fastify`              | Rotas/plugins por assunto, arquivos pequenos                                         | `src/server/routes/public.ts` (agregador) + `public-catalog.ts`/`public-orders.ts`, `menu.ts` + `menu-helpers.ts` | Mantivemos um agregador por domínio para não mudar o registro em `app.ts`                                                                                       |
| `fastify/fastify`              | `examples/` executáveis mostrando uso real                                           | `examples/create-order.mjs`, `examples/listen-kitchen.mjs`                                                        | Exemplos em Node ESM simples (sem dependência extra), alinhados ao produto (pedido por API, cozinha por WebSocket)                                              |
| `fastify/fastify`              | CONTRIBUTING com caminho clone → PR                                                  | `CONTRIBUTING.md`                                                                                                 | Adaptado à stack do Comandê (npm, Playwright, SQLite) e ao idioma PT-BR do produto                                                                              |
| `thor` (referência de vitrine) | Anatomia de README/CONTRIBUTING/SECURITY/CI/templates                                | `README.md`, `README.pt-BR.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.github/`                                      | Conteúdo reescrito para o Comandê; sem nome/marca/visual do Thor                                                                                                |

## Notas de segurança/consistência

- Preço e total calculados no servidor a partir do cardápio.
- Autorização por estabelecimento (dono) em toda rota de painel; rotas públicas só por slug+código de mesa ou token do pedido.
- Rate limit só em rotas sensíveis (credenciais e criação pública de pedido), para não derrubar uma casa inteira atrás de um Wi-Fi compartilhado.
- Erro de API sempre com `error` (código), `message` (humana) e `tip` (ação) quando houver.

## Redesign "Azulejo & Feira" e modularização do front-end (2026-12-07)

Quebra dos arquivos grandes de `src/web/` por assunto (`src/web/ui/`, `src/web/styles/`, `src/web/features/*`) sem alterar contratos de API, WebSocket ou regras de negócio:

| Arquivo                               | Antes | Depois | O que foi extraído                                                                                        |
| ------------------------------------- | ----: | -----: | --------------------------------------------------------------------------------------------------------- |
| `src/web/pages/PublicMenuPage.tsx`    |  1028 |    254 | `features/menu/` (`ItemSheet`, `CartSheet`, `CheckoutSheet`, `BagPanel`, `MenuCard`)                      |
| `src/web/pages/MenuEditorPage.tsx`    |   955 |    252 | `features/editor/` (`CategoryCard`, `ItemEditorModal`, `OptionGroupsEditor`, `editor-types`)              |
| `src/web/pages/LandingPage.tsx`       |   947 |     22 | `features/landing/` (`LandingNav`, `LandingHero`, `LandingDemo`, `LandingSections`, `LandingPlansFaq`)    |
| `src/web/pages/OrdersPage.tsx`        |   552 |    255 | `features/orders/` (`OrderCard`, `order-types`)                                                           |
| `src/web/pages/KdsPage.tsx`           |   545 |    238 | `features/orders/` (`KdsTicket`, `order-types`) + `ui/RailNav`                                            |
| `src/web/styles.css`                  |   531 |     10 | `styles/` (`fonts`, `tokens`, `base`, `buttons`, `surfaces`, `motion`, `landing`, `menu`, `panel`, `kds`) |
| `src/web/pages/SettingsPage.tsx`      |   334 |    158 | `features/settings/AccountSecuritySection.tsx`                                                            |
| `src/web/pages/OrderTrackingPage.tsx` |   323 |    229 | Reaproveitamento de `ui/PriceTag`, `ui/Skeleton`, `ui/Icons`                                              |

Resultado do `medir_codigo.py`: `0` arquivos > 300 linhas em `src/web`, `0` arquivos > 500 linhas no projeto, `0` escapes de tipo, `0` TODO.
