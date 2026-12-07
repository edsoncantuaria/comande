import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "../components/Toast";
import { KdsTicket } from "../features/orders/KdsTicket";
import { ORDER_COLUMNS, type Order, type OrderStatus } from "../features/orders/order-types";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useReducedMotion, withViewTransition } from "../lib/motion";
import { useWs } from "../lib/useWs";
import { IconVolume } from "../ui/Icons";
import { RailNav } from "../ui/RailNav";
import { CardSkeletonList } from "../ui/Skeleton";
import { ConnectionPill } from "../ui/StatusBadge";

function playBeep(audioRef: React.MutableRefObject<AudioContext | null>) {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioRef.current) audioRef.current = new Ctx();
    const ctx = audioRef.current;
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
    /* áudio bloqueado pelo navegador */
  }
}

export function KdsPage() {
  const { establishment, user } = useAuth();
  const { show } = useToast();
  const reduced = useReducedMotion();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [soundOn, setSoundOn] = useState(false);
  const [enteredIds, setEnteredIds] = useState<Set<number>>(new Set());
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
        data.orders.forEach((o) => seenIds.current.add(o.id));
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

  const wsStatus = useWs("/ws/painel", (msg) => {
    const m = msg as { type?: string; order?: Order };
    if ((m.type === "pedido.criado" || m.type === "pedido.atualizado") && m.order) {
      const incoming = m.order;
      const isNew = m.type === "pedido.criado" && !seenIds.current.has(incoming.id);
      if (isNew) {
        if (soundOn) playBeep(audioCtxRef);
        setEnteredIds((prev) => new Set(prev).add(incoming.id));
      }
      seenIds.current.add(incoming.id);
      withViewTransition(() => {
        setOrders((prev) => {
          const exists = prev.some((o) => o.id === incoming.id);
          if (!exists) return [incoming, ...prev];
          return prev.map((o) => (o.id === incoming.id ? incoming : o));
        });
      }, reduced);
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
      withViewTransition(() => {
        setOrders((prev) => prev.map((o) => (o.id === order.id ? data.order : o)));
      }, reduced);
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Não foi possível atualizar.", "error");
    } finally {
      setBusyId(null);
    }
  }

  const attentionMin = establishment?.kdsAttentionMin ?? 10;
  const lateMin = establishment?.kdsLateMin ?? 20;

  return (
    <div className="kds-shell">
      <RailNav dark userName={user?.name} establishmentName={establishment?.name} />

      <main id="conteudo" className="kds-main">
        <header className="kds-topbar">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl text-white m-0">Cozinha</h1>
            <p className="text-xs font-bold text-[var(--night-muted)] mt-1 tabular-nums">
              {establishment?.name ?? "Comandê"} ·{" "}
              {ORDER_COLUMNS.map(
                (c) =>
                  `${active.filter((o) => o.status === c.status).length} ${c.title.toLowerCase()}`,
              ).join(" · ")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="kds-sound-btn"
              aria-pressed={soundOn}
              onClick={() => {
                setSoundOn((v) => !v);
                if (!audioCtxRef.current) {
                  try {
                    audioCtxRef.current = new AudioContext();
                  } catch {
                    /* ignore */
                  }
                }
              }}
            >
              <IconVolume size={18} muted={!soundOn} />
              <span>Som {soundOn ? "ligado" : "desligado"}</span>
            </button>
            <ConnectionPill status={wsStatus} dark />
            <span className="kds-clock tabular-nums" aria-label="Relógio da cozinha">
              {new Date(now).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="mb-4 p-4 rounded-2xl bg-[#3b131c] text-[#ff7a92] font-bold text-sm border border-[#ff7a92]/40"
          >
            {error}
          </div>
        )}

        {loading ? (
          <CardSkeletonList count={3} />
        ) : (
          <div className="kds-columns" aria-live="polite">
            {ORDER_COLUMNS.map((col) => {
              const list = active.filter((o) => o.status === col.status);
              const dotColor =
                col.status === "novo"
                  ? "var(--tangerine)"
                  : col.status === "preparando"
                    ? "var(--butter)"
                    : "var(--night-ok)";
              return (
                <section key={col.status} aria-labelledby={`kds-col-${col.status}`}>
                  <div className="kds-col-head">
                    <h2
                      id={`kds-col-${col.status}`}
                      className="flex items-center gap-2.5 text-lg m-0"
                    >
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          background: dotColor,
                          display: "inline-block",
                        }}
                        aria-hidden="true"
                      />
                      <span>{col.title}</span>
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#051619] text-sm font-extrabold tabular-nums">
                      {list.length}
                    </span>
                  </div>

                  <div className="grid gap-4">
                    {list.length === 0 ? (
                      <div className="p-6 rounded-2xl bg-[var(--night-surface)]/70 border border-dashed border-[var(--night-border)] text-center text-sm text-[var(--night-muted)]">
                        Nenhum pedido em {col.title.toLowerCase()}.
                      </div>
                    ) : (
                      list.map((order) => {
                        const elapsedMin = Math.max(
                          0,
                          Math.floor((now - new Date(order.createdAt).getTime()) / 60000),
                        );
                        return (
                          <KdsTicket
                            key={order.id}
                            order={order}
                            elapsedMin={elapsedMin}
                            attentionMin={attentionMin}
                            lateMin={lateMin}
                            isNew={enteredIds.has(order.id)}
                            busy={busyId === order.id}
                            onMove={(o, s) => void move(o, s)}
                          />
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
