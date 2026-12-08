import { formatBRL, formatDailyNumber, formatTimeAgo } from "../../lib/format";
import { Button } from "../../ui/Button";
import { IconArrowRight, IconCheck, IconClock } from "../../ui/Icons";
import { PriceTag } from "../../ui/PriceTag";
import type { Order, OrderStatus } from "./order-types";

interface OrderCardProps {
  order: Order;
  isNew: boolean;
  busy: boolean;
  onMove: (order: Order, next: OrderStatus) => void;
  onCancel: (order: Order) => void;
  onPay: (order: Order) => void;
}

export function OrderCard({ order, isNew, busy, onMove, onCancel, onPay }: OrderCardProps) {
  const pay = order.paymentSummary ?? {
    totalCents: order.totalCents,
    paidCents: 0,
    remainingCents: order.totalCents,
    status: "pendente" as const,
  };
  const nextAction: {
    status: OrderStatus;
    label: string;
    variant: "primary" | "butter" | "teal";
  } | null =
    order.status === "novo"
      ? { status: "preparando", label: "Preparar", variant: "primary" }
      : order.status === "preparando"
        ? { status: "pronto", label: "Marcar pronto", variant: "butter" }
        : order.status === "pronto"
          ? { status: "entregue", label: "Entregar", variant: "teal" }
          : null;

  return (
    <article
      className={`plate p-4 grid gap-3 ${isNew ? "order-enter" : ""}`}
      data-order-enter={isNew ? "true" : undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p
            className={`font-display text-2xl font-black text-[var(--ink)] tabular-nums ${
              isNew ? "is-popping" : ""
            }`}
          >
            {formatDailyNumber(order.dailyNumber)}
          </p>
          <div className="flex flex-wrap gap-1.5 mt-1">
            {order.tableName && (
              <span className="pill-kicker pill-kicker--soft text-xs py-1 px-2.5">
                {order.tableName}
              </span>
            )}
            {order.customerName && (
              <span className="text-xs font-bold text-[var(--ink-muted)] self-center">
                {order.customerName}
              </span>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-tile)] text-xs font-extrabold text-[var(--ink-muted)] tabular-nums">
          <IconClock size={13} />
          {formatTimeAgo(order.createdAt)}
        </span>
      </div>

      <div className="py-2.5 border-y border-dashed border-[var(--border-soft)] grid gap-2">
        {order.items.map((item, idx) => (
          <div key={idx} className="text-sm">
            <p className="font-extrabold text-[var(--ink)]">
              <span className="tabular-nums">{item.quantity}x</span> {item.name}
            </p>
            {item.options.length > 0 && (
              <p className="text-xs text-[var(--ink-muted)] pl-4">
                {item.options.map((o) => o.optionName).join(", ")}
              </p>
            )}
            {item.note && (
              <p className="text-xs text-[var(--guava-deep)] font-bold pl-4">Obs.: {item.note}</p>
            )}
          </div>
        ))}
        {order.note && (
          <p className="text-xs font-bold text-[var(--teal-deep)] bg-[var(--surface-tint)] px-2.5 py-1.5 rounded-lg">
            Obs.: {order.note}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <PriceTag cents={order.totalCents} className="text-lg" />
          {order.status !== "cancelado" && (
            <span
              className={`tag-tile tabular-nums ${
                pay.status === "pago"
                  ? "tag-tile--teal"
                  : pay.status === "parcial"
                    ? "tag-tile--butter"
                    : "tag-tile--guava"
              }`}
            >
              {pay.status === "pago"
                ? "Pago"
                : pay.status === "parcial"
                  ? `Parcial · ${formatBRL(pay.paidCents)} pagos`
                  : `Falta ${formatBRL(pay.remainingCents)}`}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {order.status !== "cancelado" && (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => onPay(order)}>
              Receber
            </Button>
          )}
          <Button variant="wavy-danger" size="sm" disabled={busy} onClick={() => onCancel(order)}>
            Cancelar
          </Button>
          {nextAction && (
            <Button
              variant={nextAction.variant}
              size="sm"
              loading={busy}
              onClick={() => onMove(order, nextAction.status)}
            >
              {nextAction.label}
              {nextAction.status === "preparando" ? (
                <IconArrowRight size={15} />
              ) : (
                <IconCheck size={15} />
              )}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
