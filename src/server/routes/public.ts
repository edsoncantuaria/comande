import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { badRequest, notFound, tooMany } from "../lib/errors.js";
import { nowIso, transaction } from "../db/database.js";
import { dayKey } from "../domain/daily-number.js";
import { calculateOrderTotal, validateGroupSelections, PricingError, type PricedItemInput, type GroupDef } from "../domain/pricing.js";
import { makePublicToken } from "../lib/auth.js";

const createOrderSchema = z.object({
  customerName: z.string().trim().max(80).optional().default(""),
  note: z.string().trim().max(280).optional().default(""),
  items: z.array(z.object({
    menuItemId: z.number().int().positive(),
    quantity: z.number().int().min(1).max(99),
    note: z.string().trim().max(140).optional().default(""),
    selectedOptionIds: z.array(z.number().int().positive()).default([]),
  })).min(1).max(50),
});

function getEstBySlug(db: import("../db/database.js").Db, slug: string) {
  return db.prepare("SELECT * FROM establishments WHERE slug = ?").get(slug) as Record<string, unknown> | undefined;
}

function loadPublicMenu(db: import("../db/database.js").Db, establishmentId: number) {
  const categories = db.prepare("SELECT id, name, position FROM categories WHERE establishment_id = ? ORDER BY position ASC, id ASC").all(establishmentId) as Array<Record<string, unknown>>;
  const items = db.prepare("SELECT id, category_id, name, description, price_cents, photo_path, tags_json, available, position FROM menu_items WHERE establishment_id = ? ORDER BY position ASC, id ASC").all(establishmentId) as Array<Record<string, unknown>>;
  const groups = db.prepare(
    `SELECT og.id, og.item_id, og.name, og.kind, og.min_choices, og.max_choices, og.position
     FROM option_groups og JOIN menu_items mi ON mi.id = og.item_id
     WHERE mi.establishment_id = ? ORDER BY og.position ASC, og.id ASC`
  ).all(establishmentId) as Array<Record<string, unknown>>;
  const options = db.prepare(
    `SELECT o.id, o.group_id, o.name, o.price_cents, o.position
     FROM options o JOIN option_groups og ON og.id = o.group_id JOIN menu_items mi ON mi.id = og.item_id
     WHERE mi.establishment_id = ? ORDER BY o.position ASC, o.id ASC`
  ).all(establishmentId) as Array<Record<string, unknown>>;

  const optionsByGroup = new Map<number, Array<Record<string, unknown>>>();
  for (const o of options) {
    const list = optionsByGroup.get(Number(o.group_id)) ?? [];
    list.push(o);
    optionsByGroup.set(Number(o.group_id), list);
  }
  const groupsByItem = new Map<number, Array<Record<string, unknown>>>();
  for (const g of groups) {
    const list = groupsByItem.get(Number(g.item_id)) ?? [];
    list.push({
      id: g.id,
      name: g.name,
      kind: g.kind,
      minChoices: g.min_choices,
      maxChoices: g.max_choices,
      options: (optionsByGroup.get(Number(g.id)) ?? []).map((o) => ({
        id: o.id, name: o.name, priceCents: o.price_cents,
      })),
    });
    groupsByItem.set(Number(g.item_id), list);
  }
  const itemsByCat = new Map<number, Array<Record<string, unknown>>>();
  for (const it of items) {
    const list = itemsByCat.get(Number(it.category_id)) ?? [];
    let tags: string[] = [];
    try { tags = JSON.parse(String(it.tags_json)); } catch { tags = []; }
    list.push({
      id: it.id,
      name: it.name,
      description: it.description,
      priceCents: it.price_cents,
      photoUrl: it.photo_path ? `/uploads/${it.photo_path}` : null,
      tags,
      available: Boolean(it.available),
      optionGroups: groupsByItem.get(Number(it.id)) ?? [],
    });
    itemsByCat.set(Number(it.category_id), list);
  }
  return categories.map((c) => ({ id: c.id, name: c.name, items: itemsByCat.get(Number(c.id)) ?? [] }));
}

function mapOrderForPublic(row: Record<string, unknown>, items: Array<Record<string, unknown>>) {
  return {
    id: row.id,
    dailyNumber: row.daily_number,
    status: row.status,
    origin: row.origin,
    customerName: row.customer_name ?? null,
    note: row.note ?? null,
    totalCents: row.total_cents,
    createdAt: row.created_at,
    preparingAt: row.preparing_at ?? null,
    readyAt: row.ready_at ?? null,
    deliveredAt: row.delivered_at ?? null,
    canceledAt: row.canceled_at ?? null,
    cancelReason: row.cancel_reason ?? null,
    items: items.map((it) => {
      let options: unknown[] = [];
      try { options = JSON.parse(String(it.options_json)); } catch { options = []; }
      return {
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

export function registerPublicRoutes(app: FastifyInstance): void {
  const db = app.deps.db;

  app.get("/api/public/c/:slug", async (req) => {
    const { slug } = req.params as { slug: string };
    const est = getEstBySlug(db, slug);
    if (!est) throw notFound("Estabelecimento não encontrado.");
    return {
      establishment: {
        name: est.name,
        slug: est.slug,
        city: est.city,
        whatsapp: est.whatsapp ?? null,
        isOpen: Boolean(est.is_open),
        serviceFeePercent: est.service_fee_percent,
      },
      table: null,
      categories: loadPublicMenu(db, Number(est.id)),
    };
  });

  app.get("/api/public/c/:slug/m/:code", async (req) => {
    const { slug, code } = req.params as { slug: string; code: string };
    const est = getEstBySlug(db, slug);
    if (!est) throw notFound("Estabelecimento não encontrado.");
    const table = db.prepare("SELECT id, name, code, active FROM tables WHERE establishment_id = ? AND code = ?").get(Number(est.id), code) as Record<string, unknown> | undefined;
    if (!table || !table.active) throw notFound("Mesa não encontrada.");
    return {
      establishment: {
        name: est.name,
        slug: est.slug,
        city: est.city,
        whatsapp: est.whatsapp ?? null,
        isOpen: Boolean(est.is_open),
        serviceFeePercent: est.service_fee_percent,
      },
      table: { name: table.name, code: table.code },
      categories: loadPublicMenu(db, Number(est.id)),
    };
  });

  app.post("/api/public/c/:slug/m/:code/orders", { config: { rateLimit: { max: app.deps.config.orderRateLimitPerMinute, timeWindow: "1 minute" } } }, async (req, reply) => {
    const { slug, code } = req.params as { slug: string; code: string };
    const body = createOrderSchema.parse(req.body);
    const est = getEstBySlug(db, slug);
    if (!est) throw notFound("Estabelecimento não encontrado.");
    if (!est.is_open) throw badRequest("A casa está fechada no momento.");
    const table = db.prepare("SELECT id, name, code, active FROM tables WHERE establishment_id = ? AND code = ?").get(Number(est.id), code) as Record<string, unknown> | undefined;
    if (!table || !table.active) throw notFound("Mesa não encontrada.");

    // per-table cooldown (configurable)
    const cooldownSec = app.deps.config.orderCooldownSeconds;
    if (cooldownSec > 0) {
      const last = db.prepare("SELECT created_at FROM orders WHERE table_id = ? ORDER BY id DESC LIMIT 1").get(Number(table.id)) as { created_at: string } | undefined;
      if (last) {
        const elapsed = Date.now() - new Date(last.created_at).getTime();
        if (elapsed < cooldownSec * 1000) {
          throw tooMany("Aguarde um instante antes de enviar outro pedido desta mesa.");
        }
      }
    }

    const establishmentId = Number(est.id);
    const now = nowIso();
    const dKey = dayKey(new Date(now), app.deps.config.timezone);

    // Build priced items from DB (server source of truth)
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
      const menuItem = db.prepare(
        "SELECT id, name, price_cents, available FROM menu_items WHERE id = ? AND establishment_id = ?"
      ).get(inputItem.menuItemId, establishmentId) as Record<string, unknown> | undefined;
      if (!menuItem) throw badRequest("Item do cardápio não encontrado.");
      if (!menuItem.available) throw badRequest(`O item "${menuItem.name}" não está disponível no momento.`);

      // load groups/options for this item
      const groups = db.prepare("SELECT id, name, kind, min_choices, max_choices FROM option_groups WHERE item_id = ? ORDER BY position ASC, id ASC").all(Number(menuItem.id)) as Array<Record<string, unknown>>;
      const groupDefs: GroupDef[] = [];
      const optionById = new Map<number, { id: number; groupId: number; groupName: string; kind: "unica" | "multipla"; minChoices: number; maxChoices: number; name: string; priceCents: number }>();
      for (const g of groups) {
        const opts = db.prepare("SELECT id, name, price_cents FROM options WHERE group_id = ? ORDER BY position ASC, id ASC").all(Number(g.id)) as Array<Record<string, unknown>>;
        groupDefs.push({
          id: Number(g.id),
          name: String(g.name),
          kind: g.kind as "unica" | "multipla",
          minChoices: Number(g.min_choices),
          maxChoices: Number(g.max_choices),
          optionIds: opts.map((o) => Number(o.id)),
        });
        for (const o of opts) {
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
      }

      // map selected options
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
        options: selectedOptions.map((o) => ({ groupName: o.groupName, optionName: o.optionName, priceCents: o.priceCents })),
        optionsPriceCents: selectedOptions.reduce((s, o) => s + o.priceCents, 0),
        lineTotalCents: 0, // filled after calc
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

    // fill line totals
    for (let i = 0; i < priced.items.length; i++) {
      const p = priced.items[i]!;
      const s = snapshots[i]!;
      s.lineTotalCents = p.lineTotalCents;
      s.optionsPriceCents = p.optionsPriceCents;
      s.options = p.options;
    }

    const customerName = body.customerName?.trim() || null;
    const note = body.note?.trim() || null;
    const publicToken = makePublicToken();

    const result = transaction(db, () => {
      // daily number (atomic by transaction + unique constraint)
      const row = db.prepare(
        "SELECT COALESCE(MAX(daily_number), 0) as max_n FROM orders WHERE establishment_id = ? AND day_key = ?"
      ).get(establishmentId, dKey) as { max_n: number };
      const dailyNumber = Number(row.max_n) + 1;

      const orderInfo = db.prepare(
        `INSERT INTO orders (establishment_id, table_id, origin, daily_number, day_key, status, customer_name, note, cancel_reason, total_cents, public_token, created_at, updated_at, preparing_at, ready_at, delivered_at, canceled_at)
         VALUES (?, ?, 'mesa', ?, ?, 'novo', ?, ?, NULL, ?, ?, ?, ?, NULL, NULL, NULL, NULL)`
      ).run(establishmentId, Number(table.id), dailyNumber, dKey, customerName, note, priced.totalCents, publicToken, now, now);
      const orderId = Number(orderInfo.lastInsertRowid);

      const insertItem = db.prepare(
        `INSERT INTO order_items (order_id, menu_item_id, name_snapshot, unit_price_cents, quantity, options_json, options_price_cents, note, line_total_cents)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const s of snapshots) {
        insertItem.run(orderId, s.menuItemId, s.nameSnapshot, s.unitPriceCents, s.quantity, JSON.stringify(s.options), s.optionsPriceCents, s.note, s.lineTotalCents);
      }
      return { orderId, dailyNumber };
    });

    const orderRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(result.orderId) as Record<string, unknown>;
    const itemRows = db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC").all(result.orderId) as Array<Record<string, unknown>>;
    const payload = mapOrderForPublic(orderRow, itemRows);
    const full = { ...payload, tableName: String(table.name) };

    app.deps.wsHub.publishToEstablishment(establishmentId, { type: "pedido.criado", order: full });
    app.deps.wsHub.publishToOrder(publicToken, { type: "pedido.atualizado", order: payload });

    return reply.status(201).send({
      order: {
        ...payload,
        publicToken,
        tableName: String(table.name),
      },
    });
  });

  app.get("/api/public/orders/:token", async (req) => {
    const { token } = req.params as { token: string };
    const order = db.prepare("SELECT * FROM orders WHERE public_token = ?").get(token) as Record<string, unknown> | undefined;
    if (!order) throw notFound("Pedido não encontrado.");
    const items = db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC").all(Number(order.id)) as Array<Record<string, unknown>>;
    const est = db.prepare("SELECT name, slug FROM establishments WHERE id = ?").get(Number(order.establishment_id)) as Record<string, unknown> | undefined;
    const table = order.table_id ? db.prepare("SELECT name FROM tables WHERE id = ?").get(Number(order.table_id)) as Record<string, unknown> | undefined : undefined;
    return {
      order: {
        ...mapOrderForPublic(order, items),
        publicToken: token,
        tableName: table ? String(table.name) : null,
      },
      establishment: est ? { name: est.name, slug: est.slug } : null,
    };
  });
}
