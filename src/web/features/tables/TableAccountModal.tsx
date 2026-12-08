import { useCallback, useEffect, useState } from "react";
import { Modal } from "../../components/Modal";
import { api, ApiError } from "../../lib/api";
import { formatBRL, formatDailyNumber, statusLabel } from "../../lib/format";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import type { Order } from "../orders/order-types";
import { PaymentSheet } from "../orders/PaymentSheet";

interface TableAccountPayload {
  table: { id: number; name: string; code: string };
  orders: Order[];
  totals: {
    ordersCount: number;
    totalCents: number;
    paidCents: number;
    remainingCents: number;
  };
}

interface TableAccountModalProps {
  tableId: number | null;
  tableName: string;
  onClose: () => void;
  onChanged: () => void;
}

export function TableAccountModal({
  tableId,
  tableName,
  onClose,
  onChanged,
}: TableAccountModalProps) {
  const [data, setData] = useState<TableAccountPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<Order | null>(null);

  const load = useCallback(async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<TableAccountPayload>(`/api/tables/${id}/conta`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar a conta.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tableId === null) {
      setData(null);
      setPaymentTarget(null);
      return;
    }
    void load(tableId);
  }, [tableId, load]);

  return (
    <>
      <Modal
        open={tableId !== null}
        title={`Conta · ${tableName}`}
        role="dialog"
        onClose={onClose}
        actions={
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
        }
      >
        {error && (
          <div
            role="alert"
            className="mb-4 p-3.5 rounded-xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
          >
            {error}
          </div>
        )}

        {loading && !data ? (
          <p className="text-sm text-[var(--ink-muted)]">Carregando conta…</p>
        ) : data && data.orders.length === 0 ? (
          <EmptyState
            title="Conta zerada"
            description="Todos os pedidos entregues desta mesa já foram quitados."
          />
        ) : (
          data && (
            <div className="grid gap-4">
              <div className="p-4 rounded-2xl bg-[var(--bg-tile)] border border-[var(--border-soft)] grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-xs font-bold text-[var(--ink-muted)]">Total</p>
                  <p className="font-display text-lg font-black tabular-nums">
                    {formatBRL(data.totals.totalCents)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--ink-muted)]">Pago</p>
                  <p className="font-display text-lg font-black tabular-nums text-[var(--teal-deep)]">
                    {formatBRL(data.totals.paidCents)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--ink-muted)]">Resto</p>
                  <p className="font-display text-lg font-black tabular-nums">
                    {formatBRL(data.totals.remainingCents)}
                  </p>
                </div>
              </div>

              <div className="grid gap-2.5">
                {data.orders.map((order) => {
                  const pay = order.paymentSummary ?? {
                    totalCents: order.totalCents,
                    paidCents: 0,
                    remainingCents: order.totalCents,
                    status: "pendente" as const,
                  };
                  return (
                    <div
                      key={order.id}
                      className="p-3.5 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-soft)] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-display font-extrabold text-base tabular-nums text-[var(--ink)]">
                          {formatDailyNumber(order.dailyNumber)}
                          {order.customerName ? ` · ${order.customerName}` : ""}
                        </p>
                        <p className="text-xs font-bold text-[var(--ink-muted)] tabular-nums">
                          {statusLabel(order.status)} · Total {formatBRL(pay.totalCents)} · Pago{" "}
                          {formatBRL(pay.paidCents)} · Resto {formatBRL(pay.remainingCents)}
                        </p>
                      </div>
                      <Button size="sm" variant="teal" onClick={() => setPaymentTarget(order)}>
                        Receber
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )
        )}
      </Modal>

      <PaymentSheet
        order={paymentTarget}
        onClose={() => {
          setPaymentTarget(null);
          if (tableId !== null) void load(tableId);
          onChanged();
        }}
        onUpdated={(updated) => {
          if (updated) setPaymentTarget(updated);
          if (tableId !== null) void load(tableId);
          onChanged();
        }}
      />
    </>
  );
}
