# Changelog

## [Unreleased]

### Rebranding: Comandê → Azrik

- **Nome de marca:** Comandê foi rebrandado para Azrik em toda a superfície (UI, landing, títulos, metadados/OG, manifest, READMEs, documentação).
- **Logo e favicon:** SVG regenerados com o monograma "A" geométrico, mantendo as cores do trio (teal #0B6166, amarelo #FFD659, vinho #7D152B).
- **package.json:** Nome do pacote alterado de `comande` para `azrik`.
- **Variáveis de ambiente:** Novas variáveis `AZRIK_*` adicionadas (AZRIK*DB_PATH, AZRIK_BASE_URL, AZRIK_SESSION_SECRET, etc.) com fallback para `COMANDE*\*` para migração retroativa.
- **Cookie de sessão:** Renomeado de `comande_session` para `azrik_session` (migração automática via fallback).
- **Service Worker cache:** Atualizado de `comande-v2` para `azrik-v2`.
- **Seed/demo:** Credenciais atualizadas (demo@azrik.local / azrik123).
- **URLs do GitHub:** Apontando para `edson-cantuaria/azrik`.
- **Trio semântico de cores:** Status de pedidos (novo/preparando/pronto) agora usam teal, amarelo e vinho em vez de tangerina/butter/night-ok.
- **Identificadores internos mantidos:** Nome do banco (`comande.sqlite`), variáveis de ambiente `COMANDE_*` (fallback), estrutura de tabelas e chaves de storage — documentados como pendência de migração no README.

## 0.1.0 - 2026-12-04

- Base do projeto (Node 22, TypeScript, Fastify, SQLite com migrações).
- Domínio: cálculo de total, validação de opções, transições de status e numeração diária.
- API de autenticação, estabelecimento, cardápio, mesas, pedidos, relatórios e upload.
- WebSocket para painel/cozinha e acompanhamento público do pedido.
- Front-end: landing, autenticação, onboarding, painel, editor de cardápio, mesas/QR, KDS, cardápio público e acompanhamento.
- Testes de domínio/integração (Vitest) e fluxo ponta a ponta (Playwright + axe).
