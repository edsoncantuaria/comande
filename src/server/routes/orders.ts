import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireEstablishment } from "../lib/ownership.js";
import { badRequest, notFound } from "../lib/errors.js";
import { nowIso, transaction } from "../db/database.js";
import { dayKey } from "../domain/daily-number.js";
import {
  assertTransition,
  timestampFieldForStatus,
  type StatusTransitionError,
} from "../domain/status.js";
import {
  calculateOrderTotal,
  validateGroupSelections,
  PricingError,
  type PricedItemInput,
  type GroupDef,
} from "../domain/pricing.js";
import { makePublicToken } from "../lib/auth.js";
import { loadOrderPaymentData, type MappedPayment } from "../lib/payment-helpers.js";
import type { PaymentSummary } from "../domain/payments.js";

const createCounterOrderSchema = z.object({
  origin: z.enum(["balcao", "retirada"]),
  customerName: z.string().trim().max(80).optional().default(""),
  note: z.string().trim().max(280).optional().default(""),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(99),
        note: z.string().trim().max(140).optional().default(""),
        selectedOptionIds: z.array(z.number().int().positive()).default([]),
      }),
    )
    .min(1)
    .max(50),
});

const statusSchema = z.object({
  status: z.enum(["preparando", "pronto", "entregue", "cancelado"]),
  cancelReason: z.string().trim().max(200).optional(),
});

export function mapOrder(
  row: Record<string, unknown>,
  items: Array<Record<string, unknown>>,
  tableName: string | null,
  paymentData?: { payments: MappedPayment[]; paymentSummary: PaymentSummary },
) {
  return {
    id: row.id,
    dailyNumber: row.daily_number,
    status: row.status,
    origin: row.origin,
    customerName: row.customer_name ?? null,
    note: row.note ?? null,
    totalCents: row.total_cents,
    publicToken: row.public_token,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    preparingAt: row.preparing_at ?? null,
    readyAt: row.ready_at ?? null,
    deliveredAt: row.delivered_at ?? null,
    canceledAt: row.canceled_at ?? null,
    cancelReason: row.cancel_reason ?? null,
    tableName,
    ...(paymentData
      ? { paymentSummary: paymentData.paymentSummary, payments: paymentData.payments }
      : {}),
    items: items.map((it) => {
      let options: unknown[] = [];
      try {
        options = JSON.parse(String(it.options_json));
      } catch {
        options = [];
      }
      return {
        id: it.id,
        name: it.name_snapshot,
        quantity: it.quantity,
        unitPriceCents: it.unit_price_cents,
        optionsPriceCents: it.options_price_cents,
        lineTotalCents: it.line_total_cents,
        note: it.note ?? null,
        options,
      };
    }),
  };
}

export function loadItems(db: import("../db/database.js").Db, orderId: number) {
  return db
    .prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC")
    .all(orderId) as Array<Record<string, unknown>>;
}

export function loadMappedOrder(db: import("../db/database.js").Db, orderId: number) {
  const row = db
    .prepare(
      `SELECT o.*, t.name as table_name FROM orders o LEFT JOIN tables t ON t.id = o.table_id WHERE o.id = ?`,
    )
    .get(orderId) as Record<string, unknown> | undefined;
  if (!row) return null;
  const items = loadItems(db, orderId);
  const paymentData = loadOrderPaymentData(db, orderId, Number(row.total_cents));
  return mapOrder(row, items, (row.table_name as string | null) ?? null, paymentData);
}

export function registerOrderRoutes(app: FastifyInstance): void {
  const db = app.deps.db;

  app.get("/api/orders", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const q = req.query as { status?: string; date?: string; active?: string };
    const params: Array<string | number> = [establishmentId];
    let where = "WHERE o.establishment_id = ?";
    if (q.status) {
      const statuses = q.status
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (statuses.length > 0) {
        where += ` AND o.status IN (${statuses.map(() => "?").join(",")})`;
        params.push(...statuses);
      }
    }
    if (q.active === "1") {
      where += " AND o.status IN ('novo','preparando','pronto')";
    }
    if (q.date) {
      where += " AND o.day_key = ?";
      params.push(q.date);
    }
    const rows = db
      .prepare(
        `SELECT o.*, t.name as table_name
       FROM orders o LEFT JOIN tables t ON t.id = o.table_id
       ${where}
       ORDER BY CASE o.status WHEN 'novo' THEN 0 WHEN 'preparando' THEN 1 WHEN 'pronto' THEN 2 ELSE 3 END, o.created_at DESC
       LIMIT 200`,
      )
      .all(...params) as Array<Record<string, unknown>>;

    const orders = rows.map((row) => {
      const orderId = Number(row.id);
      const items = loadItems(db, orderId);
      const paymentData = loadOrderPaymentData(db, orderId, Number(row.total_cents));
      return mapOrder(row, items, (row.table_name as string | null) ?? null, paymentData);
    });
    return { orders };
  });

  app.get("/api/orders/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    const row = db
      .prepare(
        `SELECT o.*, t.name as table_name FROM orders o LEFT JOIN tables t ON t.id = o.table_id WHERE o.id = ? AND o.establishment_id = ?`,
      )
      .get(id, establishmentId) as Record<string, unknown> | undefined;
    if (!row) throw notFound("Pedido não encontrado.");
    const paymentData = loadOrderPaymentData(db, id, Number(row.total_cents));
    return {
      order: mapOrder(
        row,
        loadItems(db, id),
        (row.table_name as string | null) ?? null,
        paymentData,
      ),
    };
  });

  app.post("/api/orders", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const body = createCounterOrderSchema.parse(req.body);

    // build priced items same as public
    const pricedInputs: PricedItemInput[] = [];
    const snapshots: Array<{
      menuItemId: number;
      nameSnapshot: string;
      unitPriceCents: number;
      quantity: number;
      options: Array<{ groupName: string; optionName: string; priceCents: number }>;
      optionsPriceCents: number;
      lineTotalCents: number;
      note: string | null;
    }> = [];
    for (const inputItem of body.items) {
      const menuItem = db
        .prepare(
          "SELECT id, name, price_cents, available FROM menu_items WHERE id = ? AND establishment_id = ?",
        )
        .get(inputItem.menuItemId, establishmentId) as Record<string, unknown> | undefined;
      if (!menuItem) throw badRequest("Item do cardápio não encontrado.");
      if (!menuItem.available)
        throw badRequest(`O item "${menuItem.name}" não está disponível no momento.`);
      const groups = db
        .prepare(
          "SELECT id, name, kind, min_choices, max_choices FROM option_groups WHERE item_id = ? ORDER BY position ASC, id ASC",
        )
        .all(Number(menuItem.id)) as Array<Record<string, unknown>>;
      const groupDefs: GroupDef[] = [];
      const optionById = new Map<
        number,
        {
          groupId: number;
          groupName: string;
          kind: "unica" | "multipla";
          minChoices: number;
          maxChoices: number;
          id: number;
          name: string;
          priceCents: number;
        }
      >();
      for (const g of groups) {
        const opts = db
          .prepare(
            "SELECT id, name, price_cents FROM options WHERE group_id = ? ORDER BY position ASC, id ASC",
          )
          .all(Number(g.id)) as Array<Record<string, unknown>>;
        groupDefs.push({
          id: Number(g.id),
          name: String(g.name),
          kind: g.kind as "unica" | "multipla",
          minChoices: Number(g.min_choices),
          maxChoices: Number(g.max_choices),
          optionIds: opts.map((o) => Number(o.id)),
        });
        for (const o of opts)
          optionById.set(Number(o.id), {
            id: Number(o.id),
            groupId: Number(g.id),
            groupName: String(g.name),
            kind: g.kind as "unica" | "multipla",
            minChoices: Number(g.min_choices),
            maxChoices: Number(g.max_choices),
            name: String(o.name),
            priceCents: Number(o.price_cents),
          });
      }
      const selectedByGroup = new Map<number, number[]>();
      const selectedOptions: PricedItemInput["selectedOptions"] = [];
      for (const optId of inputItem.selectedOptionIds) {
        const opt = optionById.get(optId);
        if (!opt) throw badRequest(`Opção inválida para "${menuItem.name}".`);
        const list = selectedByGroup.get(opt.groupId) ?? [];
        list.push(optId);
        selectedByGroup.set(opt.groupId, list);
        selectedOptions.push({
          groupId: opt.groupId,
          groupName: opt.groupName,
          kind: opt.kind,
          minChoices: opt.minChoices,
          maxChoices: opt.maxChoices,
          optionId: opt.id,
          optionName: opt.name,
          priceCents: opt.priceCents,
        });
      }
      try {
        validateGroupSelections(groupDefs, selectedByGroup);
      } catch (e) {
        if (e instanceof PricingError) throw badRequest(e.message);
        throw e;
      }
      pricedInputs.push({
        name: String(menuItem.name),
        unitPriceCents: Number(menuItem.price_cents),
        quantity: inputItem.quantity,
        selectedOptions,
      });
      snapshots.push({
        menuItemId: Number(menuItem.id),
        nameSnapshot: String(menuItem.name),
        unitPriceCents: Number(menuItem.price_cents),
        quantity: inputItem.quantity,
        options: selectedOptions.map((o) => ({
          groupName: o.groupName,
          optionName: o.optionName,
          priceCents: o.priceCents,
        })),
        optionsPriceCents: selectedOptions.reduce((s, o) => s + o.priceCents, 0),
        lineTotalCents: 0,
        note: inputItem.note?.trim() || null,
      });
    }
    let priced;
    try {
      priced = calculateOrderTotal(pricedInputs);
    } catch (e) {
      if (e instanceof PricingError) throw badRequest(e.message);
      throw e;
    }
    for (let i = 0; i < priced.items.length; i++) {
      snapshots[i]!.lineTotalCents = priced.items[i]!.lineTotalCents;
      snapshots[i]!.optionsPriceCents = priced.items[i]!.optionsPriceCents;
      snapshots[i]!.options = priced.items[i]!.options;
    }

    const now = nowIso();
    const dKey = dayKey(new Date(now), app.deps.config.timezone);
    const publicToken = makePublicToken();
    const result = transaction(db, () => {
      const row = db
        .prepare(
          "SELECT COALESCE(MAX(daily_number), 0) as max_n FROM orders WHERE establishment_id = ? AND day_key = ?",
        )
        .get(establishmentId, dKey) as { max_n: number };
      const dailyNumber = Number(row.max_n) + 1;
      const orderInfo = db
        .prepare(
          `INSERT INTO orders (establishment_id, table_id, origin, daily_number, day_key, status, customer_name, note, cancel_reason, total_cents, public_token, created_at, updated_at, preparing_at, ready_at, delivered_at, canceled_at)
         VALUES (?, NULL, ?, ?, ?, 'novo', ?, ?, NULL, ?, ?, ?, ?, NULL, NULL, NULL, NULL)`,
        )
        .run(
          establishmentId,
          body.origin,
          dailyNumber,
          dKey,
          body.customerName?.trim() || null,
          body.note?.trim() || null,
          priced.totalCents,
          publicToken,
          now,
          now,
        );
      const orderId = Number(orderInfo.lastInsertRowid);
      const insertItem = db.prepare(
        `INSERT INTO order_items (order_id, menu_item_id, name_snapshot, unit_price_cents, quantity, options_json, options_price_cents, note, line_total_cents) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const s of snapshots)
        insertItem.run(
          orderId,
          s.menuItemId,
          s.nameSnapshot,
          s.unitPriceCents,
          s.quantity,
          JSON.stringify(s.options),
          s.optionsPriceCents,
          s.note,
          s.lineTotalCents,
        );
      return { orderId, dailyNumber };
    });

    const orderRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(result.orderId) as Record<
      string,
      unknown
    >;
    const paymentData = loadOrderPaymentData(db, result.orderId, Number(orderRow.total_cents));
    const payload = mapOrder(orderRow, loadItems(db, result.orderId), null, paymentData);
    app.deps.wsHub.publishToEstablishment(establishmentId, {
      type: "pedido.criado",
      order: payload,
    });
    app.deps.wsHub.publishToOrder(publicToken, { type: "pedido.atualizado", order: payload });
    return reply.status(201).send({ order: payload });
  });

  app.patch("/api/orders/:id/status", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    const body = statusSchema.parse(req.body);
    const row = db
      .prepare("SELECT * FROM orders WHERE id = ? AND establishment_id = ?")
      .get(id, establishmentId) as Record<string, unknown> | undefined;
    if (!row) throw notFound("Pedido não encontrado.");

    const from = String(row.status) as "novo" | "preparando" | "pronto" | "entregue" | "cancelado";
    const to = body.status;
    try {
      assertTransition(from, to);
    } catch (e) {
      const err = e as StatusTransitionError;
      throw badRequest(err.message);
    }
    if (to === "cancelado" && !body.cancelReason?.trim()) {
      throw badRequest("Informe o motivo do cancelamento.");
    }

    const tsField = timestampFieldForStatus(to);
    const now = nowIso();
    const sets = ["status = ?", "updated_at = ?"];
    const values: unknown[] = [to, now];
    if (tsField) {
      sets.push(`${tsField} = ?`);
      values.push(now);
    }
    if (to === "cancelado") {
      sets.push("cancel_reason = ?");
      values.push(body.cancelReason!.trim());
    }
    values.push(id);
    db.prepare(`UPDATE orders SET ${sets.join(", ")} WHERE id = ?`).run(
      ...(values as Array<string | number | null>),
    );

    const updated = db
      .prepare(
        `SELECT o.*, t.name as table_name FROM orders o LEFT JOIN tables t ON t.id = o.table_id WHERE o.id = ?`,
      )
      .get(id) as Record<string, unknown>;
    const paymentData = loadOrderPaymentData(db, id, Number(updated.total_cents));
    const payload = mapOrder(
      updated,
      loadItems(db, id),
      (updated.table_name as string | null) ?? null,
      paymentData,
    );

    app.deps.wsHub.publishToEstablishment(establishmentId, {
      type: "pedido.atualizado",
      order: payload,
    });
    app.deps.wsHub.publishToOrder(String(updated.public_token), {
      type: "pedido.atualizado",
      order: payload,
    });
    return { order: payload };
  });
}
