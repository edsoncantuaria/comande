# Changelog

## [Unreleased]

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
