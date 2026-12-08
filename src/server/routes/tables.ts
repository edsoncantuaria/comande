import type { FastifyInstance } from "fastify";
import { z } from "zod";
import QRCode from "qrcode";
import { requireEstablishment } from "../lib/ownership.js";
import { badRequest, notFound } from "../lib/errors.js";
import { makeTableCode } from "../lib/auth.js";
import { nowIso } from "../db/database.js";
import { loadOrderPaymentData, loadPaidCentsByOrders } from "../lib/payment-helpers.js";
import { loadItems, mapOrder } from "./orders.js";

const tableSchema = z.object({ name: z.string().trim().min(1).max(40) });

export function registerTableRoutes(app: FastifyInstance): void {
  const db = app.deps.db;

  function ownTable(establishmentId: number, id: number) {
    const row = db
      .prepare("SELECT * FROM tables WHERE id = ? AND establishment_id = ?")
      .get(id, establishmentId) as Record<string, unknown> | undefined;
    if (!row) throw notFound("Mesa não encontrada.");
    return row;
  }

  app.get("/api/tables", async (req) => {
    const { establishmentId, est } = requireEstablishment(db, req);
    const rows = db
      .prepare(
        "SELECT id, name, code, active, created_at FROM tables WHERE establishment_id = ? ORDER BY id ASC",
      )
      .all(establishmentId) as Array<Record<string, unknown>>;

    const tableOrders = db
      .prepare(
        `SELECT id, table_id, status, total_cents
         FROM orders
         WHERE establishment_id = ? AND table_id IS NOT NULL AND status != 'cancelado'`,
      )
      .all(establishmentId) as Array<{
      id: number;
      table_id: number;
      status: string;
      total_cents: number;
    }>;
    const paidByOrder = loadPaidCentsByOrders(
      db,
      tableOrders.map((o) => Number(o.id)),
    );
    const openStats = new Map<number, { count: number; totalCents: number }>();
    for (const o of tableOrders) {
      const paid = paidByOrder.get(Number(o.id)) ?? 0;
      const remaining = Math.max(0, Number(o.total_cents) - paid);
      if (o.status === "entregue" && remaining === 0) continue;
      const tId = Number(o.table_id);
      const cur = openStats.get(tId) ?? { count: 0, totalCents: 0 };
      cur.count += 1;
      cur.totalCents += remaining;
      openStats.set(tId, cur);
    }

    const slug = String(est.slug);
    return {
      tables: rows.map((r) => {
        const stats = openStats.get(Number(r.id)) ?? { count: 0, totalCents: 0 };
        return {
          id: r.id,
          name: r.name,
          code: r.code,
          active: Boolean(r.active),
          createdAt: r.created_at,
          url: `${app.deps.config.baseUrl}/c/${encodeURIComponent(slug)}/m/${encodeURIComponent(String(r.code))}`,
          openOrdersCount: stats.count,
          openTotalCents: stats.totalCents,
        };
      }),
    };
  });

  app.get("/api/tables/:id/conta", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    const table = ownTable(establishmentId, id);
    const rows = db
      .prepare(
        `SELECT o.*, t.name as table_name
         FROM orders o LEFT JOIN tables t ON t.id = o.table_id
         WHERE o.establishment_id = ? AND o.table_id = ? AND o.status != 'cancelado'
         ORDER BY o.created_at DESC`,
      )
      .all(establishmentId, id) as Array<Record<string, unknown>>;

    const openOrders = [];
    let totalCents = 0;
    let paidCents = 0;
    let remainingCents = 0;

    for (const row of rows) {
      const orderId = Number(row.id);
      const paymentData = loadOrderPaymentData(db, orderId, Number(row.total_cents));
      if (row.status === "entregue" && paymentData.paymentSummary.remainingCents === 0) {
        continue;
      }
      totalCents += paymentData.paymentSummary.totalCents;
      paidCents += paymentData.paymentSummary.paidCents;
      remainingCents += paymentData.paymentSummary.remainingCents;
      openOrders.push(mapOrder(row, loadItems(db, orderId), String(table.name), paymentData));
    }

    return {
      table: {
        id: Number(table.id),
        name: String(table.name),
        code: String(table.code),
      },
      orders: openOrders,
      totals: {
        ordersCount: openOrders.length,
        totalCents,
        paidCents,
        remainingCents,
      },
    };
  });

  app.post("/api/tables", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const body = tableSchema.parse(req.body);
    const exists = db
      .prepare("SELECT id FROM tables WHERE establishment_id = ? AND name = ?")
      .get(establishmentId, body.name) as { id: number } | undefined;
    if (exists) throw badRequest("Já existe uma mesa com esse nome.");
    const code = makeTableCode();
    const info = db
      .prepare(
        "INSERT INTO tables (establishment_id, name, code, active, created_at) VALUES (?, ?, ?, 1, ?)",
      )
      .run(establishmentId, body.name, code, nowIso());
    return reply
      .status(201)
      .send({ table: { id: Number(info.lastInsertRowid), name: body.name, code, active: true } });
  });

  app.patch("/api/tables/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownTable(establishmentId, id);
    const body = z
      .object({ name: z.string().trim().min(1).max(40).optional(), active: z.boolean().optional() })
      .parse(req.body);
    if (body.name) {
      const exists = db
        .prepare("SELECT id FROM tables WHERE establishment_id = ? AND name = ? AND id != ?")
        .get(establishmentId, body.name, id) as { id: number } | undefined;
      if (exists) throw badRequest("Já existe uma mesa com esse nome.");
      db.prepare("UPDATE tables SET name = ? WHERE id = ?").run(body.name, id);
    }
    if (body.active !== undefined) {
      db.prepare("UPDATE tables SET active = ? WHERE id = ?").run(body.active ? 1 : 0, id);
    }
    return { ok: true };
  });

  app.delete("/api/tables/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownTable(establishmentId, id);
    db.prepare("DELETE FROM tables WHERE id = ?").run(id);
    return { ok: true };
  });

  app.post("/api/tables/:id/regenerate-code", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownTable(establishmentId, id);
    const code = makeTableCode();
    db.prepare("UPDATE tables SET code = ? WHERE id = ?").run(code, id);
    return { ok: true, code };
  });

  app.get("/api/tables/:id/qr.svg", async (req, reply) => {
    const { establishmentId, est } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    const table = ownTable(establishmentId, id);
    const url = `${app.deps.config.baseUrl}/c/${encodeURIComponent(String(est.slug))}/m/${encodeURIComponent(String(table.code))}`;
    const svg = await QRCode.toString(url, {
      type: "svg",
      margin: 1,
      color: { dark: "#1F1713", light: "#FAF6F0" },
    });
    return reply.type("image/svg+xml").send(svg);
  });
}
