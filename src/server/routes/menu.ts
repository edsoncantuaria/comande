import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireEstablishment } from "../lib/ownership.js";
import { badRequest, notFound } from "../lib/errors.js";
import { transaction } from "../db/database.js";

const tagSchema = z.enum(["vegetariano", "vegano", "sem_gluten", "sem_lactose", "picante"]);
const categorySchema = z.object({ name: z.string().trim().min(1).max(60) });
const itemSchema = z.object({
  categoryId: z.number().int().positive(),
  name: z.string().trim().min(1).max(90),
  description: z.string().trim().max(280).default(""),
  priceCents: z.number().int().min(0).max(500000),
  tags: z.array(tagSchema).default([]),
  available: z.boolean().default(true),
});
const itemPatchSchema = z.object({
  categoryId: z.number().int().positive().optional(),
  name: z.string().trim().min(1).max(90).optional(),
  description: z.string().trim().max(280).optional(),
  priceCents: z.number().int().min(0).max(500000).optional(),
  tags: z.array(tagSchema).optional(),
  available: z.boolean().optional(),
});
const reorderSchema = z.object({ orderedIds: z.array(z.number().int().positive()).min(1) });
const groupSchema = z.object({
  name: z.string().trim().min(1).max(60),
  kind: z.enum(["unica", "multipla"]),
  minChoices: z.number().int().min(0).max(20),
  maxChoices: z.number().int().min(1).max(20),
}).refine((v) => v.maxChoices >= v.minChoices, { message: "Máximo deve ser maior ou igual ao mínimo.", path: ["maxChoices"] })
  .refine((v) => !(v.kind === "unica" && v.maxChoices !== 1), { message: "Escolha única deve ter máximo 1.", path: ["maxChoices"] });
const optionSchema = z.object({
  name: z.string().trim().min(1).max(60),
  priceCents: z.number().int().min(0).max(500000).default(0),
});

function parseTags(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}

export function registerMenuRoutes(app: FastifyInstance): void {
  const db = app.deps.db;

  function loadMenu(establishmentId: number) {
    const categories = db.prepare("SELECT * FROM categories WHERE establishment_id = ? ORDER BY position ASC, id ASC").all(establishmentId) as Array<Record<string, unknown>>;
    const items = db.prepare("SELECT * FROM menu_items WHERE establishment_id = ? ORDER BY position ASC, id ASC").all(establishmentId) as Array<Record<string, unknown>>;
    const groups = db.prepare(
      `SELECT og.* FROM option_groups og JOIN menu_items mi ON mi.id = og.item_id WHERE mi.establishment_id = ? ORDER BY og.position ASC, og.id ASC`
    ).all(establishmentId) as Array<Record<string, unknown>>;
    const options = db.prepare(
      `SELECT o.* FROM options o JOIN option_groups og ON og.id = o.group_id JOIN menu_items mi ON mi.id = og.item_id WHERE mi.establishment_id = ? ORDER BY o.position ASC, o.id ASC`
    ).all(establishmentId) as Array<Record<string, unknown>>;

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
          id: o.id, name: o.name, priceCents: o.price_cents, position: o.position,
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

  function ownCategory(establishmentId: number, id: number) {
    const row = db.prepare("SELECT * FROM categories WHERE id = ? AND establishment_id = ?").get(id, establishmentId) as Record<string, unknown> | undefined;
    if (!row) throw notFound("Categoria não encontrada.");
    return row;
  }
  function ownItem(establishmentId: number, id: number) {
    const row = db.prepare("SELECT * FROM menu_items WHERE id = ? AND establishment_id = ?").get(id, establishmentId) as Record<string, unknown> | undefined;
    if (!row) throw notFound("Item não encontrado.");
    return row;
  }
  function ownGroup(establishmentId: number, groupId: number) {
    const row = db.prepare(
      `SELECT og.* FROM option_groups og JOIN menu_items mi ON mi.id = og.item_id WHERE og.id = ? AND mi.establishment_id = ?`
    ).get(groupId, establishmentId) as Record<string, unknown> | undefined;
    if (!row) throw notFound("Grupo de opções não encontrado.");
    return row;
  }
  function ownOption(establishmentId: number, optionId: number) {
    const row = db.prepare(
      `SELECT o.*, og.item_id FROM options o JOIN option_groups og ON og.id = o.group_id JOIN menu_items mi ON mi.id = og.item_id WHERE o.id = ? AND mi.establishment_id = ?`
    ).get(optionId, establishmentId) as Record<string, unknown> | undefined;
    if (!row) throw notFound("Opção não encontrada.");
    return row;
  }

  app.get("/api/menu", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    return { categories: loadMenu(establishmentId) };
  });

  app.post("/api/categories", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const body = categorySchema.parse(req.body);
    const max = db.prepare("SELECT COALESCE(MAX(position), -1) as m FROM categories WHERE establishment_id = ?").get(establishmentId) as { m: number };
    const info = db.prepare("INSERT INTO categories (establishment_id, name, position) VALUES (?, ?, ?)").run(establishmentId, body.name, Number(max.m) + 1);
    return reply.status(201).send({ category: { id: Number(info.lastInsertRowid), name: body.name, position: Number(max.m) + 1, items: [] } });
  });

  app.patch("/api/categories/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownCategory(establishmentId, id);
    const body = categorySchema.parse(req.body);
    db.prepare("UPDATE categories SET name = ? WHERE id = ?").run(body.name, id);
    return { ok: true };
  });

  app.delete("/api/categories/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownCategory(establishmentId, id);
    db.prepare("DELETE FROM categories WHERE id = ?").run(id);
    return { ok: true };
  });

  app.post("/api/categories/reorder", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const body = reorderSchema.parse(req.body);
    transaction(db, () => {
      for (let i = 0; i < body.orderedIds.length; i++) {
        const id = body.orderedIds[i]!;
        db.prepare("UPDATE categories SET position = ? WHERE id = ? AND establishment_id = ?").run(i, id, establishmentId);
      }
    });
    return { ok: true };
  });

  app.post("/api/categories/:id/items", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const categoryId = Number((req.params as { id: string }).id);
    ownCategory(establishmentId, categoryId);
    const body = itemSchema.parse(req.body);
    if (body.categoryId !== categoryId) {
      // allow mismatch? no, trust param
    }
    const max = db.prepare("SELECT COALESCE(MAX(position), -1) as m FROM menu_items WHERE category_id = ?").get(categoryId) as { m: number };
    const info = db.prepare(
      `INSERT INTO menu_items (establishment_id, category_id, name, description, price_cents, photo_path, tags_json, available, position)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)`
    ).run(establishmentId, categoryId, body.name, body.description, body.priceCents, JSON.stringify(body.tags), body.available ? 1 : 0, Number(max.m) + 1);
    return reply.status(201).send({ item: { id: Number(info.lastInsertRowid) } });
  });

  app.patch("/api/items/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownItem(establishmentId, id);
    const body = itemPatchSchema.parse(req.body);
    if (body.categoryId !== undefined) {
      ownCategory(establishmentId, body.categoryId);
    }
    const fields: string[] = [];
    const values: unknown[] = [];
    if (body.categoryId !== undefined) { fields.push("category_id = ?"); values.push(body.categoryId); }
    if (body.name !== undefined) { fields.push("name = ?"); values.push(body.name); }
    if (body.description !== undefined) { fields.push("description = ?"); values.push(body.description); }
    if (body.priceCents !== undefined) { fields.push("price_cents = ?"); values.push(body.priceCents); }
    if (body.tags !== undefined) { fields.push("tags_json = ?"); values.push(JSON.stringify(body.tags)); }
    if (body.available !== undefined) { fields.push("available = ?"); values.push(body.available ? 1 : 0); }
    if (fields.length === 0) throw badRequest("Nada para atualizar.");
    values.push(id);
    db.prepare(`UPDATE menu_items SET ${fields.join(", ")} WHERE id = ?`).run(...(values as number[]));
    return { ok: true };
  });

  app.delete("/api/items/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    const item = ownItem(establishmentId, id);
    // delete photo file is handled in upload route layer; here just remove row
    db.prepare("DELETE FROM menu_items WHERE id = ?").run(id);
    // best-effort: remove photo file
    if (item.photo_path) {
      try {
        const fs = await import("node:fs");
        const path = await import("node:path");
        const p = path.resolve(app.deps.config.uploadDir, String(item.photo_path));
        if (p.startsWith(app.deps.config.uploadDir)) fs.unlinkSync(p);
      } catch { /* ignore */ }
    }
    return { ok: true };
  });

  app.post("/api/categories/:id/items/reorder", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const categoryId = Number((req.params as { id: string }).id);
    ownCategory(establishmentId, categoryId);
    const body = reorderSchema.parse(req.body);
    transaction(db, () => {
      for (let i = 0; i < body.orderedIds.length; i++) {
        db.prepare("UPDATE menu_items SET position = ?, category_id = ? WHERE id = ? AND establishment_id = ?")
          .run(i, categoryId, body.orderedIds[i]!, establishmentId);
      }
    });
    return { ok: true };
  });

  app.post("/api/items/:id/option-groups", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const itemId = Number((req.params as { id: string }).id);
    ownItem(establishmentId, itemId);
    const body = groupSchema.parse(req.body);
    const max = db.prepare("SELECT COALESCE(MAX(position), -1) as m FROM option_groups WHERE item_id = ?").get(itemId) as { m: number };
    const info = db.prepare(
      `INSERT INTO option_groups (item_id, name, kind, min_choices, max_choices, position) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(itemId, body.name, body.kind, body.minChoices, body.maxChoices, Number(max.m) + 1);
    return reply.status(201).send({ optionGroup: { id: Number(info.lastInsertRowid) } });
  });

  app.patch("/api/option-groups/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownGroup(establishmentId, id);
    const body = groupSchema.parse(req.body);
    db.prepare("UPDATE option_groups SET name=?, kind=?, min_choices=?, max_choices=? WHERE id=?")
      .run(body.name, body.kind, body.minChoices, body.maxChoices, id);
    return { ok: true };
  });

  app.delete("/api/option-groups/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownGroup(establishmentId, id);
    db.prepare("DELETE FROM option_groups WHERE id = ?").run(id);
    return { ok: true };
  });

  app.post("/api/option-groups/:id/options", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const groupId = Number((req.params as { id: string }).id);
    ownGroup(establishmentId, groupId);
    const body = optionSchema.parse(req.body);
    const max = db.prepare("SELECT COALESCE(MAX(position), -1) as m FROM options WHERE group_id = ?").get(groupId) as { m: number };
    const info = db.prepare("INSERT INTO options (group_id, name, price_cents, position) VALUES (?, ?, ?, ?)")
      .run(groupId, body.name, body.priceCents, Number(max.m) + 1);
    return reply.status(201).send({ option: { id: Number(info.lastInsertRowid) } });
  });

  app.patch("/api/options/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownOption(establishmentId, id);
    const body = optionSchema.parse(req.body);
    db.prepare("UPDATE options SET name=?, price_cents=? WHERE id=?").run(body.name, body.priceCents, id);
    return { ok: true };
  });

  app.delete("/api/options/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownOption(establishmentId, id);
    db.prepare("DELETE FROM options WHERE id = ?").run(id);
    return { ok: true };
  });
}
