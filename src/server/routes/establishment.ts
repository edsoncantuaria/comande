import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuth } from "../lib/session.js";
import { badRequest, conflict, notFound } from "../lib/errors.js";
import { slugify, makeTableCode } from "../lib/auth.js";
import { nowIso, transaction } from "../db/database.js";
import { seedExampleMenu } from "../db/seed.js";

const updateSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    slug: z.string().trim().min(2).max(48),
    city: z.string().trim().max(80).optional().default(""),
    whatsapp: z.string().trim().max(30).optional().nullable(),
    isOpen: z.boolean(),
    serviceFeePercent: z.number().int().min(0).max(100),
    kdsAttentionMin: z.number().int().min(1).max(240),
    kdsLateMin: z.number().int().min(1).max(480),
  })
  .refine((v) => v.kdsLateMin > v.kdsAttentionMin, {
    message: "O limite de atrasado deve ser maior que o de atenção.",
    path: ["kdsLateMin"],
  });

const onboardingSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(48),
  city: z.string().trim().max(80).optional().default(""),
  whatsapp: z.string().trim().max(30).optional().nullable(),
  tableCount: z.number().int().min(0).max(100).default(5),
  firstCategory: z.string().trim().max(60).optional().default(""),
  loadExampleMenu: z.boolean().default(false),
});

function mapEst(row: Record<string, unknown>) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    city: row.city ?? "",
    whatsapp: (row.whatsapp as string | null) ?? null,
    isOpen: Boolean(row.is_open),
    serviceFeePercent: row.service_fee_percent,
    kdsAttentionMin: row.kds_attention_min,
    kdsLateMin: row.kds_late_min,
    createdAt: row.created_at,
  };
}

export function registerEstablishmentRoutes(app: FastifyInstance): void {
  const db = app.deps.db;

  function getMine(userId: number) {
    return db.prepare("SELECT * FROM establishments WHERE owner_user_id = ?").get(userId) as
      | Record<string, unknown>
      | undefined;
  }

  app.get("/api/establishment", async (req) => {
    const session = requireAuth(db, req);
    const est = getMine(session.userId);
    if (!est) throw notFound("Estabelecimento não encontrado.");
    return { establishment: mapEst(est) };
  });

  app.patch("/api/establishment", async (req) => {
    const session = requireAuth(db, req);
    const body = updateSchema.parse(req.body);
    const est = getMine(session.userId);
    if (!est) throw notFound("Estabelecimento não encontrado.");
    const slug = slugify(body.slug);
    if (slug.length < 2) throw badRequest("Endereço (slug) inválido.");
    const other = db
      .prepare("SELECT id FROM establishments WHERE slug = ? AND id != ?")
      .get(slug, Number(est.id)) as { id: number } | undefined;
    if (other) throw conflict("Este endereço já está em uso.", "slug_exists");
    const whatsapp = body.whatsapp?.trim() || null;
    db.prepare(
      `UPDATE establishments SET name=?, slug=?, city=?, whatsapp=?, is_open=?, service_fee_percent=?, kds_attention_min=?, kds_late_min=? WHERE id=?`,
    ).run(
      body.name.trim(),
      slug,
      (body.city ?? "").trim(),
      whatsapp,
      body.isOpen ? 1 : 0,
      body.serviceFeePercent,
      body.kdsAttentionMin,
      body.kdsLateMin,
      Number(est.id),
    );
    const updated = db
      .prepare("SELECT * FROM establishments WHERE id = ?")
      .get(Number(est.id)) as Record<string, unknown>;
    return { establishment: mapEst(updated) };
  });

  app.post("/api/establishment/onboarding", async (req) => {
    const session = requireAuth(db, req);
    const body = onboardingSchema.parse(req.body);
    const est = getMine(session.userId);
    if (!est) throw notFound("Estabelecimento não encontrado.");
    const slug = slugify(body.slug);
    if (slug.length < 2) throw badRequest("Endereço (slug) inválido.");
    const other = db
      .prepare("SELECT id FROM establishments WHERE slug = ? AND id != ?")
      .get(slug, Number(est.id)) as { id: number } | undefined;
    if (other) throw conflict("Este endereço já está em uso.", "slug_exists");
    const whatsapp = body.whatsapp?.trim() || null;

    transaction(db, () => {
      db.prepare(`UPDATE establishments SET name=?, slug=?, city=?, whatsapp=? WHERE id=?`).run(
        body.name.trim(),
        slug,
        (body.city ?? "").trim(),
        whatsapp,
        Number(est.id),
      );

      // create tables if none exist yet
      const tableCount = db
        .prepare("SELECT COUNT(*) as n FROM tables WHERE establishment_id = ?")
        .get(Number(est.id)) as { n: number };
      if (tableCount.n === 0 && body.tableCount > 0) {
        const insert = db.prepare(
          "INSERT INTO tables (establishment_id, name, code, active, created_at) VALUES (?, ?, ?, 1, ?)",
        );
        const now = nowIso();
        for (let i = 1; i <= body.tableCount; i++) {
          insert.run(Number(est.id), `Mesa ${String(i).padStart(2, "0")}`, makeTableCode(), now);
        }
      }

      if (body.loadExampleMenu) {
        seedExampleMenu(db, Number(est.id));
      } else if (body.firstCategory.trim()) {
        const catCount = db
          .prepare("SELECT COUNT(*) as n FROM categories WHERE establishment_id = ?")
          .get(Number(est.id)) as { n: number };
        if (catCount.n === 0) {
          db.prepare(
            "INSERT INTO categories (establishment_id, name, position) VALUES (?, ?, 0)",
          ).run(Number(est.id), body.firstCategory.trim());
        }
      }
    });

    const updated = db
      .prepare("SELECT * FROM establishments WHERE id = ?")
      .get(Number(est.id)) as Record<string, unknown>;
    return { establishment: mapEst(updated) };
  });
}
