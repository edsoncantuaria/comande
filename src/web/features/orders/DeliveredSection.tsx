import { formatBRL, formatDailyNumber, statusLabel } from "../../lib/format";
import { Button } from "../../ui/Button";
import type { Order } from "./order-types";

interface DeliveredSectionProps {
  orders: Order[];
  onPay: (order: Order) => void;
}

export function DeliveredSection({ orders, onPay }: DeliveredSectionProps) {
  if (orders.length === 0) return null;

  return (
    <section className="mt-8">
      <h2 className="font-display text-2xl mb-4">Entregues e cancelados</h2>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {orders.map((o) => (
          <div key={o.id} className="plate p-4 flex items-center justify-between gap-3">
            <div>
              <p className="font-display font-extrabold text-lg tabular-nums">
                {formatDailyNumber(o.dailyNumber)} · {o.tableName || o.customerName || "Pedido"}
              </p>
              <p className="text-xs font-bold text-[var(--ink-muted)]">
                {statusLabel(o.status)}
                {o.cancelReason ? ` — ${o.cancelReason}` : ""}
                {o.status !== "cancelado" && o.paymentSummary
                  ? ` · ${
                      o.paymentSummary.status === "pago"
                        ? "Pago"
                        : `Falta ${formatBRL(o.paymentSummary.remainingCents)}`
                    }`
                  : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold tabular-nums">{formatBRL(o.totalCents)}</span>
              {o.status !== "cancelado" && (
                <Button size="sm" variant="ghost" onClick={() => onPay(o)}>
                  Receber
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
