# Progresso

## Estado atual

- Base do projeto criada (configs, TypeScript estrito, ESLint, migração SQLite).
- Domínio implementado (preço total, opções, transições de status, numeração diária).
- API implementada (auth, estabelecimento, cardápio, mesas/QR, pedidos, pagamentos, público, relatórios/CSV, upload, WebSocket).
- Front implementado (landing, auth, onboarding, painel, editor de cardápio, mesas/QR/impressão, KDS, cardápio público, acompanhamento, relatórios, configurações).
- Ciclo básico fechado (pedido → preparo → entrega → pagamento → fechamento): pedido de balcão/retirada pelo painel, recebimento no balcão (Pix/dinheiro/cartão; integral, metade, valor livre, parcelado 2–12x com 1ª paga na hora), baixa e estorno, recibo com código único e impressão, conta da mesa, relatórios com recebido/a receber e parcelas a vencer, CSV com pago/resto, acompanhamento do cliente com pago/resto. Sem gateway de pagamento online (escopo declarado).
- Migração `002_pagamentos.sql` aplicada pelo migrador próprio (tabela `payments` com índices).
- Vitest: **9 arquivos, 80 testes, 80 passando** (domínio, auth/senha/rate-limit, pedidos/cooldown/status/numeração diária, pagamentos, IDOR, relatórios/CSV, upload, WebSocket real).
- Playwright + axe: **27 testes passando** em execução completa (inclui `e2e/pagamento.spec.ts`: balcão → integral → metade → resto → parcelado 3x → baixa → recibo → conta da mesa → relatórios, com axe em 5 telas e sem erro de console).
- `npm run check` completo: passou (lint + typecheck + format + testes + build). A base (HEAD 48f7786) também passa — ver `docs/revisao.md`.
- `medir_codigo.py`: 99 arquivos de produção, 0 acima de 500 linhas, 0 escapes de tipo, 0 TODO; novos arquivos de `src/web` com no máximo 300 linhas.
- Capturas: `pagamento-1440.png`, `recibo-1440.png`, `conta-mesa-1440.png` geradas e conferidas visualmente; `preview.gif` (412 KB) regenerado.
- Docs e artefatos: README (EN + PT-BR), ESPECIFICACAO, CHANGELOG, LEGAL, LICENSE, Dockerfile, revisão e screenshots reais.

## Pendências conhecidas

- Configurar CI.
- Validar SMTP real em ambiente com credenciais.
- Revalidar contraste de cores (axe roda sem regra `color-contrast`).
- `src/web/pages/OrdersPage.tsx` com 319 linhas (arquivo modificado, não novo; acima das 300 sugeridas para `src/web`).
- Reduzir flakiness dos e2e sob limite rígido de memória (timeouts de login/carregamento).
- Evoluir PWA/offline de dados se necessário.
