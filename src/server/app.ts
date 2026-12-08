import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import websocket from "@fastify/websocket";
import path from "node:path";
import fs from "node:fs";
import { ZodError } from "zod";
import type { AppConfig } from "./config.js";
import { openDatabase, migrate, resetDatabaseFile, type Db } from "./db/database.js";
import { createMailer, type Mailer } from "./lib/mailer.js";
import { AppError } from "./lib/errors.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerEstablishmentRoutes } from "./routes/establishment.js";
import { registerMenuRoutes } from "./routes/menu.js";
import { registerTableRoutes } from "./routes/tables.js";
import { registerOrderRoutes } from "./routes/orders.js";
import { registerPaymentRoutes } from "./routes/payments.js";
import { registerPublicRoutes } from "./routes/public.js";
import { registerReportRoutes } from "./routes/reports.js";
import { registerUploadRoutes } from "./routes/uploads.js";
import { createWsHub, registerWsRoutes, type WsHub } from "./ws/hub.js";
import { seedDemo } from "./db/seed.js";

export interface AppDeps {
  config: AppConfig;
  db: Db;
  mailer: Mailer;
  wsHub: WsHub;
}

declare module "fastify" {
  interface FastifyInstance {
    deps: AppDeps;
  }
  interface FastifyRequest {
    userId?: number;
    establishmentId?: number;
  }
}

export async function buildApp(config: AppConfig): Promise<FastifyInstance> {
  if (config.resetDb) {
    resetDatabaseFile(config.dbPath);
  }
  const db = openDatabase(config.dbPath);
  const migrationsDir = path.resolve(process.cwd(), "migrations");
  migrate(db, migrationsDir);
  const mailer = createMailer(config);
  const wsHub = createWsHub();

  if (config.seed) {
    seedDemo(db, config);
  }

  const app = Fastify({
    logger: config.nodeEnv !== "test",
    bodyLimit: 1024 * 1024, // 1MB default (uploads handled by multipart)
    trustProxy: false,
  });

  app.decorate("deps", { config, db, mailer, wsHub } as AppDeps);

  await app.register(cookie, {
    secret: config.sessionSecret,
    hook: "onRequest",
  });

  // Limite só nas rotas sensíveis (login, cadastro, senha, pedido público), declarado por rota.
  // Um limite global por IP derrubaria uma lanchonete inteira: todos os clientes usam o mesmo Wi-Fi.
  await app.register(rateLimit, {
    global: false,
    max: config.rateLimitPerMinute,
    timeWindow: "1 minute",
    keyGenerator: (req) => {
      // rate limit by IP; for auth routes we also check in-handler
      return req.ip ?? "unknown";
    },
    errorResponseBuilder: () => ({
      error: "rate_limited",
      message: "Muitas tentativas. Tente de novo em instantes.",
      tip: "Aguarde um minuto antes de tentar outra vez.",
    }),
  });

  await app.register(multipart, {
    limits: {
      fileSize: 1024 * 1024, // 1MB
      files: 1,
      fields: 10,
    },
  });

  await app.register(websocket);

  // Security headers
  app.addHook("onSend", async (req, reply, payload) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    reply.header("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
    reply.header("Cross-Origin-Opener-Policy", "same-origin");
    reply.header("Cross-Origin-Resource-Policy", "same-site");
    // CSP: allow self; inline styles needed for Tailwind/Vite? no, built CSS is external.
    // Allow data: images for QR/SVG previews and blob: not needed. fonts self.
    // For Vite dev, we'd need looser CSP, but prod serves build.
    const isDev = config.nodeEnv === "development";
    const scriptSrc = isDev ? "'self' 'unsafe-inline'" : "'self'";
    const styleSrc = "'self' 'unsafe-inline'"; // Tailwind injects styles; inline style attrs used sparingly
    const connectSrc = isDev
      ? "'self' ws://127.0.0.1:* ws://localhost:* http://127.0.0.1:* http://localhost:*"
      : "'self'";
    const imgSrc = "'self' data: blob:";
    reply.header(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        `script-src ${scriptSrc}`,
        `style-src ${styleSrc}`,
        "font-src 'self' data:",
        `img-src ${imgSrc}`,
        `connect-src ${connectSrc}`,
        "worker-src 'self'",
        "manifest-src 'self'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ].join("; "),
    );
    return payload;
  });

  // Origin check for mutations
  app.addHook("preHandler", async (req, _reply) => {
    const method = req.method.toUpperCase();
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) return;
    // Allow public order creation and tracking endpoints? they are POST but come from customer; still same-origin browser.
    // WebSocket upgrade not here.
    const origin = req.headers.origin;
    const host = req.headers.host;
    if (!origin) {
      // Non-browser clients (tests with inject) may omit Origin; allow if no origin and host present (inject sets host).
      // But for security in browser, Origin is sent on POST. We'll allow missing origin only in test.
      if (config.nodeEnv === "test") return;
      // For same-origin requests some browsers may omit; be conservative: allow if sec-fetch-site is same-origin
      const sfs = req.headers["sec-fetch-site"];
      if (sfs === "same-origin" || sfs === "same-site" || sfs === "none") return;
      // If no origin and not test, reject to be safe for cookie-authenticated mutations.
      // But this breaks non-browser API use; our product is browser-only.
      throw new AppError(403, "origin_invalida", "Origem da requisição inválida.");
    }
    let allowed = false;
    try {
      const o = new URL(origin);
      const base = new URL(config.baseUrl);
      allowed = o.host === base.host;
      if (!allowed && host) allowed = o.host === host;
      // allow localhost/127.0.0.1 equivalence in dev/test
      if (!allowed && (config.nodeEnv === "development" || config.nodeEnv === "test")) {
        const oHost = o.hostname;
        const bHost = new URL(config.baseUrl).hostname;
        const reqHost = host?.split(":")[0] ?? "";
        allowed =
          (oHost === "localhost" || oHost === "127.0.0.1") &&
          (bHost === "localhost" ||
            bHost === "127.0.0.1" ||
            reqHost === "localhost" ||
            reqHost === "127.0.0.1");
      }
    } catch {
      allowed = false;
    }
    if (!allowed) {
      throw new AppError(
        403,
        "origin_invalida",
        "Origem da requisição inválida.",
        "Abra o Comandê pelo endereço oficial e tente de novo.",
      );
    }
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      const message = err.issues[0]?.message ?? "Dados inválidos.";
      return reply.status(400).send({
        error: "validation_error",
        message,
        tip: "Confira os campos destacados e tente de novo.",
        issues: err.issues,
      });
    }
    if (err instanceof AppError) {
      return reply
        .status(err.statusCode)
        .send({ error: err.code, message: err.message, ...(err.tip ? { tip: err.tip } : {}) });
    }
    if ((err as { code?: string }).code === "FST_REQ_FILE_TOO_LARGE") {
      return reply.status(400).send({
        error: "arquivo_grande",
        message: "A foto deve ter no máximo 1 MB.",
        tip: "Use uma imagem JPG, PNG ou WebP menor que 1 MB.",
      });
    }
    const statusCode = (err as { statusCode?: number }).statusCode;
    const errorCode =
      (err as { code?: string; error?: string }).code ?? (err as { error?: string }).error;
    if (
      statusCode === 429 ||
      errorCode === "rate_limited" ||
      errorCode === "FST_ERR_RATE_LIMITED"
    ) {
      return reply.status(429).send({
        error: "rate_limited",
        message: "Muitas tentativas. Tente de novo em instantes.",
        tip: "Aguarde um minuto antes de tentar outra vez.",
      });
    }
    req.log.error(err);
    return reply.status(500).send({
      error: "internal_error",
      message: "Algo deu errado do nosso lado.",
      tip: "Tente de novo. Se continuar, recarregue a página.",
    });
  });

  app.get("/api/health", async () => ({ ok: true }));

  registerWsRoutes(app);
  registerAuthRoutes(app);
  registerEstablishmentRoutes(app);
  registerMenuRoutes(app);
  registerTableRoutes(app);
  registerOrderRoutes(app);
  registerPaymentRoutes(app);
  registerPublicRoutes(app);
  registerReportRoutes(app);
  registerUploadRoutes(app);

  // Static uploads
  fs.mkdirSync(config.uploadDir, { recursive: true });
  await app.register(fastifyStatic, {
    root: config.uploadDir,
    prefix: "/uploads/",
    decorateReply: false,
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    },
  });

  // Serve built web
  const webDist = path.resolve(process.cwd(), "dist", "web");
  if (fs.existsSync(webDist)) {
    await app.register(fastifyStatic, {
      root: webDist,
      prefix: "/",
      wildcard: false,
      decorateReply: false,
    });
    // SPA fallback (non-API, non-uploads, non-ws)
    app.setNotFoundHandler(async (req, reply) => {
      if (
        req.url.startsWith("/api") ||
        req.url.startsWith("/ws") ||
        req.url.startsWith("/uploads")
      ) {
        return reply.status(404).send({ error: "not_found", message: "Não encontrado." });
      }
      return reply.type("text/html").send(fs.readFileSync(path.join(webDist, "index.html")));
    });
  } else {
    app.setNotFoundHandler(async (req, reply) => {
      if (
        req.url.startsWith("/api") ||
        req.url.startsWith("/ws") ||
        req.url.startsWith("/uploads")
      ) {
        return reply.status(404).send({ error: "not_found", message: "Não encontrado." });
      }
      return reply
        .status(404)
        .send({ error: "not_found", message: "Front não buildado. Rode npm run build." });
    });
  }

  app.addHook("onClose", async () => {
    db.close();
  });

  return app;
}
