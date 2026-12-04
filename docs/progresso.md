# Progresso

## Estado atual

- Base do projeto criada (configs, TypeScript estrito, ESLint, migração SQLite).
- Domínio implementado (preço total, opções, transições de status, numeração diária).
- API implementada (auth, estabelecimento, cardápio, mesas/QR, pedidos, público, relatórios/CSV, upload, WebSocket).
- Front implementado (landing, auth, onboarding, painel, editor de cardápio, mesas/QR/impressão, KDS, cardápio público, acompanhamento, relatórios, configurações).
- Endurecimento desta rodada: rate limit tratado corretamente no handler de erro (antes retornava 500 no estouro), service worker restrito a casco/ativos estáticos (sem cache de respostas por URL autenticada), cardápio público oculta itens indisponíveis, impressão de QRs sem overflow horizontal em 360 px.
- Vitest: **8 arquivos, 72 testes, 72 passando** (domínio, auth/senha/rate-limit, pedidos/cooldown/status/numeração diária, IDOR, relatórios/CSV, upload, WebSocket real).
- Playwright + axe: **21 testes** cobrindo acessibilidade (serious/critical) e overflow em 1440/768/360 (KDS também 1920), fluxos críticos e KDS (som, urgência por relógio, reconexão). Execução completa final: 18/21 passaram direto e 3 falharam por timeout transitório de login sob cgroup de 2 GB; rerun isolado dos 3: 3/3 passaram.
- Docs e artefatos: README, LEGAL, CHANGELOG, LICENSE, Dockerfile, revisão e screenshots reais.

## Pendências conhecidas

- Configurar CI.
- Validar SMTP real em ambiente com credenciais.
- Revalidar contraste de cores (axe roda sem regra `color-contrast`).
- Reduzir flakiness dos e2e sob limite rígido de memória (timeouts de login/carregamento).
- Evoluir PWA/offline de dados se necessário.
