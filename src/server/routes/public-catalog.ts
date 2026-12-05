import type { FastifyInstance } from "fastify";
import { notFound } from "../lib/errors.js";
import { getEstBySlug, loadPublicMenu } from "../lib/public-view.js";

export function registerPublicCatalogRoutes(app: FastifyInstance): void {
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
    const table = db
      .prepare("SELECT id, name, code, active FROM tables WHERE establishment_id = ? AND code = ?")
      .get(Number(est.id), code) as Record<string, unknown> | undefined;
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
}
