import type { FastifyInstance } from "fastify";
import { requireEstablishment } from "../lib/ownership.js";
import { badRequest } from "../lib/errors.js";

function parseDate(s: string | undefined): string | null {
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  return s;
}

function csvEscape(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[;"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function registerReportRoutes(app: FastifyInstance): void {
  const db = app.deps.db;

  app.get("/api/reports/summary", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const q = req.query as { from?: string; to?: string };
    const from = parseDate(q.from);
    const to = parseDate(q.to);
    if (!from || !to) throw badRequest("Informe o período (de/até) no formato AAAA-MM-DD.");
    if (from > to) throw badRequest("Período inválido.");

    const orders = db
      .prepare(
        `SELECT * FROM orders WHERE establishment_id = ? AND day_key >= ? AND day_key <= ? ORDER BY created_at ASC`,
      )
      .all(establishmentId, from, to) as Array<Record<string, unknown>>;

    const valid = orders.filter((o) => o.status !== "cancelado");
    const totalOrders = valid.length;
    const revenueCents = valid.reduce((s, o) => s + Number(o.total_cents), 0);
    const avgTicketCents = totalOrders > 0 ? Math.round(revenueCents / totalOrders) : 0;

    // avg time to ready (minutes)
    const readyTimes: number[] = [];
    for (const o of orders) {
      if (o.ready_at && o.created_at) {
        const ms =
          new Date(String(o.ready_at)).getTime() - new Date(String(o.created_at)).getTime();
        if (ms >= 0) readyTimes.push(ms / 60000);
      }
    }
    const avgReadyMinutes =
      readyTimes.length > 0
        ? Math.round((readyTimes.reduce((a, b) => a + b, 0) / readyTimes.length) * 10) / 10
        : null;

    // top items
    const topRows = db
      .prepare(
        `SELECT oi.name_snapshot as name, SUM(oi.quantity) as qty, SUM(oi.line_total_cents) as total_cents
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.establishment_id = ? AND o.day_key >= ? AND o.day_key <= ? AND o.status != 'cancelado'
       GROUP BY oi.name_snapshot
       ORDER BY qty DESC, total_cents DESC
       LIMIT 10`,
      )
      .all(establishmentId, from, to) as Array<Record<string, unknown>>;

    const statusCounts = {
      novo: orders.filter((o) => o.status === "novo").length,
      preparando: orders.filter((o) => o.status === "preparando").length,
      pronto: orders.filter((o) => o.status === "pronto").length,
      entregue: orders.filter((o) => o.status === "entregue").length,
      cancelado: orders.filter((o) => o.status === "cancelado").length,
    };

    return {
      period: { from, to },
      totalOrders,
      revenueCents,
      avgTicketCents,
      avgReadyMinutes,
      statusCounts,
      topItems: topRows.map((r) => ({
        name: r.name,
        quantity: Number(r.qty),
        totalCents: Number(r.total_cents),
      })),
    };
  });

  app.get("/api/reports/export.csv", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const q = req.query as { from?: string; to?: string };
    const from = parseDate(q.from);
    const to = parseDate(q.to);
    if (!from || !to) throw badRequest("Informe o período (de/até) no formato AAAA-MM-DD.");
    if (from > to) throw badRequest("Período inválido.");

    const rows = db
      .prepare(
        `SELECT o.daily_number, o.day_key, o.created_at, o.status, o.origin, t.name as table_name, o.customer_name, o.total_cents, o.cancel_reason
       FROM orders o LEFT JOIN tables t ON t.id = o.table_id
       WHERE o.establishment_id = ? AND o.day_key >= ? AND o.day_key <= ?
       ORDER BY o.created_at ASC`,
      )
      .all(establishmentId, from, to) as Array<Record<string, unknown>>;

    const header = [
      "numero",
      "data",
      "criado_em",
      "status",
      "origem",
      "mesa",
      "cliente",
      "total_centavos",
      "total_reais",
      "motivo_cancelamento",
    ];
    const lines = [header.join(";")];
    for (const r of rows) {
      const total = Number(r.total_cents);
      lines.push(
        [
          csvEscape(`#${String(r.daily_number).padStart(3, "0")}`),
          csvEscape(String(r.day_key)),
          csvEscape(String(r.created_at)),
          csvEscape(String(r.status)),
          csvEscape(String(r.origin)),
          csvEscape((r.table_name as string | null) ?? ""),
          csvEscape((r.customer_name as string | null) ?? ""),
          csvEscape(total),
          csvEscape((total / 100).toFixed(2).replace(".", ",")),
          csvEscape((r.cancel_reason as string | null) ?? ""),
        ].join(";"),
      );
    }
    const bom = "\uFEFF";
    const csv = bom + lines.join("\n") + "\n";
    return reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", `attachment; filename="pedidos-${from}-a-${to}.csv"`)
      .send(csv);
  });
}
