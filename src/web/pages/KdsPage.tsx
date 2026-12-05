import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { formatDailyNumber } from "../lib/format";
import { useWs } from "../lib/useWs";
import { useAuth } from "../lib/auth";
import { BrandMark } from "../components/Brand";
import { useToast } from "../components/Toast";

type OrderStatus = "novo" | "preparando" | "pronto" | "entregue" | "cancelado";
interface OrderItem {
  name: string;
  quantity: number;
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
  tableName: string | null;
  items: OrderItem[];
}

const COLUMNS: Array<{ status: OrderStatus; title: string }> = [
  { status: "novo", title: "Novos" },
  { status: "preparando", title: "Preparando" },
  { status: "pronto", title: "Prontos" },
];

export function KdsPage() {
  const { establishment } = useAuth();
  const { show } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [soundOn, setSoundOn] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const seenIds = useRef<Set<number>>(new Set());
  const initialized = useRef(false);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await api<{ orders: Order[] }>("/api/orders?active=1");
      setOrders(data.orders);
      if (!initialized.current) {
        for (const o of data.orders) seenIds.current.add(o.id);
        initialized.current = true;
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar pedidos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function beep() {
    if (!soundOn) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.value = 0.001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const t = ctx.currentTime;
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.start(t);
      osc.stop(t + 0.26);
    } catch {
      /* no sound */
    }
  }

  const wsStatus = useWs("/ws/painel", (msg) => {
    const m = msg as { type?: string; order?: Order };
    if ((m.type === "pedido.criado" || m.type === "pedido.atualizado") && m.order) {
      const isNew = m.type === "pedido.criado" && !seenIds.current.has(m.order.id);
      if (isNew) beep();
      seenIds.current.add(m.order.id);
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

  const attentionMin = establishment?.kdsAttentionMin ?? 10;
  const lateMin = establishment?.kdsLateMin ?? 20;

  return (
    <div className="kds" style={{ minHeight: "100vh" }}>
      <header
        style={{
          padding: "16px 24px",
          borderBottom: "1px solid var(--k-line)",
          display: "flex",
          justifyContent: "space-between",
          gap: 16,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <Link
            to="/painel"
            aria-label="Voltar ao painel"
            style={{ display: "inline-flex", textDecoration: "none" }}
          >
            <BrandMark tone="light" size={34} />
          </Link>
          <div>
            <p
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 28,
                color: "var(--k-ink)",
                lineHeight: 1,
              }}
            >
              Cozinha
            </p>
            <p style={{ color: "var(--k-muted)", fontSize: 13, marginTop: 4 }}>
              {establishment?.name ?? "Comandê"}
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <div
            style={{
              display: "flex",
              gap: 14,
              color: "var(--k-muted)",
              fontSize: 14,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {COLUMNS.map((c) => (
              <span key={c.status}>
                <strong style={{ color: "var(--k-ink)" }}>
                  {active.filter((o) => o.status === c.status).length}
                </strong>{" "}
                {c.title.toLowerCase()}
              </span>
            ))}
          </div>
          <button
            className="btn btn-sm"
            onClick={() => {
              setSoundOn((v) => !v);
              if (!audioCtxRef.current) {
                try {
                  audioCtxRef.current = new AudioContext();
                } catch {
                  /* */
                }
              }
            }}
            style={{
              background: soundOn ? "#2E3A2F" : "transparent",
              color: "var(--k-ink)",
              border: "1px solid var(--k-line-strong)",
              minHeight: 44,
            }}
            aria-pressed={soundOn}
          >
            Som {soundOn ? "ligado" : "desligado"}
          </button>
          <span
            style={{
              fontSize: 13,
              color: wsStatus === "open" ? "#8FD0AE" : "#E0C07A",
              fontWeight: 700,
              minWidth: 130,
            }}
          >
            {wsStatus === "open" ? "Ao vivo" : "Reconectando..."}
          </span>
          <span
            style={{
              fontSize: 20,
              color: "var(--k-ink)",
              fontVariantNumeric: "tabular-nums",
              fontWeight: 600,
            }}
          >
            {new Date(now).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      </header>

      {error && (
        <div
          style={{
            margin: 16,
            padding: 14,
            background: "#3A1E1C",
            color: "#F2C4BF",
            borderRadius: 10,
          }}
          role="alert"
        >
          {error}
        </div>
      )}
      {wsStatus !== "open" && (
        <div
          style={{
            margin: "16px 24px 0",
            padding: "12px 16px",
            background: "#3A2E18",
            color: "#F2D9A6",
            borderRadius: 10,
            fontWeight: 700,
          }}
          role="status"
        >
          Reconectando...
        </div>
      )}

      <main
        id="conteudo"
        style={{
          padding: 24,
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 16,
          alignItems: "start",
        }}
      >
        {COLUMNS.map((col) => {
          const list = active.filter((o) => o.status === col.status);
          return (
            <section key={col.status} aria-labelledby={`kds-${col.status}`} style={{ minWidth: 0 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  marginBottom: 14,
                  gap: 8,
                }}
              >
                <h2
                  id={`kds-${col.status}`}
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: "var(--k-muted)",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    margin: 0,
                  }}
                >
                  {col.title}
                </h2>
                <span
                  style={{
                    fontSize: 18,
                    color: "var(--k-ink)",
                    fontVariantNumeric: "tabular-nums",
                    fontWeight: 700,
                  }}
                >
                  {list.length}
                </span>
              </div>
              <div style={{ display: "grid", gap: 14 }}>
                {loading && list.length === 0 && (
                  <p style={{ color: "var(--k-muted)" }}>Carregando…</p>
                )}
                {!loading && list.length === 0 && (
                  <div
                    style={{
                      padding: 20,
                      border: "1px dashed var(--k-line-strong)",
                      borderRadius: 14,
                      color: "var(--k-muted)",
                      fontSize: 16,
                    }}
                  >
                    Nenhum pedido.
                  </div>
                )}
                {list.map((order) => {
                  const ageMin = Math.max(
                    0,
                    Math.floor((now - new Date(order.createdAt).getTime()) / 60000),
                  );
                  const urgency =
                    ageMin >= lateMin ? "late" : ageMin >= attentionMin ? "attention" : "normal";
                  const bar =
                    urgency === "late"
                      ? "var(--k-red)"
                      : urgency === "attention"
                        ? "var(--k-amber)"
                        : "#F0875A";
                  return (
                    <article
                      key={order.id}
                      style={{
                        background: "var(--k-surface)",
                        border: "1px solid var(--k-line)",
                        borderRadius: 16,
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          padding: "14px 16px",
                          background: `color-mix(in srgb, ${bar} 18%, var(--k-surface))`,
                          borderBottom: "1px solid var(--k-line)",
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          alignItems: "flex-start",
                        }}
                      >
                        <div>
                          <p
                            style={{
                              fontSize: 48,
                              lineHeight: 0.95,
                              fontWeight: 800,
                              fontFamily: "var(--font-body)",
                              color: "var(--k-ink)",
                              margin: 0,
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {order.tableName
                              ? order.tableName
                              : order.origin === "balcao"
                                ? "Balcão"
                                : "Retirada"}
                          </p>
                          <p style={{ color: "var(--k-muted)", fontSize: 16, marginTop: 8 }}>
                            {formatDailyNumber(order.dailyNumber)}
                            {order.customerName ? ` · ${order.customerName}` : ""}
                          </p>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <p
                            style={{
                              fontSize: 22,
                              fontWeight: 700,
                              color: bar,
                              fontVariantNumeric: "tabular-nums",
                              margin: 0,
                            }}
                          >
                            {ageMin} min
                          </p>
                          <p style={{ fontSize: 13, color: "var(--k-muted)", marginTop: 6 }}>
                            {urgency === "late"
                              ? "Atrasado"
                              : urgency === "attention"
                                ? "Atenção"
                                : "No tempo"}
                          </p>
                        </div>
                      </div>
                      <div style={{ padding: 16, display: "grid", gap: 12 }}>
                        {order.items.map((item, idx) => (
                          <div key={idx}>
                            <p
                              style={{
                                fontSize: 28,
                                lineHeight: 1.25,
                                color: "var(--k-ink)",
                                margin: 0,
                              }}
                            >
                              <strong style={{ fontVariantNumeric: "tabular-nums" }}>
                                {item.quantity}x
                              </strong>{" "}
                              {item.name}
                            </p>
                            {item.options.length > 0 && (
                              <p style={{ fontSize: 18, color: "var(--k-muted)", marginTop: 4 }}>
                                {item.options.map((o) => o.optionName).join(", ")}
                              </p>
                            )}
                            {item.note && (
                              <p
                                style={{
                                  fontSize: 18,
                                  color: "#F2D9A6",
                                  marginTop: 6,
                                  padding: "8px 10px",
                                  background: "rgba(224,168,74,.12)",
                                  border: "1px solid rgba(224,168,74,.28)",
                                  borderRadius: 8,
                                }}
                              >
                                Obs.: {item.note}
                              </p>
                            )}
                          </div>
                        ))}
                        {order.note && (
                          <p
                            style={{
                              fontSize: 17,
                              color: "#F2D9A6",
                              margin: 0,
                              padding: "10px 12px",
                              background: "rgba(224,168,74,.12)",
                              border: "1px solid rgba(224,168,74,.28)",
                              borderRadius: 8,
                            }}
                          >
                            Obs. do pedido: {order.note}
                          </p>
                        )}
                      </div>
                      <div
                        style={{
                          padding: 16,
                          paddingTop: 0,
                          display: "flex",
                          gap: 10,
                          flexWrap: "wrap",
                        }}
                      >
                        {order.status === "novo" && (
                          <button
                            disabled={busyId === order.id}
                            onClick={() => void move(order, "preparando")}
                            style={{
                              minHeight: 52,
                              padding: "12px 20px",
                              borderRadius: 12,
                              border: "none",
                              background: "var(--terra)",
                              color: "#fff",
                              fontSize: 18,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Começar preparo
                          </button>
                        )}
                        {order.status === "preparando" && (
                          <button
                            disabled={busyId === order.id}
                            onClick={() => void move(order, "pronto")}
                            style={{
                              minHeight: 52,
                              padding: "12px 20px",
                              borderRadius: 12,
                              border: "none",
                              background: "#3E8B63",
                              color: "#fff",
                              fontSize: 18,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Marcar pronto
                          </button>
                        )}
                        {order.status === "pronto" && (
                          <button
                            disabled={busyId === order.id}
                            onClick={() => void move(order, "entregue")}
                            style={{
                              minHeight: 52,
                              padding: "12px 20px",
                              borderRadius: 12,
                              border: "1px solid var(--k-line-strong)",
                              background: "transparent",
                              color: "var(--k-ink)",
                              fontSize: 18,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Entregue
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}
