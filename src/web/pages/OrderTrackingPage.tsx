import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { formatBRL, formatDailyNumber } from "../lib/format";
import { useWs } from "../lib/useWs";
import { BrandMark } from "../components/Brand";

type OrderStatus = "novo" | "preparando" | "pronto" | "entregue" | "cancelado";
interface OrderItem {
  name: string;
  quantity: number;
  unitPriceCents: number;
  optionsPriceCents: number;
  lineTotalCents: number;
  note: string | null;
  options: Array<{ groupName: string; optionName: string; priceCents: number }>;
}
interface Order {
  dailyNumber: number;
  status: OrderStatus;
  customerName: string | null;
  note: string | null;
  totalCents: number;
  createdAt: string;
  preparingAt: string | null;
  readyAt: string | null;
  deliveredAt: string | null;
  canceledAt: string | null;
  cancelReason: string | null;
  tableName: string | null;
  items: OrderItem[];
  publicToken: string;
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

function stepIndex(status: OrderStatus): number {
  const idx = STEPS.findIndex((s) => s.status === status);
  return idx >= 0 ? idx : 0;
}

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

  if (loading)
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "var(--paper)",
          color: "var(--ink-muted)",
        }}
      >
        Carregando pedido…
      </div>
    );
  if (error || !data)
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "var(--paper)",
          padding: 24,
        }}
      >
        <div className="card" style={{ padding: 28, maxWidth: 480 }}>
          <h1 className="font-display" style={{ fontSize: 32, marginBottom: 8 }}>
            Pedido não encontrado
          </h1>
          <p style={{ color: "var(--ink-muted)" }}>{error}</p>
        </div>
      </div>
    );

  const { order, establishment } = data;
  const current = stepIndex(order.status);
  const canceled = order.status === "cancelado";

  return (
    <div style={{ minHeight: "100vh", background: "var(--paper)", padding: "24px 0 48px" }}>
      <div style={{ width: "min(720px, calc(100% - 32px))", margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <Link
            to={
              establishment
                ? `/c/${encodeURIComponent(establishment.slug)}`
                : `/c/${encodeURIComponent(slug)}`
            }
            aria-label="Voltar ao cardápio"
            style={{ textDecoration: "none" }}
          >
            <BrandMark size={38} />
          </Link>
          <div>
            <p style={{ color: "var(--ink-muted)", fontSize: 13 }}>
              {establishment?.name ?? "Comandê"}
            </p>
            <p style={{ fontWeight: 700, color: "var(--ink)" }}>Acompanhamento do pedido</p>
          </div>
        </div>

        <div className="card" style={{ padding: 24, marginBottom: 16 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              alignItems: "flex-start",
              flexWrap: "wrap",
            }}
          >
            <div>
              <p
                style={{
                  color: "var(--terra-text)",
                  fontWeight: 700,
                  fontSize: 13,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  marginBottom: 6,
                }}
              >
                Pedido
              </p>
              <h1
                className="font-display"
                style={{ fontSize: 48, lineHeight: 1, color: "var(--ink)" }}
              >
                {formatDailyNumber(order.dailyNumber)}
              </h1>
              <p style={{ color: "var(--ink-muted)", marginTop: 8 }}>
                {order.tableName
                  ? order.tableName
                  : order.customerName
                    ? order.customerName
                    : "Pedido"}
              </p>
            </div>
            <div style={{ textAlign: "right" }}>
              <span className={`stamp stamp-${order.status}`}>
                {canceled ? "Cancelado" : (STEPS[current]?.label ?? order.status)}
              </span>
              <p
                style={{
                  marginTop: 8,
                  fontSize: 13,
                  color: wsStatus === "open" ? "#1F5A3D" : "var(--amber)",
                  fontWeight: 600,
                }}
              >
                {wsStatus === "open" ? "Atualização ao vivo" : "Reconectando..."}
              </p>
            </div>
          </div>

          {canceled ? (
            <div className="notice notice-error" style={{ marginTop: 20 }} role="status">
              <strong>Pedido cancelado.</strong>
              {order.cancelReason ? ` Motivo: ${order.cancelReason}` : ""}
            </div>
          ) : (
            <div style={{ marginTop: 24, display: "grid", gap: 0 }}>
              {STEPS.map((step, idx) => {
                const done = idx <= current;
                const active = idx === current;
                return (
                  <div
                    key={step.status}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "28px 1fr",
                      gap: 14,
                      alignItems: "start",
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 999,
                          background: done ? "var(--terra)" : "var(--paper-warm)",
                          border: `2px solid ${done ? "var(--terra)" : "var(--line-strong)"}`,
                          color: "#fff",
                          display: "grid",
                          placeItems: "center",
                          fontSize: 13,
                          fontWeight: 800,
                        }}
                      >
                        {done ? "✓" : idx + 1}
                      </div>
                      {idx < STEPS.length - 1 && (
                        <div
                          style={{
                            width: 2,
                            minHeight: 34,
                            background: idx < current ? "var(--terra)" : "var(--line-strong)",
                          }}
                        />
                      )}
                    </div>
                    <div style={{ paddingBottom: idx < STEPS.length - 1 ? 18 : 0 }}>
                      <p
                        style={{ fontWeight: 700, color: done ? "var(--ink)" : "var(--ink-muted)" }}
                      >
                        {step.label}
                      </p>
                      <p style={{ fontSize: 14, color: "var(--ink-muted)", marginTop: 2 }}>
                        {active ? step.hint : " "}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--ink)", marginBottom: 14 }}>
            Itens
          </h2>
          <div style={{ display: "grid", gap: 12 }}>
            {order.items.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  paddingBottom: 12,
                  borderBottom: "1px solid var(--line)",
                }}
              >
                <div>
                  <p style={{ color: "var(--ink)" }}>
                    <strong style={{ fontVariantNumeric: "tabular-nums" }}>{item.quantity}x</strong>{" "}
                    {item.name}
                  </p>
                  {item.options.length > 0 && (
                    <p style={{ fontSize: 13, color: "var(--ink-muted)", marginTop: 2 }}>
                      {item.options.map((o) => o.optionName).join(", ")}
                    </p>
                  )}
                  {item.note && (
                    <p style={{ fontSize: 13, color: "var(--ink-muted)", marginTop: 2 }}>
                      Obs.: {item.note}
                    </p>
                  )}
                </div>
                <p style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                  {formatBRL(item.lineTotalCents)}
                </p>
              </div>
            ))}
          </div>
          {order.note && (
            <p style={{ marginTop: 14, fontSize: 14, color: "var(--ink-muted)" }}>
              Obs. do pedido: {order.note}
            </p>
          )}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              marginTop: 16,
              fontSize: 18,
            }}
          >
            <span style={{ fontWeight: 600 }}>Total</span>
            <span style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
              {formatBRL(order.totalCents)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
