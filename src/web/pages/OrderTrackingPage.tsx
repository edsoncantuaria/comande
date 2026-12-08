import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BrandMark } from "../components/Brand";
import { api, ApiError } from "../lib/api";
import { formatBRL, formatDailyNumber } from "../lib/format";
import { useWs } from "../lib/useWs";
import { IconCheck } from "../ui/Icons";
import { PriceTag } from "../ui/PriceTag";
import { CardSkeletonList } from "../ui/Skeleton";

type OrderStatus = "novo" | "preparando" | "pronto" | "entregue" | "cancelado";

interface OrderItem {
  name: string;
  quantity: number;
  lineTotalCents: number;
  note: string | null;
  options: Array<{ groupName: string; optionName: string; priceCents: number }>;
}

interface PaymentSummary {
  totalCents: number;
  paidCents: number;
  remainingCents: number;
  status: "pendente" | "parcial" | "pago";
}

interface Order {
  dailyNumber: number;
  status: OrderStatus;
  customerName: string | null;
  note: string | null;
  totalCents: number;
  paymentSummary?: PaymentSummary;
  cancelReason: string | null;
  tableName: string | null;
  items: OrderItem[];
}

interface Payload {
  order: Order;
  establishment: { name: string; slug: string } | null;
}

const STEPS: Array<{ status: OrderStatus; label: string; hint: string }> = [
  { status: "novo", label: "Recebido", hint: "A casa recebeu seu pedido." },
  { status: "preparando", label: "Preparando", hint: "Seu pedido está sendo preparado." },
  { status: "pronto", label: "Pronto", hint: "Pode retirar ou aguardar na mesa." },
  { status: "entregue", label: "Entregue", hint: "Pedido concluído." },
];

export function OrderTrackingPage() {
  const { token = "", slug = "" } = useParams();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const payload = await api<Payload>(`/api/public/orders/${encodeURIComponent(token)}`);
      setData(payload);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar o pedido.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const wsStatus = useWs(token ? `/ws/pedido/${encodeURIComponent(token)}` : null, (msg) => {
    const m = msg as { type?: string; order?: Order };
    if (m.type === "pedido.atualizado" && m.order) {
      setData((prev) => (prev ? { ...prev, order: { ...prev.order, ...m.order! } } : prev));
    }
  });

  useEffect(() => {
    if (wsStatus === "open") void load();
  }, [wsStatus, load]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-[var(--bg-tile)]">
        <div className="awning-top-bar" aria-hidden="true" />
        <div className="wrap py-10 max-w-2xl">
          <CardSkeletonList count={2} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="auth-page">
        <div className="awning-top-bar" aria-hidden="true" />
        <main id="conteudo" className="auth-main">
          <div className="auth-card">
            <h1 className="font-display text-3xl mb-2">Pedido não encontrado</h1>
            <p className="text-[var(--ink-muted)]">{error}</p>
          </div>
        </main>
      </div>
    );
  }

  const { order, establishment } = data;
  const currentIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.status === order.status),
  );
  const canceled = order.status === "cancelado";
  const progressPct = canceled ? 0 : Math.round((currentIdx / (STEPS.length - 1)) * 100);

  return (
    <div className="min-h-dvh bg-[var(--bg-tile)] pb-12">
      <div className="awning-top-bar" aria-hidden="true" />
      <main id="conteudo" className="wrap max-w-2xl py-6 grid gap-5">
        <header className="flex items-center gap-3">
          <Link
            to={
              establishment
                ? `/c/${encodeURIComponent(establishment.slug)}`
                : `/c/${encodeURIComponent(slug)}`
            }
            aria-label="Voltar ao cardápio"
          >
            <BrandMark size={42} />
          </Link>
          <div>
            <p className="text-xs font-extrabold text-[var(--ink-muted)]">
              {establishment?.name ?? "Comandê"}
            </p>
            <p className="font-display text-lg font-extrabold text-[var(--ink)]">
              Acompanhamento do pedido
            </p>
          </div>
        </header>

        <section className="plate plate--accent p-6" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div>
              <span className="pill-kicker pill-kicker--butter mb-2">Pedido</span>
              <h1 className="font-display text-4xl sm:text-5xl text-[var(--ink)] tabular-nums">
                {formatDailyNumber(order.dailyNumber)}
              </h1>
              <p className="text-sm font-bold text-[var(--ink-muted)] mt-1">
                {order.tableName || order.customerName || "Pedido"}
              </p>
            </div>
            <div className="text-right">
              <span
                className={`pill-kicker ${canceled ? "pill-kicker--guava" : "pill-kicker--teal"}`}
              >
                {canceled ? "Cancelado" : STEPS[currentIdx]?.label}
              </span>
              <p
                className="text-xs font-extrabold mt-2"
                style={{
                  color: wsStatus === "open" ? "var(--teal)" : "var(--guava-deep)",
                }}
              >
                {wsStatus === "open" ? "Atualização ao vivo" : "Reconectando..."}
              </p>
            </div>
          </div>

          {canceled ? (
            <div
              role="status"
              className="p-4 rounded-xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
            >
              <strong>Pedido cancelado.</strong>
              {order.cancelReason ? ` Motivo: ${order.cancelReason}` : ""}
            </div>
          ) : (
            <div className="grid gap-4">
              <div className="h-2.5 rounded-full bg-[var(--bg-tile-alt)] overflow-hidden">
                <div
                  className="h-full bg-[var(--teal)] transition-all duration-300"
                  style={{ width: `${Math.max(12, progressPct)}%` }}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                {STEPS.map((step, idx) => {
                  const done = idx < currentIdx;
                  const active = idx === currentIdx;
                  return (
                    <div
                      key={step.status}
                      className={`track-step ${
                        active ? "track-step--active" : done ? "track-step--done" : ""
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-full grid place-items-center font-extrabold text-xs ${
                          active
                            ? "bg-[var(--tangerine)] text-[var(--ink)] pulse-dot"
                            : done
                              ? "bg-[var(--teal)] text-white"
                              : "bg-[var(--surface)] text-[var(--ink-muted)] border border-[var(--border-soft)]"
                        }`}
                      >
                        {done ? <IconCheck size={15} /> : idx + 1}
                      </span>
                      <strong className="text-sm text-[var(--ink)]">{step.label}</strong>
                      {active && (
                        <span className="text-xs text-[var(--ink-muted)]">{step.hint}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className="plate p-6">
          <h2 className="font-display text-xl mb-4">Itens</h2>
          <div className="grid gap-3">
            {order.items.map((item, idx) => (
              <div
                key={idx}
                className="flex justify-between gap-3 pb-3 border-b border-dashed border-[var(--border-soft)]"
              >
                <div>
                  <p className="font-bold text-[var(--ink)]">
                    <strong className="tabular-nums">{item.quantity}x</strong> {item.name}
                  </p>
                  {item.options.length > 0 && (
                    <p className="text-xs text-[var(--ink-muted)]">
                      {item.options.map((o) => o.optionName).join(", ")}
                    </p>
                  )}
                  {item.note && (
                    <p className="text-xs text-[var(--ink-muted)]">Obs.: {item.note}</p>
                  )}
                </div>
                <span className="font-extrabold tabular-nums">
                  {formatBRL(item.lineTotalCents)}
                </span>
              </div>
            ))}
          </div>
          {order.note && (
            <p className="mt-3 text-sm text-[var(--ink-muted)]">Obs. do pedido: {order.note}</p>
          )}
          <div className="flex items-baseline justify-between mt-4 pt-2">
            <span className="font-bold text-[var(--ink-muted)]">Total</span>
            <PriceTag cents={order.totalCents} className="text-2xl" />
          </div>
          {!canceled && (
            <div className="mt-3 pt-3 border-t border-dashed border-[var(--border-soft)] flex flex-wrap items-center justify-between gap-2 text-sm">
              {(() => {
                const pay = order.paymentSummary ?? {
                  totalCents: order.totalCents,
                  paidCents: 0,
                  remainingCents: order.totalCents,
                  status: "pendente" as const,
                };
                if (pay.remainingCents === 0) {
                  return <span className="tag-tile tag-tile--teal">Pago ✓</span>;
                }
                if (pay.paidCents > 0) {
                  return (
                    <span className="font-bold text-[var(--ink)] tabular-nums">
                      Pago {formatBRL(pay.paidCents)} de {formatBRL(pay.totalCents)} · Falta pagar{" "}
                      {formatBRL(pay.remainingCents)}
                    </span>
                  );
                }
                return (
                  <span className="font-bold text-[var(--ink)] tabular-nums">
                    Falta pagar {formatBRL(pay.remainingCents)}
                  </span>
                );
              })()}
              <span className="text-xs text-[var(--ink-muted)]">
                O pagamento é feito no balcão.
              </span>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
