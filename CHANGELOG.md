# Changelog

## [Unreleased]

- Ciclo básico fechado (pedido → preparo → entrega → pagamento → fechamento): registro de recebimento no balcão com Pix, dinheiro, cartão de débito ou crédito; modos integral, metade, valor livre e parcelado de 2 a 12x (1ª parcela paga na hora, demais a vencer com vencimento mensal ajustado ao fim do mês).
- Pagamentos com baixa de parcela pendente, estorno de pagamento pago (recibo mantido e marcado como estornado) e recibo com código único (RCB-000000) e impressão dedicada (`@media print`).
- Conta da mesa: em aberto por mesa (resto a pagar, não o total bruto), modal com os pedidos da mesa e recebimento por pedido; pedido entregue e quitado sai da conta.
- Pedido de balcão/retirada criado pelo painel: origem, cliente opcional, busca de itens do cardápio, quantidade, observação e total ao vivo (total final sempre recalculado no servidor).
- Relatórios do fechamento: métricas "Recebido no período" (caixa) e "A receber" separadas da receita de pedidos, seção "Parcelas a vencer" (até 20, por ordem de vencimento) e CSV com as colunas `pago_centavos` e `resto_centavos`.
- Acompanhamento do cliente mostra a situação do pagamento em leitura ("Pago ✓" / "Falta pagar R$ X" / "Pago R$ Y de R$ Z") — o pagamento segue sendo feito no balcão.
- Novos testes: `tests/payments.test.ts` (domínio de parcelamento, API de pagamentos, baixa, estorno, recibo, IDOR, conta da mesa, relatório e CSV) e `e2e/pagamento.spec.ts` (ciclo completo com axe e sem erro de console).
- Capturas novas: `pagamento-1440.png`, `recibo-1440.png` e `conta-mesa-1440.png`; `preview.gif` regenerado.
- Redesign completo "Azulejo & Feira" (tema claro) e "Azulejo da Noite" (cozinha KDS): paleta turquesa/tangerina/manteiga/goiaba, padrões SVG de azulejo, novo logo monograma C, ícones PWA e OG atualizados.
- Tipografia migrada para `@fontsource-variable/fraunces` (latin + latin-ext) e `@fontsource/nunito` (pesos 500–800) self-hosted.
- Sistema de componentes reutilizáveis em `src/web/ui/` (`Button`, `Field`, `PriceTag`, `Skeleton`, `EmptyState`, `StatusBadge`, `RailNav`, `Icons`) e estilos modulares em `src/web/styles/`.
- Animações funcionais com `prefers-reduced-motion`: assinatura do hero, revelação ao rolar, contadores reais, placas de FAQ que viram, prato voando até a sacola, entrada de pedido na cozinha/painel e barras animadas no relatório.
- Modularização do front-end por assunto (`src/web/features/*`): 0 arquivos acima de 300 linhas em `src/web`.
- Novos testes E2E para sacola animada, `reduced-motion` no cardápio e entrada de pedido na cozinha (26 testes passando com axe AA).
- Padronização de vitrine: README (EN + PT-BR), landing de venda com animação, capturas/GIF e metadados (OG, sitemap, robots).
- API: respostas de erro padronizadas (`error`, `message`, `tip`) e guia `STYLEGUIDE.md`.
- Qualidade: scripts `check`/`format`/`check:*`, Prettier, `.editorconfig`, CI, templates de issue/PR, CONTRIBUTING/SECURITY/CODE_OF_CONDUCT.
- Exemplos executáveis de uso real da API e do WebSocket (`examples/`).
- Refatoração de rotas em módulos por assunto e extração de helpers de visão.

## 0.1.0 - 2026-12-04

- Base do projeto (Node 22, TypeScript, Fastify, SQLite com migrações).
- Domínio: cálculo de total, validação de opções, transições de status e numeração diária.
- API de autenticação, estabelecimento, cardápio, mesas, pedidos, relatórios e upload.
- WebSocket para painel/cozinha e acompanhamento público do pedido.
- Front-end: landing, autenticação, onboarding, painel, editor de cardápio, mesas/QR, KDS, cardápio público e acompanhamento.
- Testes de domínio/integração (Vitest) e fluxo ponta a ponta (Playwright + axe).
