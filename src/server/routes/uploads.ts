import type { FastifyInstance } from "fastify";
import { requireEstablishment } from "../lib/ownership.js";
import { badRequest, notFound } from "../lib/errors.js";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ALLOWED = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

function detectImageType(buf: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  )
    return "image/png";
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  )
    return "image/webp";
  return null;
}

export function registerUploadRoutes(app: FastifyInstance): void {
  const db = app.deps.db;

  app.post("/api/items/:id/photo", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const itemId = Number((req.params as { id: string }).id);
    const item = db
      .prepare("SELECT * FROM menu_items WHERE id = ? AND establishment_id = ?")
      .get(itemId, establishmentId) as Record<string, unknown> | undefined;
    if (!item) throw notFound("Item não encontrado.");

    const file = await req.file();
    if (!file) throw badRequest("Envie uma imagem JPG, PNG ou WebP.");

    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of file.file) {
      total += chunk.length;
      if (total > 1024 * 1024) {
        file.file.resume();
        throw badRequest("A foto deve ter no máximo 1 MB.");
      }
      chunks.push(Buffer.from(chunk));
    }
    const buf = Buffer.concat(chunks);
    if (buf.length === 0) throw badRequest("Arquivo vazio.");

    const detected = detectImageType(buf);
    if (!detected) throw badRequest("Formato inválido. Use JPG, PNG ou WebP.");
    // also ensure mime is not wildly different if provided
    if (
      file.mimetype &&
      !ALLOWED.has(file.mimetype) &&
      file.mimetype !== "application/octet-stream"
    ) {
      // allow but prefer signature; signature is source of truth
    }

    // Resize/reduce with sharp
    const sharpMod = await import("sharp");
    const sharp = sharpMod.default;
    const pipeline = sharp(buf, { failOn: "error" })
      .rotate()
      .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true });
    let out: Buffer;
    let ext: string;
    if (detected === "image/jpeg") {
      out = await pipeline.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
      ext = "jpg";
    } else if (detected === "image/png") {
      out = await pipeline.png({ compressionLevel: 9 }).toBuffer();
      ext = "png";
    } else {
      out = await pipeline.webp({ quality: 82 }).toBuffer();
      ext = "webp";
    }
    // final size guard
    if (out.length > 1024 * 1024) {
      // try harder for jpeg/webp
      if (detected === "image/jpeg")
        out = await sharp(buf)
          .rotate()
          .resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 72 })
          .toBuffer();
      else if (detected === "image/webp")
        out = await sharp(buf)
          .rotate()
          .resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true })
          .webp({ quality: 70 })
          .toBuffer();
    }
    if (out.length > 1024 * 1024)
      throw badRequest("A foto continua grande após redução. Use uma imagem menor.");

    fs.mkdirSync(app.deps.config.uploadDir, { recursive: true });
    const name = `item-${itemId}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    const filePath = path.join(app.deps.config.uploadDir, name);
    fs.writeFileSync(filePath, out);

    // remove old photo
    const old = item.photo_path ? String(item.photo_path) : null;
    if (old) {
      const oldPath = path.join(app.deps.config.uploadDir, old);
      if (oldPath.startsWith(app.deps.config.uploadDir) && fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch {
          /* ignore */
        }
      }
    }

    db.prepare("UPDATE menu_items SET photo_path = ? WHERE id = ?").run(name, itemId);
    return { ok: true, photoUrl: `/uploads/${name}` };
  });

  app.delete("/api/items/:id/photo", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const itemId = Number((req.params as { id: string }).id);
    const item = db
      .prepare("SELECT * FROM menu_items WHERE id = ? AND establishment_id = ?")
      .get(itemId, establishmentId) as Record<string, unknown> | undefined;
    if (!item) throw notFound("Item não encontrado.");
    const old = item.photo_path ? String(item.photo_path) : null;
    if (old) {
      const oldPath = path.join(app.deps.config.uploadDir, old);
      if (oldPath.startsWith(app.deps.config.uploadDir) && fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch {
          /* ignore */
        }
      }
    }
    db.prepare("UPDATE menu_items SET photo_path = NULL WHERE id = ?").run(itemId);
    return { ok: true };
  });
}
