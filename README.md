<a id="readme-top"></a>

<div align="center">

<img src="./src/web/public/logo.svg" alt="Comandê" width="160">

# Comandê

**The paper order ticket, turned into a screen.**

QR menu and live orders for small restaurants, cafés and food trucks. Customers order from their phone; the kitchen sees it in real time.

[Quickstart](#quickstart) · [What it is](#what-it-is) · [How to test](#how-to-test) · [License](#license)

**Language:** [English](README.md) · [Português (BR)](README.pt-BR.md)

</div>

> [!IMPORTANT]
> Local-first demo. No payments, no delivery, no iFood integration. Comandê organizes orders (table/counter/pickup) and live status — it does not process charges or issue invoices.

<div align="center">
  <img src="./docs/assets/preview.gif" alt="Comandê flow: customer places an order from the phone and the kitchen receives it live" width="760">
</div>

## What it is

Comandê is a single-process Node.js web app for small food businesses. The owner manages the menu and tables (QR codes), customers order from their phone, and the kitchen/counter panel receives orders live over WebSocket. The UI is in Brazilian Portuguese (PT-BR).

## What it is not

- No payment processing.
- No delivery.
- No iFood integration.
- No tax/invoice calculation.

## Quickstart

Requirements: Node.js 22+ and npm.

```bash
npm install
npm run build
COMANDE_SEED=1 npm start
```

Expected output:

```text
Comandê rodando em http://127.0.0.1:3000
```

Open `http://127.0.0.1:3000`. Demo account (seed/README only, never shown in the UI):

| Field    | Value                |
| -------- | -------------------- |
| Email    | `demo@comande.local` |
| Password | `comande123`         |

Health check:

```bash
curl -s http://127.0.0.1:3000/api/health
# {"ok":true}
```

## How to test

The CI runs the same command:

```bash
npm run check
```

Individual steps: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:e2e`.

## Docs

- Full product/validation details (PT-BR): [README.pt-BR.md](README.pt-BR.md)
- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md)
- Security: [SECURITY.md](SECURITY.md)
- Decisions: [docs/decisions.md](docs/decisions.md)

## License

MIT. See [LICENSE](LICENSE).
