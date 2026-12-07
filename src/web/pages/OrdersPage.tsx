import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import { OrderCard } from "../features/orders/OrderCard";
import { ORDER_COLUMNS, type Order, type OrderStatus } from "../features/orders/order-types";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatBRL, formatDailyNumber, statusLabel } from "../lib/format";
import { useReducedMotion, withViewTransition } from "../lib/motion";
import { useWs } from "../lib/useWs";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input } from "../ui/Field";
import { IconArrowRight, IconBell, IconCheck, IconFlame } from "../ui/Icons";
import { CardSkeletonList } from "../ui/Skeleton";
import { ConnectionPill } from "../ui/StatusBadge";

export function OrdersPage() {
  const { establishment } = useAuth();
  const { show } = useToast();
  const reduced = useReducedMotion();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showDelivered, setShowDelivered] = useState(false);
  const [enteredIds, setEnteredIds] = useState<Set<number>>(new Set());
  const seenRef = useRef<Set<number>>(new Set());
  const initRef = useRef(false);

  const load = useCallback(async () => {
    try {
      const qs = showDelivered ? "" : "?active=1";
      const data = await api<{ orders: Order[] }>(`/api/orders${qs}`);
      setOrders(data.orders);
      if (!initRef.current) {
        data.orders.forEach((o) => seenRef.current.add(o.id));
        initRef.current = true;
      }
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
      const incoming = m.order;
      const isNew = m.type === "pedido.criado" && !seenRef.current.has(incoming.id);
      seenRef.current.add(incoming.id);
      if (isNew) {
        setEnteredIds((prev) => new Set(prev).add(incoming.id));
      }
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
      withViewTransition(() => {
        setOrders((prev) => prev.map((o) => (o.id === order.id ? data.order : o)));
      }, reduced);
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
      <header className="page-head">
        <div>
          <span className="pill-kicker pill-kicker--butter">
            {establishment ? `${establishment.name} · Painel` : "Painel"}
          </span>
          <h1 className="page-head__title">Pedidos</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Acompanhe o que entrou e mova cada pedido até a entrega.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ConnectionPill status={wsStatus} />
          <label className="check-row px-3.5 rounded-full bg-[var(--surface)] border border-[var(--border-soft)] text-sm">
            <input
              type="checkbox"
              checked={showDelivered}
              onChange={(e) => setShowDelivered(e.target.checked)}
            />
            <span>Mostrar entregues/cancelados</span>
          </label>
          <Link to="/cozinha" className="btn btn--teal btn--sm">
            Abrir cozinha
            <IconArrowRight size={16} />
          </Link>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-4 p-4 rounded-2xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
        >
          {error}
        </div>
      )}

      {loading ? (
        <CardSkeletonList count={3} />
      ) : (
        <>
          <div className="orders-board" aria-live="polite">
            {ORDER_COLUMNS.map((col) => {
              const list = active.filter((o) => o.status === col.status);
              return (
                <section
                  key={col.status}
                  className="orders-col"
                  aria-labelledby={`col-${col.status}`}
                >
                  <div className={`orders-col__head orders-col__head--${col.status}`}>
                    <h2 id={`col-${col.status}`} className="flex items-center gap-2 text-lg m-0">
                      {col.status === "novo" && <IconBell size={18} />}
                      {col.status === "preparando" && <IconFlame size={18} />}
                      {col.status === "pronto" && <IconCheck size={18} />}
                      <span>{col.title}</span>
                    </h2>
                    <span className="orders-col__count tabular-nums">{list.length}</span>
                  </div>

                  <div className="orders-col__list">
                    {list.length === 0 ? (
                      <EmptyState
                        title={`Sem pedidos em ${col.title.toLowerCase()}`}
                        description="Assim que um cliente enviar um pedido, ele aparece aqui ao vivo."
                      />
                    ) : (
                      list.map((order) => (
                        <OrderCard
                          key={order.id}
                          order={order}
                          isNew={enteredIds.has(order.id)}
                          busy={busyId === order.id}
                          onMove={(o, s) => void move(o, s)}
                          onCancel={(o) => {
                            setCancelTarget(o);
                            setCancelReason("");
                          }}
                        />
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {showDelivered && delivered.length > 0 && (
            <section className="mt-8">
              <h2 className="font-display text-2xl mb-4">Entregues e cancelados</h2>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {delivered.map((o) => (
                  <div key={o.id} className="plate p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-display font-extrabold text-lg tabular-nums">
                        {formatDailyNumber(o.dailyNumber)} ·{" "}
                        {o.tableName || o.customerName || "Pedido"}
                      </p>
                      <p className="text-xs font-bold text-[var(--ink-muted)]">
                        {statusLabel(o.status)}
                        {o.cancelReason ? ` — ${o.cancelReason}` : ""}
                      </p>
                    </div>
                    <span className="font-extrabold tabular-nums">{formatBRL(o.totalCents)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <Modal
        open={Boolean(cancelTarget)}
        title="Cancelar pedido"
        tone="danger"
        onClose={() => setCancelTarget(null)}
        actions={
          <>
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>
              Voltar
            </Button>
            <Button
              variant="danger"
              loading={busyId === cancelTarget?.id}
              onClick={() => void confirmCancel()}
            >
              Cancelar pedido
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--ink-muted)] mb-4">
          O cliente verá o cancelamento na tela de acompanhamento.
        </p>
        <Field id="cancel-reason" label="Motivo do cancelamento">
          <Input
            id="cancel-reason"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Ex.: item em falta ou cliente desistiu"
            maxLength={140}
          />
        </Field>
      </Modal>
    </div>
  );
}
