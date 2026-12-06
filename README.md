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

## Run as a demo (Docker)

Production image, port 3000, SQLite and uploads in a volume at `/data`:

```sh
docker build -t edsondev-demo-comande .
docker run -d --name edsondev-demo-comande -p 3000:3000 \
  -e COMANDE_BASE_URL=https://comande.edsondev.com.br -e COMANDE_TRUST_PROXY=1 \
  -e DEMO_RESET_HOURS=6 -m 192m -v comande_data:/data edsondev-demo-comande
```

On the first boot the entrypoint generates a random session secret persisted in the volume
(`/data/session_secret.txt`, never committed), serves on `0.0.0.0:3000`, seeds the demo house (`COMANDE_SEED=1`)
and keeps e-mail in `log` mode — nothing external is contacted. Every `DEMO_RESET_HOURS` hours (default 6;
`0` disables it) the app process restarts with a fresh database (`COMANDE_RESET_DB=1` recreates the SQLite with
migrations + seed); the container stays up and each restart is logged to stdout. Health check: `GET /api/health`
(also used by the Docker `HEALTHCHECK`).

Demo credential: `demo@comande.local` / `comande123`.
```

## What it validates

| Rule | Covered by |
| --- | --- |
| The total is computed on the server with options and quantity; the client cannot tamper with a price | `tests/api-orders.test.ts`, `tests/domain.test.ts` |
| Required option groups, single-choice exactly one, multiple-choice min and max, duplicates and foreign options are rejected | `tests/domain-extra.test.ts`, `tests/api-orders.test.ts` |
| Quantity must be between 1 and 99; an order without items is refused | `tests/domain-extra.test.ts`, `tests/domain.test.ts` |
| Order status flow new, preparing, ready, delivered; cancelling needs a reason; skipping or going back is refused | `tests/domain-extra.test.ts`, `tests/api-orders.test.ts` |
| A closed venue, an unavailable item and a wrong table code refuse the order; a per-table cooldown stops abuse | `tests/api-orders.test.ts` |
| Daily order numbering restarts on the next day, by time zone | `tests/domain.test.ts`, `tests/api-orders.test.ts` |
| No cross-venue access to categories, items, tables, orders and reports (IDOR) | `tests/api-idor.test.ts` |
| Photo upload checks signature and size (1 MB); a fake image extension is rejected | `tests/ws-and-upload.test.ts`, `tests/api-reports-upload-ws.test.ts` |
| Live updates: a panel never receives another venue's events; an order socket only receives its own order | `tests/api-reports-upload-ws.test.ts` |
| Password reset (expiry, reuse, no email enumeration), password change invalidates other sessions, account deletion | `tests/integration.test.ts`, `tests/api-hardening.test.ts` |
| Login and register rate limit, without throttling ordinary menu traffic from a shared Wi-Fi IP | `tests/api-hardening.test.ts` |
| Reports: totals, average ticket, best sellers and time to ready checked by hand; CSV with BOM and escaping | `tests/api-reports-upload-ws.test.ts` |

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
