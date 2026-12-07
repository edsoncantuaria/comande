# Revisão

Data: 2026-12-06 (rodada de padronização e acabamento comercial)

## Números reais (verificados nesta máquina)

Comandos rodados com limite de memória (`systemd-run --user --scope -p MemoryMax=2G -p MemorySwapMax=0 ...`), um por vez:

- `npm run typecheck`: passou (tsconfig web, server e tests).
- `npm run lint`: passou.
- `npm run format:check`: passou (Prettier).
- `npm test` (Vitest, `--pool=forks`): **8 arquivos, 73 testes, 73 passaram**.
- `npm run build`: passou (Vite + tsc server).
- `npm run check` (lint + typecheck + format:check + test + build): passou completo no fim.
- `npm run test:e2e` (Playwright + axe, canal chrome): **21 testes, 21 passaram** (inclui axe serious/critical com `color-contrast` ativo, 1440/768/360, KDS 1920).
- `e2e/landing.spec.ts` (adicionado): **2 testes, 2 passaram** (SEO/links/assinatura; reduced-motion desliga animação e estado observável `data-animated="false"`).
- `npm run screenshots`: gerou `docs/screenshots/hero.png`, `docs/screenshots/og.png` (1280x640), `docs/assets/preview.gif` (274 KB) e capturas por superfície (`landing-1440/768/360`, `login-1440`, `criar-conta-1440`, `painel-pedidos-1440`, `editor-cardapio-1440`, `mesas-qr-1440`, `relatorios-1440`, `configuracoes-1440`, `kds-1920`, `cardapio-cliente-360`).

## O que foi coberto

- **Erros de API padronizados** (`error`, `message`, `tip`) no handler e helpers (`src/server/lib/errors.ts`, `src/server/app.ts`), com `STYLEGUIDE.md`.
- **Rotas por assunto**: público separado em `public-catalog.ts` + `public-orders.ts` (agregador `public.ts`); cardápio com helpers extraídos (`menu-helpers.ts`); sem mudança de contrato.
- **Landing de venda** (`src/web/pages/LandingPage.tsx`): problema/solução, demonstração real, recursos com prova, "o que não faz", planos honestos (sem preço inventado) com CTA para `https://edsondev.com.br`, FAQ, SEO (meta/OG/canonical/twitter), `robots.txt`, `sitemap.xml`, manifest.
- **Animação com função**: assinatura do hero (bilhete que desliza para a cozinha) + reveal ao rolar + contadores com números reais do repositório. Respeita `prefers-reduced-motion` (sem animação; estado `data-animated="false"`). Sem biblioteca de animação.
- **Validações ("What it validates")** cobertas por testes existentes/confirmados: preço calculado no servidor, opções mín/máx, mesa/código, cooldown por mesa, casa fechada, item indisponível, upload (assinatura/tamanho), senha forte, e-mail, autorização por dono (IDOR), rate limit em rotas sensíveis.
- **Padrão de vitrine**: README EN + README.pt-BR, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, CHANGELOG, `.editorconfig`, Prettier, scripts `check:lint/check:type/check:format/check/format/format:check/test:e2e/screenshots`, CI (`.github/workflows/ci.yml`), templates de issue/PR, `docs/decisions.md`, `examples/` executáveis.

## Não testado / limites

- SMTP real não validado (fluxo coberto por transporte de log/arquivo nos testes).
- Capturas foram geradas pelo script com guarda contra `lorem ipsum/undefined/NaN/[object Object]`, mas **não houve revisão visual humana** das PNGs nesta execução (o ambiente não exibe imagens).
- `PublicMenuPage.tsx` continua acima de 300 linhas (arquivo legado grande, formatado pelo Prettier); refatoração maior de UI foi evitada para não quebrar fluxo. Rotas do servidor foram divididas.
- O teste e2e de acessibilidade da landing usa axe serious/critical (inclui contraste); sem overflow horizontal em 360/768/1440.
- PWA básica (casco/ativos estáticos), sem offline de dados.

## Rubrica (honesta)

| Critério                                      |         Nota | Evidência                                                                  |
| --------------------------------------------- | -----------: | -------------------------------------------------------------------------- |
| Produto utilizável de ponta a ponta           |          2.0 | build+test+e2e passando; fluxo QR→pedido→cozinha coberto                   |
| UI/UX conferida em captura (estados/tamanhos) |          1.5 | capturas geradas por script; sem inspeção visual humana dos PNGs           |
| Validações e testes (negativos/borda)         |          1.8 | 73 Vitest + 21 e2e + 2 landing; tabela "What it validates" ligada a testes |
| README + capturas + GIF no padrão             |          2.0 | README EN/PT-BR, hero/og/gif/screenshots gerados                           |
| Código limpo e gates                          |          0.9 | `check` verde, CI+configs+docs; `PublicMenuPage.tsx` ainda >300 linhas     |
| Landing única com animação e teste            |          1.0 | assinatura+reveal+contadores, reduced-motion testado, SEO presente         |
| **Total**                                     | **9.2 / 10** | penalidades potenciais: revisão visual humana pendente das capturas        |

## Comandos de referência

```bash
npm run check
npm run test:e2e
npm run screenshots
```
