import path from "node:path";

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  dbPath: string;
  baseUrl: string;
  sessionSecret: string;
  rateLimitPerMinute: number;
  orderRateLimitPerMinute: number;
  orderCooldownSeconds: number;
  mailMode: "smtp" | "log";
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  resetDb: boolean;
  seed: boolean;
  uploadDir: string;
  timezone: string;
  trustProxy: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const root = process.cwd();
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? "127.0.0.1",
    nodeEnv: env.NODE_ENV ?? "development",
    dbPath: env.COMANDE_DB_PATH
      ? path.resolve(env.COMANDE_DB_PATH)
      : path.resolve(root, "data", "comande.sqlite"),
    baseUrl: env.COMANDE_BASE_URL ?? `http://127.0.0.1:${env.PORT ?? 3000}`,
    sessionSecret: env.COMANDE_SESSION_SECRET ?? "dev-secret-comande-trocar-em-producao",
    rateLimitPerMinute: Number(env.COMANDE_RATE_LIMIT ?? 10),
    orderRateLimitPerMinute: Number(env.COMANDE_ORDER_RATE_LIMIT ?? 30),
    orderCooldownSeconds: Number(env.COMANDE_ORDER_COOLDOWN_SECONDS ?? 20),
    mailMode: (env.COMANDE_MAIL_MODE as "smtp" | "log") ?? (env.SMTP_HOST ? "smtp" : "log"),
    smtpHost: env.SMTP_HOST ?? "",
    smtpPort: Number(env.SMTP_PORT ?? 587),
    smtpUser: env.SMTP_USER ?? "",
    smtpPass: env.SMTP_PASS ?? "",
    smtpFrom: env.SMTP_FROM ?? "Comandê <nao-responda@comande.local>",
    resetDb: env.COMANDE_RESET_DB === "1",
    seed: env.COMANDE_SEED === "1",
    uploadDir: env.COMANDE_UPLOAD_DIR
      ? path.resolve(env.COMANDE_UPLOAD_DIR)
      : path.resolve(root, "data", "uploads"),
    timezone: env.COMANDE_TIMEZONE ?? "America/Sao_Paulo",
    trustProxy: env.COMANDE_TRUST_PROXY === "1",
  };
}
