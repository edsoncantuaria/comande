import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  hashPassword,
  verifyPassword,
  normalizeEmail,
  isValidEmail,
  validatePassword,
  createToken,
  hashToken,
  slugify,
} from "../lib/auth.js";
import {
  createSession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  getSessionUser,
  getCookieName,
  deleteSession,
} from "../lib/session.js";
import { nowIso, transaction } from "../db/database.js";
import { badRequest, conflict, unauthorized } from "../lib/errors.js";
import { buildPasswordResetEmail } from "../lib/mailer.js";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome.").max(80),
  email: z.string().trim().min(1, "Informe o e-mail.").max(254),
  password: z.string().min(1, "Informe a senha.").max(200),
  establishmentName: z.string().trim().min(2, "Informe o nome da casa.").max(80),
  city: z.string().trim().max(80).optional().default(""),
});

const loginSchema = z.object({
  email: z.string().trim().min(1, "Informe o e-mail.").max(254),
  password: z.string().min(1, "Informe a senha.").max(200),
});

const forgotSchema = z.object({
  email: z.string().trim().min(1, "Informe o e-mail.").max(254),
});

const resetSchema = z.object({
  token: z.string().min(1, "Token inválido.").max(500),
  password: z.string().min(1, "Informe a senha.").max(200),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Informe a senha atual.").max(200),
  newPassword: z.string().min(1, "Informe a nova senha.").max(200),
});

const deleteAccountSchema = z.object({
  password: z.string().min(1, "Informe sua senha.").max(200),
});

function safeUser(row: { id: number; name: string; email: string; created_at: string }) {
  return { id: row.id, name: row.name, email: row.email, createdAt: row.created_at };
}

/** Limite por IP nas rotas de credenciais (COMANDE_RATE_LIMIT por minuto). */
const authLimit = (app: FastifyInstance) => ({
  config: { rateLimit: { max: app.deps.config.rateLimitPerMinute, timeWindow: "1 minute" } },
});

export function registerAuthRoutes(app: FastifyInstance): void {
  const db = app.deps.db;

  app.post("/api/auth/register", authLimit(app), async (req, reply) => {
    const body = registerSchema.parse(req.body);
    const email = normalizeEmail(body.email);
    if (!isValidEmail(email)) throw badRequest("E-mail inválido.");
    const pwErr = validatePassword(body.password);
    if (pwErr) throw badRequest(pwErr);
    const name = body.name.trim();
    const establishmentName = body.establishmentName.trim();
    const city = (body.city ?? "").trim();
    if (establishmentName.length < 2) throw badRequest("Informe o nome da casa.");

    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as
      | { id: number }
      | undefined;
    if (existing) throw conflict("Este e-mail já está cadastrado.", "email_exists");

    const baseSlug = slugify(establishmentName) || "casa";
    let slug = baseSlug;
    for (let i = 2; i < 100; i++) {
      const hit = db.prepare("SELECT id FROM establishments WHERE slug = ?").get(slug) as
        | { id: number }
        | undefined;
      if (!hit) break;
      slug = `${baseSlug}-${i}`;
    }

    const passwordHash = hashPassword(body.password);
    const now = nowIso();
    const userId = transaction(db, () => {
      const userRes = db
        .prepare("INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)")
        .run(name, email, passwordHash, now);
      const userId = Number(userRes.lastInsertRowid);
      db.prepare(
        `INSERT INTO establishments (owner_user_id, name, slug, city, whatsapp, is_open, service_fee_percent, kds_attention_min, kds_late_min, created_at)
         VALUES (?, ?, ?, ?, NULL, 1, 0, 10, 20, ?)`,
      ).run(userId, establishmentName, slug, city, now);
      return userId;
    });

    const token = createSession(db, userId);
    setSessionCookie(reply, token);
    const user = db
      .prepare("SELECT id, name, email, created_at FROM users WHERE id = ?")
      .get(userId) as { id: number; name: string; email: string; created_at: string };
    return reply.status(201).send({ user: safeUser(user) });
  });

  app.post("/api/auth/login", authLimit(app), async (req, reply) => {
    const body = loginSchema.parse(req.body);
    const email = normalizeEmail(body.email);
    const row = db
      .prepare("SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?")
      .get(email) as
      | { id: number; name: string; email: string; password_hash: string; created_at: string }
      | undefined;
    // same message to avoid leaking existence
    if (!row || !verifyPassword(body.password, row.password_hash)) {
      throw unauthorized("E-mail ou senha incorretos.");
    }
    const token = createSession(db, row.id);
    setSessionCookie(reply, token);
    return reply.send({ user: safeUser(row) });
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const token = req.cookies[getCookieName()];
    deleteSession(db, token);
    clearSessionCookie(reply);
    return reply.send({ ok: true });
  });

  app.get("/api/auth/me", async (req, reply) => {
    const session = getSessionUser(db, req.cookies[getCookieName()]);
    if (!session) return reply.send({ user: null, establishment: null });
    const user = db
      .prepare("SELECT id, name, email, created_at FROM users WHERE id = ?")
      .get(session.userId) as
      | { id: number; name: string; email: string; created_at: string }
      | undefined;
    if (!user) {
      clearSessionCookie(reply);
      return reply.send({ user: null, establishment: null });
    }
    const est = db
      .prepare(
        "SELECT id, name, slug, city, whatsapp, is_open, service_fee_percent, kds_attention_min, kds_late_min, created_at FROM establishments WHERE owner_user_id = ?",
      )
      .get(user.id) as Record<string, unknown> | undefined;
    return reply.send({
      user: safeUser(user),
      establishment: est
        ? {
            id: est.id,
            name: est.name,
            slug: est.slug,
            city: est.city,
            whatsapp: est.whatsapp ?? null,
            isOpen: Boolean(est.is_open),
            serviceFeePercent: est.service_fee_percent,
            kdsAttentionMin: est.kds_attention_min,
            kdsLateMin: est.kds_late_min,
            createdAt: est.created_at,
          }
        : null,
    });
  });

  app.post("/api/auth/forgot-password", authLimit(app), async (req, reply) => {
    const body = forgotSchema.parse(req.body);
    const email = normalizeEmail(body.email);
    // Always respond ok to avoid account enumeration
    const user = db.prepare("SELECT id, name, email FROM users WHERE email = ?").get(email) as
      | { id: number; name: string; email: string }
      | undefined;
    if (user) {
      const rawToken = createToken(32);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      db.prepare("DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL").run(user.id);
      db.prepare(
        "INSERT INTO password_resets (user_id, token_hash, expires_at, used_at, created_at) VALUES (?, ?, ?, NULL, ?)",
      ).run(user.id, tokenHash, expiresAt, nowIso());
      const resetUrl = `${app.deps.config.baseUrl}/redefinir-senha?token=${encodeURIComponent(rawToken)}`;
      const mail = buildPasswordResetEmail({ name: user.name, resetUrl, expiresMinutes: 60 });
      await app.deps.mailer.send({ to: user.email, ...mail });
    }
    return reply.send({
      ok: true,
      message: "Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.",
    });
  });

  app.post("/api/auth/reset-password", authLimit(app), async (req, reply) => {
    const body = resetSchema.parse(req.body);
    const pwErr = validatePassword(body.password);
    if (pwErr) throw badRequest(pwErr);
    const tokenHash = hashToken(body.token);
    const row = db
      .prepare(
        `SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at
         FROM password_resets pr WHERE pr.token_hash = ?`,
      )
      .get(tokenHash) as
      | { id: number; user_id: number; expires_at: string; used_at: string | null }
      | undefined;
    if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      throw badRequest("Este link de redefinição é inválido ou expirou.", "reset_invalid");
    }
    const passwordHash = hashPassword(body.password);
    transaction(db, () => {
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, row.user_id);
      db.prepare("UPDATE password_resets SET used_at = ? WHERE id = ?").run(nowIso(), row.id);
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.user_id);
    });
    return reply.send({ ok: true, message: "Senha redefinida. Entre com a nova senha." });
  });

  app.post("/api/auth/change-password", authLimit(app), async (req, reply) => {
    const session = requireAuth(db, req);
    const body = changePasswordSchema.parse(req.body);
    const pwErr = validatePassword(body.newPassword);
    if (pwErr) throw badRequest(pwErr);
    const user = db
      .prepare("SELECT id, password_hash FROM users WHERE id = ?")
      .get(session.userId) as { id: number; password_hash: string } | undefined;
    if (!user || !verifyPassword(body.currentPassword, user.password_hash)) {
      throw badRequest("Senha atual incorreta.");
    }
    const passwordHash = hashPassword(body.newPassword);
    transaction(db, () => {
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, user.id);
      db.prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?").run(
        user.id,
        session.sessionId,
      );
    });
    return reply.send({ ok: true });
  });

  app.post("/api/auth/delete-account", authLimit(app), async (req, reply) => {
    const session = requireAuth(db, req);
    const body = deleteAccountSchema.parse(req.body);
    const user = db
      .prepare("SELECT id, password_hash FROM users WHERE id = ?")
      .get(session.userId) as { id: number; password_hash: string } | undefined;
    if (!user || !verifyPassword(body.password, user.password_hash)) {
      throw badRequest("Senha incorreta.");
    }
    db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
    clearSessionCookie(reply);
    return reply.send({ ok: true });
  });
}
