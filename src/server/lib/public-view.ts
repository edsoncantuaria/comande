import type { Db } from "../db/database.js";
import type { PaymentSummary } from "../domain/payments.js";

export function getEstBySlug(db: Db, slug: string) {
  return db.prepare("SELECT * FROM establishments WHERE slug = ?").get(slug) as
    | Record<string, unknown>
    | undefined;
}

export function loadPublicMenu(db: Db, establishmentId: number) {
  const categories = db
    .prepare(
      "SELECT id, name, position FROM categories WHERE establishment_id = ? ORDER BY position ASC, id ASC",
    )
    .all(establishmentId) as Array<Record<string, unknown>>;
  const items = db
    .prepare(
      "SELECT id, category_id, name, description, price_cents, photo_path, tags_json, available, position FROM menu_items WHERE establishment_id = ? ORDER BY position ASC, id ASC",
    )
    .all(establishmentId) as Array<Record<string, unknown>>;
  const groups = db
    .prepare(
      `SELECT og.id, og.item_id, og.name, og.kind, og.min_choices, og.max_choices, og.position
     FROM option_groups og JOIN menu_items mi ON mi.id = og.item_id
     WHERE mi.establishment_id = ? ORDER BY og.position ASC, og.id ASC`,
    )
    .all(establishmentId) as Array<Record<string, unknown>>;
  const options = db
    .prepare(
      `SELECT o.id, o.group_id, o.name, o.price_cents, o.position
     FROM options o JOIN option_groups og ON og.id = o.group_id JOIN menu_items mi ON mi.id = og.item_id
     WHERE mi.establishment_id = ? ORDER BY o.position ASC, o.id ASC`,
    )
    .all(establishmentId) as Array<Record<string, unknown>>;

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
        id: o.id,
        name: o.name,
        priceCents: o.price_cents,
      })),
    });
    groupsByItem.set(Number(g.item_id), list);
  }
  const itemsByCat = new Map<number, Array<Record<string, unknown>>>();
  for (const it of items) {
    const list = itemsByCat.get(Number(it.category_id)) ?? [];
    let tags: string[] = [];
    try {
      tags = JSON.parse(String(it.tags_json));
    } catch {
      tags = [];
    }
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
  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    items: itemsByCat.get(Number(c.id)) ?? [],
  }));
}

export function mapOrderForPublic(
  row: Record<string, unknown>,
  items: Array<Record<string, unknown>>,
  paymentSummary?: PaymentSummary,
) {
  return {
    id: row.id,
    dailyNumber: row.daily_number,
    status: row.status,
    origin: row.origin,
    customerName: row.customer_name ?? null,
    note: row.note ?? null,
    totalCents: row.total_cents,
    ...(paymentSummary ? { paymentSummary } : {}),
    createdAt: row.created_at,
    preparingAt: row.preparing_at ?? null,
    readyAt: row.ready_at ?? null,
    deliveredAt: row.delivered_at ?? null,
    canceledAt: row.canceled_at ?? null,
    cancelReason: row.cancel_reason ?? null,
    items: items.map((it) => {
      let options: unknown[] = [];
      try {
        options = JSON.parse(String(it.options_json));
      } catch {
        options = [];
      }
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
