import type { Db } from "../db/database.js";
import {
  summarizePayments,
  type PaymentKind,
  type PaymentMethod,
  type PaymentStatus,
  type PaymentSummary,
} from "../domain/payments.js";

export interface MappedPayment {
  id: number;
  orderId: number;
  method: PaymentMethod;
  kind: PaymentKind;
  amountCents: number;
  installmentNumber: number | null;
  installmentsTotal: number | null;
  dueDate: string | null;
  status: PaymentStatus;
  paidAt: string | null;
  receiptCode: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export function mapPayment(row: Record<string, unknown>): MappedPayment {
  return {
    id: Number(row.id),
    orderId: Number(row.order_id),
    method: String(row.method) as PaymentMethod,
    kind: String(row.kind) as PaymentKind,
    amountCents: Number(row.amount_cents),
    installmentNumber: row.installment_number === null ? null : Number(row.installment_number),
    installmentsTotal: row.installments_total === null ? null : Number(row.installments_total),
    dueDate: row.due_date ? String(row.due_date) : null,
    status: String(row.status) as PaymentStatus,
    paidAt: row.paid_at ? String(row.paid_at) : null,
    receiptCode: String(row.receipt_code),
    note: row.note ? String(row.note) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function loadOrderPayments(db: Db, orderId: number): MappedPayment[] {
  const rows = db
    .prepare(
      `SELECT * FROM payments
       WHERE order_id = ?
       ORDER BY COALESCE(installment_number, 0) ASC, id ASC`,
    )
    .all(orderId) as Array<Record<string, unknown>>;
  return rows.map(mapPayment);
}

export function loadOrderPaymentData(
  db: Db,
  orderId: number,
  totalCents: number,
): { payments: MappedPayment[]; paymentSummary: PaymentSummary } {
  const payments = loadOrderPayments(db, orderId);
  const paymentSummary = summarizePayments(totalCents, payments);
  return { payments, paymentSummary };
}

export function loadPaidCentsByOrders(db: Db, orderIds: number[]): Map<number, number> {
  const map = new Map<number, number>();
  if (orderIds.length === 0) return map;
  const placeholders = orderIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT order_id, COALESCE(SUM(amount_cents), 0) as paid_cents
       FROM payments
       WHERE order_id IN (${placeholders}) AND status = 'pago'
       GROUP BY order_id`,
    )
    .all(...orderIds) as Array<{ order_id: number; paid_cents: number }>;
  for (const r of rows) {
    map.set(Number(r.order_id), Number(r.paid_cents));
  }
  return map;
}
