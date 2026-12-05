import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireEstablishment } from "../lib/ownership.js";
import { badRequest } from "../lib/errors.js";
import { transaction } from "../db/database.js";
import { loadMenu, ownCategory, ownItem, ownGroup, ownOption } from "../lib/menu-helpers.js";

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
const groupSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    kind: z.enum(["unica", "multipla"]),
    minChoices: z.number().int().min(0).max(20),
    maxChoices: z.number().int().min(1).max(20),
  })
  .refine((v) => v.maxChoices >= v.minChoices, {
    message: "Máximo deve ser maior ou igual ao mínimo.",
    path: ["maxChoices"],
  })
  .refine((v) => !(v.kind === "unica" && v.maxChoices !== 1), {
    message: "Escolha única deve ter máximo 1.",
    path: ["maxChoices"],
  });
const optionSchema = z.object({
  name: z.string().trim().min(1).max(60),
  priceCents: z.number().int().min(0).max(500000).default(0),
});

export function registerMenuRoutes(app: FastifyInstance): void {
  const db = app.deps.db;

  app.get("/api/menu", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    return { categories: loadMenu(db, establishmentId) };
  });

  app.post("/api/categories", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const body = categorySchema.parse(req.body);
    const max = db
      .prepare("SELECT COALESCE(MAX(position), -1) as m FROM categories WHERE establishment_id = ?")
      .get(establishmentId) as { m: number };
    const info = db
      .prepare("INSERT INTO categories (establishment_id, name, position) VALUES (?, ?, ?)")
      .run(establishmentId, body.name, Number(max.m) + 1);
    return reply.status(201).send({
      category: {
        id: Number(info.lastInsertRowid),
        name: body.name,
        position: Number(max.m) + 1,
        items: [],
      },
    });
  });

  app.patch("/api/categories/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownCategory(db, establishmentId, id);
    const body = categorySchema.parse(req.body);
    db.prepare("UPDATE categories SET name = ? WHERE id = ?").run(body.name, id);
    return { ok: true };
  });

  app.delete("/api/categories/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownCategory(db, establishmentId, id);
    db.prepare("DELETE FROM categories WHERE id = ?").run(id);
    return { ok: true };
  });

  app.post("/api/categories/reorder", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const body = reorderSchema.parse(req.body);
    transaction(db, () => {
      for (let i = 0; i < body.orderedIds.length; i++) {
        const id = body.orderedIds[i]!;
        db.prepare("UPDATE categories SET position = ? WHERE id = ? AND establishment_id = ?").run(
          i,
          id,
          establishmentId,
        );
      }
    });
    return { ok: true };
  });

  app.post("/api/categories/:id/items", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const categoryId = Number((req.params as { id: string }).id);
    ownCategory(db, establishmentId, categoryId);
    const body = itemSchema.parse(req.body);
    if (body.categoryId !== categoryId) {
      // allow mismatch? no, trust param
    }
    const max = db
      .prepare("SELECT COALESCE(MAX(position), -1) as m FROM menu_items WHERE category_id = ?")
      .get(categoryId) as { m: number };
    const info = db
      .prepare(
        `INSERT INTO menu_items (establishment_id, category_id, name, description, price_cents, photo_path, tags_json, available, position)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
      )
      .run(
        establishmentId,
        categoryId,
        body.name,
        body.description,
        body.priceCents,
        JSON.stringify(body.tags),
        body.available ? 1 : 0,
        Number(max.m) + 1,
      );
    return reply.status(201).send({ item: { id: Number(info.lastInsertRowid) } });
  });

  app.patch("/api/items/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownItem(db, establishmentId, id);
    const body = itemPatchSchema.parse(req.body);
    if (body.categoryId !== undefined) {
      ownCategory(db, establishmentId, body.categoryId);
    }
    const fields: string[] = [];
    const values: unknown[] = [];
    if (body.categoryId !== undefined) {
      fields.push("category_id = ?");
      values.push(body.categoryId);
    }
    if (body.name !== undefined) {
      fields.push("name = ?");
      values.push(body.name);
    }
    if (body.description !== undefined) {
      fields.push("description = ?");
      values.push(body.description);
    }
    if (body.priceCents !== undefined) {
      fields.push("price_cents = ?");
      values.push(body.priceCents);
    }
    if (body.tags !== undefined) {
      fields.push("tags_json = ?");
      values.push(JSON.stringify(body.tags));
    }
    if (body.available !== undefined) {
      fields.push("available = ?");
      values.push(body.available ? 1 : 0);
    }
    if (fields.length === 0) throw badRequest("Nada para atualizar.");
    values.push(id);
    db.prepare(`UPDATE menu_items SET ${fields.join(", ")} WHERE id = ?`).run(
      ...(values as number[]),
    );
    return { ok: true };
  });

  app.delete("/api/items/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    const item = ownItem(db, establishmentId, id);
    // delete photo file is handled in upload route layer; here just remove row
    db.prepare("DELETE FROM menu_items WHERE id = ?").run(id);
    // best-effort: remove photo file
    if (item.photo_path) {
      try {
        const fs = await import("node:fs");
        const path = await import("node:path");
        const p = path.resolve(app.deps.config.uploadDir, String(item.photo_path));
        if (p.startsWith(app.deps.config.uploadDir)) fs.unlinkSync(p);
      } catch {
        /* ignore */
      }
    }
    return { ok: true };
  });

  app.post("/api/categories/:id/items/reorder", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const categoryId = Number((req.params as { id: string }).id);
    ownCategory(db, establishmentId, categoryId);
    const body = reorderSchema.parse(req.body);
    transaction(db, () => {
      for (let i = 0; i < body.orderedIds.length; i++) {
        db.prepare(
          "UPDATE menu_items SET position = ?, category_id = ? WHERE id = ? AND establishment_id = ?",
        ).run(i, categoryId, body.orderedIds[i]!, establishmentId);
      }
    });
    return { ok: true };
  });

  app.post("/api/items/:id/option-groups", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const itemId = Number((req.params as { id: string }).id);
    ownItem(db, establishmentId, itemId);
    const body = groupSchema.parse(req.body);
    const max = db
      .prepare("SELECT COALESCE(MAX(position), -1) as m FROM option_groups WHERE item_id = ?")
      .get(itemId) as { m: number };
    const info = db
      .prepare(
        `INSERT INTO option_groups (item_id, name, kind, min_choices, max_choices, position) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(itemId, body.name, body.kind, body.minChoices, body.maxChoices, Number(max.m) + 1);
    return reply.status(201).send({ optionGroup: { id: Number(info.lastInsertRowid) } });
  });

  app.patch("/api/option-groups/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownGroup(db, establishmentId, id);
    const body = groupSchema.parse(req.body);
    db.prepare(
      "UPDATE option_groups SET name=?, kind=?, min_choices=?, max_choices=? WHERE id=?",
    ).run(body.name, body.kind, body.minChoices, body.maxChoices, id);
    return { ok: true };
  });

  app.delete("/api/option-groups/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownGroup(db, establishmentId, id);
    db.prepare("DELETE FROM option_groups WHERE id = ?").run(id);
    return { ok: true };
  });

  app.post("/api/option-groups/:id/options", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const groupId = Number((req.params as { id: string }).id);
    ownGroup(db, establishmentId, groupId);
    const body = optionSchema.parse(req.body);
    const max = db
      .prepare("SELECT COALESCE(MAX(position), -1) as m FROM options WHERE group_id = ?")
      .get(groupId) as { m: number };
    const info = db
      .prepare("INSERT INTO options (group_id, name, price_cents, position) VALUES (?, ?, ?, ?)")
      .run(groupId, body.name, body.priceCents, Number(max.m) + 1);
    return reply.status(201).send({ option: { id: Number(info.lastInsertRowid) } });
  });

  app.patch("/api/options/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownOption(db, establishmentId, id);
    const body = optionSchema.parse(req.body);
    db.prepare("UPDATE options SET name=?, price_cents=? WHERE id=?").run(
      body.name,
      body.priceCents,
      id,
    );
    return { ok: true };
  });

  app.delete("/api/options/:id", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const id = Number((req.params as { id: string }).id);
    ownOption(db, establishmentId, id);
    db.prepare("DELETE FROM options WHERE id = ?").run(id);
    return { ok: true };
  });
}
