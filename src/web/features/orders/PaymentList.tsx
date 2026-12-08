import { formatBRL } from "../../lib/format";
import { Button } from "../../ui/Button";
import { formatDateBR, PAYMENT_METHOD_LABELS, type OrderPayment } from "./order-types";

interface PaymentListProps {
  payments: OrderPayment[];
  loading: boolean;
  busyPaymentId: number | null;
  onSettle: (payment: OrderPayment) => void;
  onReceipt: (payment: OrderPayment) => void;
  onReverse: (payment: OrderPayment) => void;
}

export function PaymentList({
  payments,
  loading,
  busyPaymentId,
  onSettle,
  onReceipt,
  onReverse,
}: PaymentListProps) {
  return (
    <section className="grid gap-2.5">
      <h3 className="font-display text-base font-extrabold text-[var(--ink)] m-0">
        Pagamentos registrados
      </h3>
      {loading && payments.length === 0 ? (
        <p className="text-sm text-[var(--ink-muted)]">Carregando…</p>
      ) : payments.length === 0 ? (
        <p className="text-sm text-[var(--ink-muted)]">Nenhum pagamento registrado ainda.</p>
      ) : (
        <div className="grid gap-2.5">
          {payments.map((p) => (
            <div
              key={p.id}
              className="p-3 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-soft)] flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <strong className="text-sm tabular-nums">{formatBRL(p.amountCents)}</strong>
                  <span className="text-xs font-bold text-[var(--ink-muted)]">
                    · {PAYMENT_METHOD_LABELS[p.method]}
                  </span>
                  <span
                    className={`tag-tile ${
                      p.status === "pago"
                        ? "tag-tile--teal"
                        : p.status === "pendente"
                          ? "tag-tile--butter"
                          : "tag-tile--guava"
                    }`}
                  >
                    {p.status === "pago"
                      ? "Pago"
                      : p.status === "pendente"
                        ? "A vencer"
                        : "Estornado"}
                  </span>
                </div>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                  {p.receiptCode}
                  {p.installmentNumber !== null && p.installmentsTotal !== null
                    ? ` · Parcela ${p.installmentNumber}/${p.installmentsTotal}`
                    : ""}
                  {p.dueDate ? ` · Venc. ${formatDateBR(p.dueDate)}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {p.status === "pendente" && (
                  <Button
                    size="sm"
                    variant="teal"
                    loading={busyPaymentId === p.id}
                    onClick={() => onSettle(p)}
                  >
                    Dar baixa
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => onReceipt(p)}>
                  Ver recibo
                </Button>
                {p.status === "pago" && (
                  <Button
                    size="sm"
                    variant="wavy-danger"
                    disabled={busyPaymentId === p.id}
                    onClick={() => onReverse(p)}
                  >
                    Estornar
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
