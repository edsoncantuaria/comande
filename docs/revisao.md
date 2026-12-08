# Revisão

## Rodada 2026-12-08 — ciclo básico: pagamento e fechamento

### Números reais (verificados nesta máquina, nesta rodada)

- `npm test` (Vitest): **9 arquivos, 80 testes, 80 passaram** (base tinha 8 arquivos / 73; `tests/payments.test.ts` soma 7 — domínio de parcelamento, API integral/metade/valor/parcelado, excesso recusado, pedido cancelado recusado, baixa, estorno, recibo, IDOR, conta da mesa, relatório recebido/a receber e CSV com as colunas novas).
- `npm run test:e2e` COMPLETO (Playwright + axe, canal chrome): **27 testes, 27 passaram** (1,1 min), incluindo `e2e/pagamento.spec.ts` (ciclo balcão → integral → metade → resto → parcelado 3x → baixa da 2ª parcela → recibo → conta da mesa → relatórios) com `runAxe` em 5 telas (CounterOrderSheet, PaymentSheet, ReceiptModal, TableAccountModal, ReportsPage), sem overflow horizontal em 1440/390 e sem erro de console.
- `npm run check` completo: **passou** (lint + typecheck 3 tsconfigs + Prettier + testes + build Vite/tsc). Na primeira execução falhou só `check:format` em `scripts/screenshots.ts` (arquivo editado nesta rodada sem passar pelo Prettier); corrigido com `prettier --write`.
- Check da BASE (afirmado como falho pela rodada anterior): **NÃO reproduz**. Verifiquei em worktree temporário no HEAD 48f7786: `npm run check` inteiro passou (8 arquivos / 73 testes). A falha que a rodada anterior viu era a formatação do `scripts/screenshots.ts` introduzida pela própria edição da rodada — não era pré-existente.
- `npm run screenshots`: completou sem erro; `pagamento-1440.png` (497 KB), `recibo-1440.png` (420 KB) e `conta-mesa-1440.png` (607 KB) regeneradas e **conferidas visualmente** nesta rodada (sem `lorem ipsum`/`undefined`/`NaN`/`[object Object]`, identidade "Azulejo & Feira" preservada); `docs/assets/preview.gif` regenerado (412 KB). O script guarda contra texto inválido.
- `medir_codigo.py`: 99 arquivos de produção, **0 acima de 500 linhas** (maior: `src/server/routes/orders.ts`, 425 — arquivo existente, antes 393), **0 escapes de tipo**, **0 TODO/FIXME**, 8 ocorrências de `console.log` (todas pré-existentes/intencionais: 6 no script de capturas, 1 no boot do servidor, 1 no transporte de e-mail em modo log). Novos arquivos de `src/web` respeitam 300 linhas (`PaymentSheet.tsx` exatamente 300); `OrdersPage.tsx` (modificado, não novo) ficou com 319.

### O que foi revisado no diff (com olhar crítico)

- Pagamento: regras no servidor em transação (recusa cancelado, recusa acima do restante, `metade` = metade arredondada do restante, parcelado 2–12x com resto de centavos na última parcela e vencimento mensal com clamp de fim de mês — 31/01 → 28/02, ano bissexto coberto), baixa só de pendente, estorno só de pago mantendo recibo, `receipt_code` único (`RCB-` + id 6 dígitos), resumo total/pago/resto sempre recalculado no servidor.
- Autorização: rotas de pagamento escopadas ao estabelecimento (`ownOrder` por `establishment_id`, `ownPayment` por pedido); IDOR coberto por teste (GET/POST/conta de outro dono → 404). Eventos WebSocket seguem o padrão do `PATCH /status` (painel + socket do pedido).
- Conta da mesa: conta = pedidos não cancelados exceto entregue e quitado; `openTotalCents` da lista de mesas é o resto a pagar (não o total bruto) — como especificado.
- Relatórios: receita (pedidos) separada de recebido (caixa, por data de pagamento com fuso) e a receber; `pendingInstallments` limitado a 20 ordenado por vencimento; CSV com `pago_centavos`/`resto_centavos` (resto zerado em cancelado). Teste existente do CSV atualizado.
- Migração: `migrations/002_pagamentos.sql` registrada pelo migrador (tabela `migrations`), aplicada uma vez em banco existente; índices em `order_id`, `(status, due_date)` e `paid_at`.
- Sem alteração de identidade visual (turquesa `#0B6166` mantido), sem `any`, sem emoji, confirmações em modal acessível.

### Limites desta rodada

- Revisão visual das capturas feita pela ferramenta (leitura das imagens), não por humano.
- `OrdersPage.tsx` (319 linhas) e `orders.ts` (425) ficaram acima de 300 por serem arquivos existentes ampliados; dividir era refactor fora do escopo.
- SMTP real e CI seguem pendentes (como nas rodadas anteriores).

### Rubrica desta rodada (honesta)

| Critério                                      |         Nota | Evidência                                                                                         |
| --------------------------------------------- | -----------: | ------------------------------------------------------------------------------------------------- |
| Produto utilizável de ponta a ponta           |          2.0 | ciclo pedido→pagamento→fechamento completo, coberto por testes e e2e                              |
| UI/UX conferida em captura (estados/tamanhos) |          1.7 | 3 capturas novas conferidas visualmente; demais por script                                        |
| Validações e testes (negativos/borda)         |          1.9 | 80 Vitest + 27 e2e (axe em 5 telas de pagamento); regras de pagamento no servidor                 |
| README + capturas + GIF no padrão             |          2.0 | README EN/PT-BR com pagamento/fechamento, capturas e GIF atualizados                              |
| Código limpo e gates                          |          0.9 | `check` verde, 0 >500, 0 `any`, 0 TODO; `OrdersPage.tsx` 319 linhas em `src/web` (arquivo antigo) |
| Documentação honesta de escopo                |          1.0 | gateway online declarado como fora do escopo em README/ESPECIFICAÇÃO                              |
| **Total**                                     | **9.5 / 10** | penalidade principal: inspeção visual humana completa das capturas                                |

---

## Rodada 2026-12-06 — padronização e acabamento comercial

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
