export type OrderStatus = "novo" | "preparando" | "pronto" | "entregue" | "cancelado";

export type PaymentMethod = "pix" | "dinheiro" | "cartao_debito" | "cartao_credito";
export type PaymentKind = "integral" | "parcial" | "parcela";
export type PaymentStatus = "pago" | "pendente" | "estornado";
export type OrderPaymentStatus = "pendente" | "parcial" | "pago";

export interface OrderPayment {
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

export interface PaymentSummary {
  totalCents: number;
  paidCents: number;
  remainingCents: number;
  status: OrderPaymentStatus;
}

export interface ReceiptData {
  receiptCode: string;
  status: PaymentStatus;
  method: PaymentMethod;
  kind: PaymentKind;
  amountCents: number;
  installmentNumber: number | null;
  installmentsTotal: number | null;
  dueDate: string | null;
  paidAt: string | null;
  createdAt: string;
  note: string | null;
  establishment: {
    name: string;
    city: string;
    whatsapp: string | null;
  };
  order: {
    id: number;
    dailyNumber: number;
    origin: string;
    tableName: string | null;
    customerName: string | null;
    totalCents: number;
    paidCents: number;
    remainingCents: number;
    paymentStatus: OrderPaymentStatus;
  };
}

export interface OrderItem {
  id?: number;
  name: string;
  quantity: number;
  unitPriceCents?: number;
  optionsPriceCents?: number;
  lineTotalCents?: number;
  note: string | null;
  options: Array<{ groupName: string; optionName: string; priceCents: number }>;
}

export interface Order {
  id: number;
  dailyNumber: number;
  status: OrderStatus;
  origin: string;
  customerName: string | null;
  note: string | null;
  totalCents: number;
  createdAt: string;
  preparingAt?: string | null;
  readyAt?: string | null;
  deliveredAt?: string | null;
  canceledAt?: string | null;
  cancelReason?: string | null;
  tableName: string | null;
  publicToken?: string;
  paymentSummary?: PaymentSummary;
  payments?: OrderPayment[];
  items: OrderItem[];
}

export const ORDER_COLUMNS: Array<{ status: OrderStatus; title: string }> = [
  { status: "novo", title: "Novos" },
  { status: "preparando", title: "Preparando" },
  { status: "pronto", title: "Prontos" },
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  cartao_debito: "Cartão débito",
  cartao_credito: "Cartão crédito",
};

export function parseBRLToCents(raw: string): number {
  const cleaned = raw.trim().replace(/[^\d.,]/g, "");
  if (!cleaned) return 0;
  const normalized = cleaned.includes(",") ? cleaned.replace(/\./g, "").replace(",", ".") : cleaned;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

export function formatDateBR(isoDate: string | null): string {
  if (!isoDate) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function previewInstallments(
  remainingCents: number,
  count: number,
  firstDueDate: string,
): Array<{ number: number; total: number; amountCents: number; dueDate: string }> {
  if (remainingCents <= 0 || count < 2 || count > 12) return [];
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(firstDueDate);
  if (!match) return [];
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const base = Math.floor(remainingCents / count);
  const rem = remainingCents - base * count;
  const list: Array<{ number: number; total: number; amountCents: number; dueDate: string }> = [];
  for (let i = 0; i < count; i++) {
    const totalMonths = month - 1 + i;
    const tYear = year + Math.floor(totalMonths / 12);
    const tMonth = (((totalMonths % 12) + 12) % 12) + 1;
    const lastDay = new Date(Date.UTC(tYear, tMonth, 0)).getUTCDate();
    const clampedDay = Math.min(day, lastDay);
    const dueDate = `${String(tYear).padStart(4, "0")}-${String(tMonth).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
    list.push({
      number: i + 1,
      total: count,
      amountCents: i === count - 1 ? base + rem : base,
      dueDate,
    });
  }
  return list;
}
