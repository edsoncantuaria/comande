import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../lib/api";
import { formatBRL, formatDailyNumber, formatTimeAgo, statusLabel } from "../lib/format";
import { useWs } from "../lib/useWs";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";

type OrderStatus = "novo" | "preparando" | "pronto" | "entregue" | "cancelado";
interface OrderItem {
  id?: number;
  name: string;
  quantity: number;
  unitPriceCents: number;
  optionsPriceCents: number;
  lineTotalCents: number;
  note: string | null;
  options: Array<{ groupName: string; optionName: string; priceCents: number }>;
}
interface Order {
  id: number;
  dailyNumber: number;
  status: OrderStatus;
  origin: string;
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
  publicToken?: string;
  items: OrderItem[];
}

const COLUMNS: Array<{ status: OrderStatus; title: string }> = [
  { status: "novo", title: "Novos" },
  { status: "preparando", title: "Preparando" },
  { status: "pronto", title: "Prontos" },
];

export function OrdersPage() {
  const { show } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showDelivered, setShowDelivered] = useState(false);

  const load = useCallback(async () => {
    try {
      const qs = showDelivered ? "" : "?active=1";
      const data = await api<{ orders: Order[] }>(`/api/orders${qs}`);
      setOrders(data.orders);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar pedidos.");
    } finally {
      setLoading(false);
    }
  }, [showDelivered]);

  useEffect(() => {
    void load();
  }, [load]);

  const wsStatus = useWs("/ws/painel", (msg) => {
    const m = msg as { type?: string; order?: Order };
    if ((m.type === "pedido.criado" || m.type === "pedido.atualizado") && m.order) {
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === m.order!.id);
        if (!exists) return [m.order!, ...prev];
        return prev.map((o) => (o.id === m.order!.id ? m.order! : o));
      });
    }
  });

  useEffect(() => {
    if (wsStatus === "open") void load();
  }, [wsStatus, load]);

  const active = useMemo(
    () => orders.filter((o) => ["novo", "preparando", "pronto"].includes(o.status)),
    [orders],
  );
  const delivered = useMemo(
    () => orders.filter((o) => o.status === "entregue" || o.status === "cancelado"),
    [orders],
  );

  async function move(order: Order, status: OrderStatus) {
    setBusyId(order.id);
    try {
      const data = await api<{ order: Order }>(`/api/orders/${order.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? data.order : o)));
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Não foi possível atualizar.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    if (!cancelReason.trim()) {
      show("Informe o motivo do cancelamento.", "error");
      return;
    }
    setBusyId(cancelTarget.id);
    try {
      const data = await api<{ order: Order }>(`/api/orders/${cancelTarget.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "cancelado", cancelReason: cancelReason.trim() }),
      });
      setOrders((prev) => prev.map((o) => (o.id === cancelTarget.id ? data.order : o)));
      setCancelTarget(null);
      setCancelReason("");
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Não foi possível cancelar.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 16,
          alignItems: "flex-start",
          marginBottom: 20,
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
            Painel
          </p>
          <h1
            className="font-display"
            style={{ fontSize: 40, lineHeight: 1.1, color: "var(--ink)" }}
          >
            Pedidos
          </h1>
          <p style={{ color: "var(--ink-muted)", marginTop: 8 }}>
            Acompanhe o que entrou e mova cada pedido até a entrega.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span
            style={{
              fontSize: 13,
              color: wsStatus === "open" ? "#1F5A3D" : "var(--amber)",
              fontWeight: 600,
            }}
          >
            {wsStatus === "open"
              ? "Ao vivo"
              : wsStatus === "connecting"
                ? "Reconectando…"
                : "Sem conexão ao vivo"}
          </span>
          <label
            style={{
              display: "inline-flex",
              gap: 8,
              alignItems: "center",
              fontSize: 14,
              color: "var(--ink-muted)",
            }}
          >
            <input
              type="checkbox"
              checked={showDelivered}
              onChange={(e) => setShowDelivered(e.target.checked)}
              style={{ accentColor: "var(--terra)" }}
            />
            Mostrar entregues/cancelados
          </label>
          <button className="btn btn-secondary btn-sm" onClick={() => void load()}>
            Atualizar
          </button>
        </div>
      </div>

      {error && (
        <div className="notice notice-error" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}
      {loading ? (
        <p style={{ color: "var(--ink-muted)" }}>Carregando pedidos…</p>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: 16,
              alignItems: "start",
            }}
          >
            {COLUMNS.map((col) => {
              const list = active.filter((o) => o.status === col.status);
              return (
                <section
                  key={col.status}
                  aria-labelledby={`col-${col.status}`}
                  style={{ minWidth: 0 }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      marginBottom: 12,
                      gap: 8,
                    }}
                  >
                    <h2
                      id={`col-${col.status}`}
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: "var(--ink-muted)",
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                      }}
                    >
                      {col.title}
                    </h2>
                    <span
                      style={{
                        fontSize: 13,
                        color: "var(--ink-muted)",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {list.length}
                    </span>
                  </div>
                  <div style={{ display: "grid", gap: 12 }}>
                    {list.length === 0 && (
                      <div
                        className="card"
                        style={{ padding: 18, color: "var(--ink-muted)", fontSize: 14 }}
                      >
                        Nenhum pedido aqui.
                      </div>
                    )}
                    {list.map((order) => (
                      <OrderCard
                        key={order.id}
                        order={order}
                        busy={busyId === order.id}
                        onMove={move}
                        onCancel={(o) => {
                          setCancelTarget(o);
                          setCancelReason("");
                        }}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          {showDelivered && delivered.length > 0 && (
            <section style={{ marginTop: 28 }}>
              <h2
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: "var(--ink-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  marginBottom: 12,
                }}
              >
                Entregues e cancelados
              </h2>
              <div style={{ display: "grid", gap: 10 }}>
                {delivered.map((order) => (
                  <div
                    key={order.id}
                    className="card"
                    style={{
                      padding: 14,
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}
                    >
                      <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                        {formatDailyNumber(order.dailyNumber)}
                      </span>
                      <span className={`stamp stamp-${order.status}`}>
                        {statusLabel(order.status)}
                      </span>
                      <span style={{ color: "var(--ink-muted)", fontSize: 14 }}>
                        {order.tableName
                          ? order.tableName
                          : order.origin === "balcao"
                            ? "Balcão"
                            : "Retirada"}
                        {order.customerName ? ` · ${order.customerName}` : ""}
                      </span>
                    </div>
                    <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                      {formatBRL(order.totalCents)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <Modal
        open={!!cancelTarget}
        title="Cancelar pedido"
        tone="danger"
        onClose={() => {
          if (busyId === null) {
            setCancelTarget(null);
            setCancelReason("");
          }
        }}
        actions={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => {
                setCancelTarget(null);
                setCancelReason("");
              }}
              disabled={busyId !== null}
            >
              Voltar
            </button>
            <button
              className="btn btn-primary"
              style={{ background: "var(--danger)", borderColor: "var(--danger)" }}
              onClick={() => void confirmCancel()}
              disabled={busyId !== null}
            >
              Cancelar pedido
            </button>
          </>
        }
      >
        <p style={{ marginBottom: 14 }}>
          O pedido {cancelTarget ? formatDailyNumber(cancelTarget.dailyNumber) : ""} será marcado
          como cancelado.
        </p>
        <div className="field">
          <label className="field-label" htmlFor="cancelReason">
            Motivo do cancelamento
          </label>
          <input
            className="input"
            id="cancelReason"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            maxLength={200}
            placeholder="Ex.: cliente desistiu"
          />
        </div>
      </Modal>
    </div>
  );
}

function OrderCard({
  order,
  busy,
  onMove,
  onCancel,
}: {
  order: Order;
  busy: boolean;
  onMove: (o: Order, s: OrderStatus) => void;
  onCancel: (o: Order) => void;
}) {
  const origin = order.tableName
    ? order.tableName
    : order.origin === "balcao"
      ? "Balcão"
      : "Retirada";
  return (
    <article className="card" style={{ padding: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 8,
          alignItems: "flex-start",
          marginBottom: 10,
        }}
      >
        <div>
          <p
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 28,
              lineHeight: 1,
              color: "var(--ink)",
            }}
          >
            {formatDailyNumber(order.dailyNumber)}
          </p>
          <p style={{ color: "var(--ink-muted)", fontSize: 13, marginTop: 4 }}>
            {origin}
            {order.customerName ? ` · ${order.customerName}` : ""}
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <span className={`stamp stamp-${order.status}`}>{statusLabel(order.status)}</span>
          <p
            style={{
              color: "var(--ink-muted)",
              fontSize: 12,
              marginTop: 6,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatTimeAgo(order.createdAt)}
          </p>
        </div>
      </div>
      <div
        style={{
          borderTop: "1px dashed var(--line-strong)",
          paddingTop: 10,
          display: "grid",
          gap: 8,
        }}
      >
        {order.items.map((item, idx) => (
          <div key={idx}>
            <p style={{ fontSize: 15, color: "var(--ink)" }}>
              <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                {item.quantity}x
              </span>{" "}
              {item.name}
            </p>
            {item.options.length > 0 && (
              <p style={{ fontSize: 13, color: "var(--ink-muted)", marginTop: 2 }}>
                {item.options.map((o) => o.optionName).join(", ")}
              </p>
            )}
            {item.note && (
              <p style={{ fontSize: 13, color: "#8A5A10", marginTop: 2 }}>Obs.: {item.note}</p>
            )}
          </div>
        ))}
      </div>
      {order.note && (
        <p
          style={{
            marginTop: 10,
            fontSize: 13,
            color: "var(--ink-muted)",
            background: "var(--paper-warm)",
            padding: "8px 10px",
            borderRadius: 8,
          }}
        >
          Obs. do pedido: {order.note}
        </p>
      )}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          marginTop: 12,
          paddingTop: 10,
          borderTop: "1px solid var(--line)",
        }}
      >
        <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
          {formatBRL(order.totalCents)}
        </span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          {order.status === "novo" && (
            <button
              className="btn btn-primary btn-sm"
              disabled={busy}
              onClick={() => onMove(order, "preparando")}
            >
              Preparar
            </button>
          )}
          {order.status === "preparando" && (
            <button
              className="btn btn-primary btn-sm"
              disabled={busy}
              onClick={() => onMove(order, "pronto")}
            >
              Marcar pronto
            </button>
          )}
          {order.status === "pronto" && (
            <button
              className="btn btn-primary btn-sm"
              disabled={busy}
              onClick={() => onMove(order, "entregue")}
            >
              Entregar
            </button>
          )}
          {order.status !== "cancelado" && order.status !== "entregue" && (
            <button
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() => onCancel(order)}
            >
              Cancelar
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
