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
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const root = process.cwd();
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? "127.0.0.1",
    nodeEnv: env.NODE_ENV ?? "development",
    dbPath: env.AZRIK_DB_PATH
      ? path.resolve(env.AZRIK_DB_PATH)
      : env.COMANDE_DB_PATH
        ? path.resolve(env.COMANDE_DB_PATH)
        : path.resolve(root, "data", "azrik.sqlite"),
    baseUrl: env.AZRIK_BASE_URL ?? env.COMANDE_BASE_URL ?? `http://127.0.0.1:${env.PORT ?? 3000}`,
    sessionSecret:
      env.AZRIK_SESSION_SECRET ??
      env.COMANDE_SESSION_SECRET ??
      "dev-secret-azrik-trocar-em-producao",
    rateLimitPerMinute: Number(env.AZRIK_RATE_LIMIT ?? env.COMANDE_RATE_LIMIT ?? 10),
    orderRateLimitPerMinute: Number(
      env.AZRIK_ORDER_RATE_LIMIT ?? env.COMANDE_ORDER_RATE_LIMIT ?? 30,
    ),
    orderCooldownSeconds: Number(
      env.AZRIK_ORDER_COOLDOWN_SECONDS ?? env.COMANDE_ORDER_COOLDOWN_SECONDS ?? 20,
    ),
    mailMode: (env.AZRIK_MAIL_MODE as "smtp" | "log") ?? (env.SMTP_HOST ? "smtp" : "log"),
    smtpHost: env.SMTP_HOST ?? "",
    smtpPort: Number(env.SMTP_PORT ?? 587),
    smtpUser: env.SMTP_USER ?? "",
    smtpPass: env.SMTP_PASS ?? "",
    smtpFrom: env.SMTP_FROM ?? "Azrik <nao-responda@azrik.local>",
    resetDb: (env.AZRIK_RESET_DB ?? env.COMANDE_RESET_DB) === "1",
    seed: (env.AZRIK_SEED ?? env.COMANDE_SEED) === "1",
    uploadDir: env.AZRIK_UPLOAD_DIR
      ? path.resolve(env.AZRIK_UPLOAD_DIR)
      : env.COMANDE_UPLOAD_DIR
        ? path.resolve(env.COMANDE_UPLOAD_DIR)
        : path.resolve(root, "data", "uploads"),
    timezone: env.AZRIK_TIMEZONE ?? env.COMANDE_TIMEZONE ?? "America/Sao_Paulo",
  };
}
