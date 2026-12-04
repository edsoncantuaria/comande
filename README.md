# Comandê

SaaS brasileiro (PT-BR) para lanchonete, padaria, food truck e restaurante pequeno. O cliente lê o QR da mesa, vê o cardápio no celular e faz o pedido; o pedido aparece ao vivo na tela da cozinha e no painel do balcão; o cliente acompanha o status.

O nome vem de "comanda".

## O que o Comandê faz

- Cardápio digital por QR da mesa (com código secreto por mesa).
- Pedido do cliente no celular (mesa), balcão e retirada.
- Painel de pedidos ao vivo (WebSocket).
- Tela de cozinha (KDS) em modo escuro, com urgência por tempo e aviso sonoro opcional.
- Acompanhamento do pedido pelo cliente em tempo real.
- Editor de cardápio (categorias, itens, fotos, tags, opções com acréscimo).
- Mesas com QR para impressão.
- Relatório por período e exportação CSV.
- Conta do dono com cadastro, login, recuperação de senha por e-mail, alteração de senha e exclusão de conta.

## O que o Comandê não faz

- Não processa pagamento.
- Não faz delivery.
- Não integra com iFood.
- Não emite nota fiscal.

## Requisitos

- Node.js 22+
- npm

## Como rodar

```bash
npm install
npm run build
npm start
```

O servidor sobe em `http://127.0.0.1:3000` (ou na porta definida em `PORT`).

Para desenvolvimento:

```bash
npm run dev
```

## Variáveis de ambiente

- `PORT` (padrão: `3000`)
- `COMANDE_DB_PATH` (padrão: `data/comande.sqlite`)
- `COMANDE_BASE_URL` (padrão: `http://127.0.0.1:3000`)
- `COMANDE_SESSION_SECRET` (obrigatório em produção)
- `COMANDE_RATE_LIMIT` (padrão: `120` requisições/min por IP)
- `COMANDE_MAIL_MODE` (`log` para desenvolvimento; configure SMTP em produção)
- `COMANDE_SMTP_HOST`, `COMANDE_SMTP_PORT`, `COMANDE_SMTP_USER`, `COMANDE_SMTP_PASS`, `COMANDE_SMTP_FROM` (SMTP)
- `COMANDE_ORDER_COOLDOWN_SECONDS` (padrão: `20`)
- `COMANDE_SEED` (`1` para carregar dados de demonstração)
- `COMANDE_RESET_DB` (`1` apaga o banco antes de subir; uso local/teste)

## Demonstração local

Com `COMANDE_SEED=1`, o servidor cria uma casa de exemplo ("Cantina do Largo") com cardápio fictício sem fotos. O usuário de demonstração fica apenas no seed/README:

- e-mail: `demo@comande.local`
- senha: `comande123`

## Testes

```bash
npm run typecheck
npm run lint
npm test
npm run e2e
```

O e2e usa Playwright com canal `chrome`.

## Estrutura

- `src/server` — API Fastify, WebSocket, banco SQLite e regras de negócio
- `src/web` — front React + Vite
- `migrations` — migrações SQL versionadas
- `tests` — testes de domínio e integração (Vitest)
- `e2e` — testes ponta a ponta (Playwright)

## Licença

MIT. Veja [LICENSE](LICENSE).
