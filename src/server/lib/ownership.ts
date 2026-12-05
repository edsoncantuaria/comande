import type { Db } from "../db/database.js";
import { notFound } from "./errors.js";
import { requireAuth } from "./session.js";
import type { FastifyRequest } from "fastify";

export function requireEstablishment(db: Db, req: FastifyRequest) {
  const session = requireAuth(db, req);
  const est = db
    .prepare("SELECT * FROM establishments WHERE owner_user_id = ?")
    .get(session.userId) as Record<string, unknown> | undefined;
  if (!est) throw notFound("Estabelecimento não encontrado.");
  return { session, est, establishmentId: Number(est.id) };
}

export function mustOwn(
  db: Db,
  table: string,
  id: number,
  establishmentId: number,
): Record<string, unknown> {
  const row = db
    .prepare(`SELECT * FROM ${table} WHERE id = ? AND establishment_id = ?`)
    .get(id, establishmentId) as Record<string, unknown> | undefined;
  if (!row) throw notFound("Registro não encontrado.");
  return row;
}
