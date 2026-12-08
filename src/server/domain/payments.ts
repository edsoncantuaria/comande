export type PaymentMethod = "pix" | "dinheiro" | "cartao_debito" | "cartao_credito";
export type PaymentKind = "integral" | "parcial" | "parcela";
export type PaymentStatus = "pago" | "pendente" | "estornado";
export type OrderPaymentStatus = "pendente" | "parcial" | "pago";

export interface InstallmentPlan {
  installmentNumber: number;
  installmentsTotal: number;
  amountCents: number;
  dueDate: string;
}

export interface PaymentSummary {
  totalCents: number;
  paidCents: number;
  remainingCents: number;
  status: OrderPaymentStatus;
}

export class PaymentDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentDomainError";
  }
}

export function formatReceiptCode(id: number): string {
  return `RCB-${String(id).padStart(6, "0")}`;
}

export function addMonthsClamped(isoDate: string, monthsToAdd: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new PaymentDomainError("Data de vencimento inválida. Use o formato AAAA-MM-DD.");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new PaymentDomainError("Data de vencimento inválida.");
  }

  const totalMonths = month - 1 + monthsToAdd;
  const targetYear = year + Math.floor(totalMonths / 12);
  const targetMonth = (((totalMonths % 12) + 12) % 12) + 1;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDay);

  return `${String(targetYear).padStart(4, "0")}-${String(targetMonth).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export function splitInstallments(
  totalCents: number,
  n: number,
  firstDueDate: string,
): InstallmentPlan[] {
  if (!Number.isInteger(totalCents) || totalCents <= 0) {
    throw new PaymentDomainError("Valor para parcelamento deve ser maior que zero.");
  }
  if (!Number.isInteger(n) || n < 2 || n > 12) {
    throw new PaymentDomainError("O parcelamento deve ter entre 2 e 12 parcelas.");
  }
  if (totalCents < n) {
    throw new PaymentDomainError("O valor restante é muito pequeno para esse número de parcelas.");
  }

  const base = Math.floor(totalCents / n);
  const remainder = totalCents - base * n;
  const result: InstallmentPlan[] = [];

  for (let i = 0; i < n; i++) {
    const amountCents = i === n - 1 ? base + remainder : base;
    result.push({
      installmentNumber: i + 1,
      installmentsTotal: n,
      amountCents,
      dueDate: addMonthsClamped(firstDueDate, i),
    });
  }

  return result;
}

export function paymentStatus(paidCents: number, totalCents: number): OrderPaymentStatus {
  if (totalCents <= 0 || paidCents >= totalCents) return "pago";
  if (paidCents > 0) return "parcial";
  return "pendente";
}

export function summarizePayments(
  totalCents: number,
  payments: Array<{ status: string; amountCents?: number; amount_cents?: number }>,
): PaymentSummary {
  let paidCents = 0;
  for (const p of payments) {
    if (p.status === "pago") {
      paidCents += Number(p.amountCents ?? p.amount_cents ?? 0);
    }
  }
  const remainingCents = Math.max(0, totalCents - paidCents);
  return {
    totalCents,
    paidCents,
    remainingCents,
    status: paymentStatus(paidCents, totalCents),
  };
}
