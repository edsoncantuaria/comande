import type { Db } from "../db/database.js";
import { notFound } from "./errors.js";

export function parseTags(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function loadMenu(db: Db, establishmentId: number) {
  const categories = db
    .prepare("SELECT * FROM categories WHERE establishment_id = ? ORDER BY position ASC, id ASC")
    .all(establishmentId) as Array<Record<string, unknown>>;
  const items = db
    .prepare("SELECT * FROM menu_items WHERE establishment_id = ? ORDER BY position ASC, id ASC")
    .all(establishmentId) as Array<Record<string, unknown>>;
  const groups = db
    .prepare(
      `SELECT og.* FROM option_groups og JOIN menu_items mi ON mi.id = og.item_id WHERE mi.establishment_id = ? ORDER BY og.position ASC, og.id ASC`,
    )
    .all(establishmentId) as Array<Record<string, unknown>>;
  const options = db
    .prepare(
      `SELECT o.* FROM options o JOIN option_groups og ON og.id = o.group_id JOIN menu_items mi ON mi.id = og.item_id WHERE mi.establishment_id = ? ORDER BY o.position ASC, o.id ASC`,
    )
    .all(establishmentId) as Array<Record<string, unknown>>;

  const optionsByGroup = new Map<number, Array<Record<string, unknown>>>();
  for (const o of options) {
    const gid = Number(o.group_id);
    const list = optionsByGroup.get(gid) ?? [];
    list.push(o);
    optionsByGroup.set(gid, list);
  }
  const groupsByItem = new Map<number, Array<Record<string, unknown>>>();
  for (const g of groups) {
    const iid = Number(g.item_id);
    const list = groupsByItem.get(iid) ?? [];
    list.push({
      id: g.id,
      name: g.name,
      kind: g.kind,
      minChoices: g.min_choices,
      maxChoices: g.max_choices,
      position: g.position,
      options: (optionsByGroup.get(Number(g.id)) ?? []).map((o) => ({
        id: o.id,
        name: o.name,
        priceCents: o.price_cents,
        position: o.position,
      })),
    });
    groupsByItem.set(iid, list);
  }
  const itemsByCat = new Map<number, Array<Record<string, unknown>>>();
  for (const it of items) {
    const cid = Number(it.category_id);
    const list = itemsByCat.get(cid) ?? [];
    list.push({
      id: it.id,
      categoryId: it.category_id,
      name: it.name,
      description: it.description,
      priceCents: it.price_cents,
      photoUrl: it.photo_path ? `/uploads/${it.photo_path}` : null,
      tags: parseTags(it.tags_json),
      available: Boolean(it.available),
      position: it.position,
      optionGroups: groupsByItem.get(Number(it.id)) ?? [],
    });
    itemsByCat.set(cid, list);
  }
  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    position: c.position,
    items: itemsByCat.get(Number(c.id)) ?? [],
  }));
}

export function ownCategory(db: Db, establishmentId: number, id: number) {
  const row = db
    .prepare("SELECT * FROM categories WHERE id = ? AND establishment_id = ?")
    .get(id, establishmentId) as Record<string, unknown> | undefined;
  if (!row) throw notFound("Categoria não encontrada.");
  return row;
}

export function ownItem(db: Db, establishmentId: number, id: number) {
  const row = db
    .prepare("SELECT * FROM menu_items WHERE id = ? AND establishment_id = ?")
    .get(id, establishmentId) as Record<string, unknown> | undefined;
  if (!row) throw notFound("Item não encontrado.");
  return row;
}

export function ownGroup(db: Db, establishmentId: number, groupId: number) {
  const row = db
    .prepare(
      `SELECT og.* FROM option_groups og JOIN menu_items mi ON mi.id = og.item_id WHERE og.id = ? AND mi.establishment_id = ?`,
    )
    .get(groupId, establishmentId) as Record<string, unknown> | undefined;
  if (!row) throw notFound("Grupo de opções não encontrado.");
  return row;
}

export function ownOption(db: Db, establishmentId: number, optionId: number) {
  const row = db
    .prepare(
      `SELECT o.*, og.item_id FROM options o JOIN option_groups og ON og.id = o.group_id JOIN menu_items mi ON mi.id = og.item_id WHERE o.id = ? AND mi.establishment_id = ?`,
    )
    .get(optionId, establishmentId) as Record<string, unknown> | undefined;
  if (!row) throw notFound("Opção não encontrada.");
  return row;
}
