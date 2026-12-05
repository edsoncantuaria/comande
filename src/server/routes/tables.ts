import type { FastifyInstance } from "fastify";
import { z } from "zod";
import QRCode from "qrcode";
import { requireEstablishment } from "../lib/ownership.js";
import { badRequest, notFound } from "../lib/errors.js";
import { makeTableCode } from "../lib/auth.js";
import { nowIso } from "../db/database.js";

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
    const slug = String(est.slug);
    return {
      tables: rows.map((r) => ({
        id: r.id,
        name: r.name,
        code: r.code,
        active: Boolean(r.active),
        createdAt: r.created_at,
        url: `${app.deps.config.baseUrl}/c/${encodeURIComponent(slug)}/m/${encodeURIComponent(String(r.code))}`,
      })),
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
