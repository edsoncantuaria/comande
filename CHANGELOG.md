# Changelog

## [Unreleased]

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
