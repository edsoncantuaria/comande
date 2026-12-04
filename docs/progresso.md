# Progresso

## Estado atual

- Base do projeto criada (configs, TypeScript estrito, ESLint, migração SQLite).
- Domínio implementado (preço total, opções, transições de status, numeração diária).
- API implementada (auth, estabelecimento, cardápio, mesas/QR, pedidos, público, relatórios/CSV, upload, WebSocket).
- Front implementado (landing, auth, onboarding, painel, editor de cardápio, mesas/QR/impressão, KDS, cardápio público, acompanhamento, relatórios, configurações).
- Correções aplicadas: coluna de timestamp de status no banco, validação de nome no teste de integração, transação aninhada no seed, acessibilidade do toast e do cardápio público.
- Vitest: 15/15 passando.
- Playwright + axe: 3/3 passando.
- Docs e artefatos: README, LEGAL, CHANGELOG, LICENSE, Dockerfile, revisão e screenshots reais.

## Pendências conhecidas

- Configurar CI.
- Revisar acessibilidade com varredura axe mais ampla em todas as telas.
- Validar SMTP real em ambiente com credenciais.
- Evoluir PWA/offline se necessário.
