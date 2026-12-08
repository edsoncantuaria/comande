import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireEstablishment } from "../lib/ownership.js";
import { badRequest, notFound } from "../lib/errors.js";
import { nowIso, transaction, type Db } from "../db/database.js";
import { dayKey } from "../domain/daily-number.js";
import {
  formatReceiptCode,
  PaymentDomainError,
  splitInstallments,
  summarizePayments,
  type PaymentKind,
  type PaymentStatus,
} from "../domain/payments.js";
import { loadOrderPaymentData, mapPayment, type MappedPayment } from "../lib/payment-helpers.js";
import { loadMappedOrder } from "./orders.js";

const createPaymentSchema = z.object({
  method: z.enum(["pix", "dinheiro", "cartao_debito", "cartao_credito"]),
  mode: z.enum(["integral", "metade", "valor", "parcelado"]),
  amountCents: z.number().int().positive("Informe um valor maior que zero.").optional(),
  installments: z
    .number()
    .int()
    .min(2, "Mínimo de 2 parcelas.")
    .max(12, "Máximo de 12 parcelas.")
    .optional(),
  firstDueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data de vencimento inválida.")
    .optional(),
  note: z.string().trim().max(200).optional(),
});

function ownOrder(db: Db, establishmentId: number, orderId: number) {
  const row = db
    .prepare(
      `SELECT o.*, t.name as table_name
       FROM orders o LEFT JOIN tables t ON t.id = o.table_id
       WHERE o.id = ? AND o.establishment_id = ?`,
    )
    .get(orderId, establishmentId) as Record<string, unknown> | undefined;
  if (!row) throw notFound("Pedido não encontrado.");
  return row;
}

function ownPayment(db: Db, orderId: number, paymentId: number) {
  const row = db
    .prepare("SELECT * FROM payments WHERE id = ? AND order_id = ?")
    .get(paymentId, orderId) as Record<string, unknown> | undefined;
  if (!row) throw notFound("Pagamento não encontrado.");
  return row;
}

function publishOrderUpdate(app: FastifyInstance, establishmentId: number, orderId: number) {
  const full = loadMappedOrder(app.deps.db, orderId);
  if (!full) return null;
  app.deps.wsHub.publishToEstablishment(establishmentId, {
    type: "pedido.atualizado",
    order: full,
  });
  app.deps.wsHub.publishToOrder(String(full.publicToken), {
    type: "pedido.atualizado",
    order: {
      id: full.id,
      dailyNumber: full.dailyNumber,
      status: full.status,
      origin: full.origin,
      customerName: full.customerName,
      note: full.note,
      totalCents: full.totalCents,
      paymentSummary: full.paymentSummary,
      createdAt: full.createdAt,
      preparingAt: full.preparingAt,
      readyAt: full.readyAt,
      deliveredAt: full.deliveredAt,
      canceledAt: full.canceledAt,
      cancelReason: full.cancelReason,
      tableName: full.tableName,
      items: full.items,
    },
  });
  return full;
}

export function registerPaymentRoutes(app: FastifyInstance): void {
  const db = app.deps.db;

  app.get("/api/orders/:id/payments", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const orderId = Number((req.params as { id: string }).id);
    const order = ownOrder(db, establishmentId, orderId);
    return loadOrderPaymentData(db, orderId, Number(order.total_cents));
  });

  app.post("/api/orders/:id/payments", async (req, reply) => {
    const { establishmentId } = requireEstablishment(db, req);
    const orderId = Number((req.params as { id: string }).id);
    const body = createPaymentSchema.parse(req.body);
    const now = nowIso();
    const today = dayKey(new Date(now), app.deps.config.timezone);
    const note = body.note?.trim() || null;

    const createdIds = transaction(db, () => {
      const order = ownOrder(db, establishmentId, orderId);
      if (order.status === "cancelado") {
        throw badRequest("Não é possível registrar pagamento em pedido cancelado.");
      }
      const totalCents = Number(order.total_cents);
      const existing = db
        .prepare("SELECT status, amount_cents FROM payments WHERE order_id = ?")
        .all(orderId) as Array<{ status: string; amount_cents: number }>;
      const summary = summarizePayments(totalCents, existing);
      const remaining = summary.remainingCents;
      if (remaining <= 0) {
        throw badRequest("Este pedido já está totalmente pago.");
      }

      const toInsert: Array<{
        kind: PaymentKind;
        amountCents: number;
        installmentNumber: number | null;
        installmentsTotal: number | null;
        dueDate: string | null;
        status: PaymentStatus;
        paidAt: string | null;
      }> = [];

      if (body.mode === "integral") {
        toInsert.push({
          kind: "integral",
          amountCents: remaining,
          installmentNumber: null,
          installmentsTotal: null,
          dueDate: null,
          status: "pago",
          paidAt: now,
        });
      } else if (body.mode === "metade") {
        const half = Math.round(remaining / 2);
        toInsert.push({
          kind: half === remaining ? "integral" : "parcial",
          amountCents: half,
          installmentNumber: null,
          installmentsTotal: null,
          dueDate: null,
          status: "pago",
          paidAt: now,
        });
      } else if (body.mode === "valor") {
        if (body.amountCents === undefined) {
          throw badRequest("Informe o valor do pagamento.");
        }
        if (body.amountCents > remaining) {
          throw badRequest("O valor informado é maior que o restante a pagar.");
        }
        toInsert.push({
          kind: body.amountCents === remaining ? "integral" : "parcial",
          amountCents: body.amountCents,
          installmentNumber: null,
          installmentsTotal: null,
          dueDate: null,
          status: "pago",
          paidAt: now,
        });
      } else {
        if (body.installments === undefined) {
          throw badRequest("Informe o número de parcelas (2 a 12).");
        }
        let plan;
        try {
          plan = splitInstallments(remaining, body.installments, body.firstDueDate ?? today);
        } catch (e) {
          if (e instanceof PaymentDomainError) throw badRequest(e.message);
          throw e;
        }
        for (let i = 0; i < plan.length; i++) {
          const p = plan[i]!;
          toInsert.push({
            kind: "parcela",
            amountCents: p.amountCents,
            installmentNumber: p.installmentNumber,
            installmentsTotal: p.installmentsTotal,
            dueDate: p.dueDate,
            status: i === 0 ? "pago" : "pendente",
            paidAt: i === 0 ? now : null,
          });
        }
      }

      const insertStmt = db.prepare(
        `INSERT INTO payments (
          order_id, method, kind, amount_cents, installment_number, installments_total,
          due_date, status, paid_at, receipt_code, note, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      const updateCodeStmt = db.prepare("UPDATE payments SET receipt_code = ? WHERE id = ?");

      const ids: number[] = [];
      for (const row of toInsert) {
        const tmpCode = `TMP-${crypto.randomUUID()}`;
        const info = insertStmt.run(
          orderId,
          body.method,
          row.kind,
          row.amountCents,
          row.installmentNumber,
          row.installmentsTotal,
          row.dueDate,
          row.status,
          row.paidAt,
          tmpCode,
          note,
          now,
          now,
        );
        const newId = Number(info.lastInsertRowid);
        updateCodeStmt.run(formatReceiptCode(newId), newId);
        ids.push(newId);
      }
      return ids;
    });

    const fullOrder = publishOrderUpdate(app, establishmentId, orderId);
    const { payments, paymentSummary } = loadOrderPaymentData(
      db,
      orderId,
      Number(fullOrder?.totalCents ?? 0),
    );
    const idSet = new Set(createdIds);
    const created: MappedPayment[] = payments.filter((p) => idSet.has(p.id));

    return reply.status(201).send({
      created,
      payments,
      paymentSummary,
      order: fullOrder,
    });
  });

  app.post("/api/orders/:id/payments/:paymentId/baixar", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const { id, paymentId } = req.params as { id: string; paymentId: string };
    const orderId = Number(id);
    const pId = Number(paymentId);
    const now = nowIso();

    transaction(db, () => {
      ownOrder(db, establishmentId, orderId);
      const payment = ownPayment(db, orderId, pId);
      if (payment.status !== "pendente") {
        throw badRequest("Apenas pagamentos pendentes podem receber baixa.");
      }
      db.prepare(
        "UPDATE payments SET status = 'pago', paid_at = ?, updated_at = ? WHERE id = ?",
      ).run(now, now, pId);
    });

    const fullOrder = publishOrderUpdate(app, establishmentId, orderId);
    const updatedRow = ownPayment(db, orderId, pId);
    const { payments, paymentSummary } = loadOrderPaymentData(
      db,
      orderId,
      Number(fullOrder?.totalCents ?? 0),
    );
    return {
      payment: mapPayment(updatedRow),
      payments,
      paymentSummary,
      order: fullOrder,
    };
  });

  app.post("/api/orders/:id/payments/:paymentId/estornar", async (req) => {
    const { establishmentId } = requireEstablishment(db, req);
    const { id, paymentId } = req.params as { id: string; paymentId: string };
    const orderId = Number(id);
    const pId = Number(paymentId);
    const now = nowIso();

    transaction(db, () => {
      ownOrder(db, establishmentId, orderId);
      const payment = ownPayment(db, orderId, pId);
      if (payment.status !== "pago") {
        throw badRequest("Apenas pagamentos recebidos podem ser estornados.");
      }
      db.prepare("UPDATE payments SET status = 'estornado', updated_at = ? WHERE id = ?").run(
        now,
        pId,
      );
    });

    const fullOrder = publishOrderUpdate(app, establishmentId, orderId);
    const updatedRow = ownPayment(db, orderId, pId);
    const { payments, paymentSummary } = loadOrderPaymentData(
      db,
      orderId,
      Number(fullOrder?.totalCents ?? 0),
    );
    return {
      payment: mapPayment(updatedRow),
      payments,
      paymentSummary,
      order: fullOrder,
    };
  });

  app.get("/api/orders/:id/payments/:paymentId/recibo", async (req) => {
    const { establishmentId, est } = requireEstablishment(db, req);
    const { id, paymentId } = req.params as { id: string; paymentId: string };
    const orderId = Number(id);
    const pId = Number(paymentId);
    const order = ownOrder(db, establishmentId, orderId);
    const paymentRow = ownPayment(db, orderId, pId);
    const payment = mapPayment(paymentRow);
    const { paymentSummary } = loadOrderPaymentData(db, orderId, Number(order.total_cents));

    return {
      receipt: {
        receiptCode: payment.receiptCode,
        status: payment.status,
        method: payment.method,
        kind: payment.kind,
        amountCents: payment.amountCents,
        installmentNumber: payment.installmentNumber,
        installmentsTotal: payment.installmentsTotal,
        dueDate: payment.dueDate,
        paidAt: payment.paidAt,
        createdAt: payment.createdAt,
        note: payment.note,
        establishment: {
          name: String(est.name),
          city: String(est.city ?? ""),
          whatsapp: est.whatsapp ? String(est.whatsapp) : null,
        },
        order: {
          id: Number(order.id),
          dailyNumber: Number(order.daily_number),
          origin: String(order.origin),
          tableName: order.table_name ? String(order.table_name) : null,
          customerName: order.customer_name ? String(order.customer_name) : null,
          totalCents: paymentSummary.totalCents,
          paidCents: paymentSummary.paidCents,
          remainingCents: paymentSummary.remainingCents,
          paymentStatus: paymentSummary.status,
        },
      },
    };
  });
}
