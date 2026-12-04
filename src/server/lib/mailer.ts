import nodemailer from "nodemailer";
import fs from "node:fs";
import path from "node:path";
import type { AppConfig } from "../config.js";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
  /** In log mode, returns the last sent messages for tests. */
  sent(): MailMessage[];
}

export function createMailer(config: AppConfig): Mailer {
  if (config.mailMode === "smtp") {
    const transport = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpPort === 465,
      auth: config.smtpUser ? { user: config.smtpUser, pass: config.smtpPass } : undefined,
    });
    const sent: MailMessage[] = [];
    return {
      async send(message) {
        await transport.sendMail({ from: config.smtpFrom, ...message });
        sent.push(message);
      },
      sent: () => sent,
    };
  }

  const sent: MailMessage[] = [];
  const logDir = path.resolve(path.dirname(config.dbPath), "mail");
  fs.mkdirSync(logDir, { recursive: true });
  return {
    async send(message) {
      sent.push(message);
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const name = `${stamp}-${Math.random().toString(16).slice(2)}.eml.txt`;
      const body = [
        `De: ${config.smtpFrom}`,
        `Para: ${message.to}`,
        `Assunto: ${message.subject}`,
        `Data: ${new Date().toISOString()}`,
        "",
        message.text,
        "",
        "--- HTML ---",
        message.html,
        "",
      ].join("\n");
      const file = path.join(logDir, name);
      fs.writeFileSync(file, body, "utf8");
      console.log(`[mail] ${message.to} — ${message.subject} (${file})`);
    },
    sent: () => sent,
  };
}

export function buildPasswordResetEmail(params: {
  name: string;
  resetUrl: string;
  expiresMinutes: number;
}): Pick<MailMessage, "subject" | "text" | "html"> {
  const subject = "Redefinição de senha — Comandê";
  const text = `Olá, ${params.name}.\n\nRecebemos um pedido para redefinir sua senha no Comandê.\n\nUse este link (válido por ${params.expiresMinutes} minutos, uso único):\n${params.resetUrl}\n\nSe você não pediu isso, ignore este e-mail.`;
  const html = `<!doctype html><html lang="pt-BR"><body style="font-family:Arial,sans-serif;color:#1F1713;background:#FAF6F0;padding:24px;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid rgba(31,23,19,.12);border-radius:16px;padding:24px;">
    <h1 style="font-size:22px;margin:0 0 12px;">Redefinição de senha</h1>
    <p>Olá, ${escapeHtml(params.name)}.</p>
    <p>Recebemos um pedido para redefinir sua senha no Comandê.</p>
    <p><a href="${escapeHtml(params.resetUrl)}" style="display:inline-block;background:#B84B1A;color:#fff;padding:12px 18px;border-radius:999px;text-decoration:none;font-weight:600;">Redefinir senha</a></p>
    <p style="color:#6E6259;font-size:14px;">O link vale por ${params.expiresMinutes} minutos e só pode ser usado uma vez. Se você não pediu isso, ignore este e-mail.</p>
    <p style="color:#6E6259;font-size:12px;word-break:break-all;">${escapeHtml(params.resetUrl)}</p>
  </div></body></html>`;
  return { subject, text, html };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
