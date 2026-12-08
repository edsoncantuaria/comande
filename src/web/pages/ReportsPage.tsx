import { useCallback, useEffect, useState } from "react";
import { formatDateBR } from "../features/orders/order-types";
import { api, ApiError } from "../lib/api";
import { formatBRL, formatDailyNumber, formatMinutes, statusLabel, todayKey } from "../lib/format";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input } from "../ui/Field";
import { InfoTip } from "../ui/InfoTip";
import { CardSkeletonList } from "../ui/Skeleton";

interface PendingInstallment {
  id: number;
  orderId: number;
  dailyNumber: number;
  customerName: string | null;
  tableName: string | null;
  method: string;
  installmentNumber: number | null;
  installmentsTotal: number | null;
  dueDate: string | null;
  amountCents: number;
}

interface Summary {
  period: { from: string; to: string };
  totalOrders: number;
  revenueCents: number;
  receivedCents: number;
  toReceiveCents: number;
  paidOrdersCount: number;
  avgTicketCents: number;
  avgReadyMinutes: number | null;
  statusCounts: {
    novo: number;
    preparando: number;
    pronto: number;
    entregue: number;
    cancelado: number;
  };
  pendingInstallments: PendingInstallment[];
  topItems: Array<{ name: string; quantity: number; totalCents: number }>;
}

export function ReportsPage() {
  const today = todayKey();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<Summary>(
        `/api/reports/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      );
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar o relatório.");
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const maxTopQty = data ? Math.max(1, ...data.topItems.map((i) => i.quantity)) : 1;
  const maxStatusCount = data ? Math.max(1, ...Object.values(data.statusCounts)) : 1;

  return (
    <div>
      <header className="page-head">
        <div>
          <span className="pill-kicker pill-kicker--butter">Relatórios</span>
          <h1 className="page-head__title">Resumo do período</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Pedidos, ticket médio, itens mais vendidos e tempo até ficar pronto.
          </p>
        </div>
      </header>

      <div className="plate p-5 mb-6 flex flex-wrap items-end gap-3">
        <Field id="from" label="De">
          <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field id="to" label="Até">
          <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Button loading={loading} onClick={() => void load()}>
          {loading ? "Carregando…" : "Ver relatório"}
        </Button>
        <a
          className="btn btn--teal"
          href={`/api/reports/export.csv?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
        >
          Exportar CSV
        </a>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 p-4 rounded-2xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
        >
          {error}
        </div>
      )}

      {loading && !data ? (
        <CardSkeletonList count={2} />
      ) : (
        data && (
          <div className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Metric label="Pedidos" value={String(data.totalOrders)} tone="butter" />
              <Metric
                label="Receita (pedidos)"
                value={formatBRL(data.revenueCents)}
                tone="soft"
                tip="Receita soma o total dos pedidos do período; Recebido soma o que entrou no caixa no período."
              />
              <Metric
                label="Recebido no período"
                value={formatBRL(data.receivedCents ?? 0)}
                tone="teal"
              />
              <Metric label="A receber" value={formatBRL(data.toReceiveCents ?? 0)} tone="butter" />
              <Metric label="Ticket médio" value={formatBRL(data.avgTicketCents)} tone="soft" />
              <Metric
                label="Tempo médio até pronto"
                value={formatMinutes(data.avgReadyMinutes)}
                tone="soft"
              />
            </div>

            <section className="plate p-5">
              <h2 className="font-display text-xl mb-4">Parcelas a vencer</h2>
              {!data.pendingInstallments || data.pendingInstallments.length === 0 ? (
                <EmptyState
                  title="Nenhuma parcela a vencer"
                  description="Quando houver pagamentos parcelados pendentes, eles aparecem aqui por ordem de vencimento."
                />
              ) : (
                <div className="grid gap-2.5">
                  {data.pendingInstallments.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-soft)] flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <p className="font-extrabold text-[var(--ink)] tabular-nums">
                          {formatDailyNumber(item.dailyNumber)} ·{" "}
                          {item.tableName || item.customerName || "Balcão"}
                        </p>
                        <p className="text-xs font-bold text-[var(--ink-muted)] tabular-nums">
                          {item.installmentNumber !== null && item.installmentsTotal !== null
                            ? `Parcela ${item.installmentNumber}/${item.installmentsTotal}`
                            : "Parcela"}{" "}
                          · Vencimento {formatDateBR(item.dueDate)}
                        </p>
                      </div>
                      <span className="font-display text-lg font-black tabular-nums text-[var(--ink)]">
                        {formatBRL(item.amountCents)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="grid gap-5 lg:grid-cols-2">
              <section className="plate p-5">
                <h2 className="font-display text-xl mb-4">Por status</h2>
                <div className="grid gap-3">
                  {(["novo", "preparando", "pronto", "entregue", "cancelado"] as const).map((s) => {
                    const count = data.statusCounts[s];
                    const pct = Math.round((count / maxStatusCount) * 100);
                    return (
                      <div key={s} className="grid gap-1">
                        <div className="flex justify-between text-sm font-bold">
                          <span className="text-[var(--ink-muted)]">{statusLabel(s)}</span>
                          <span className="tabular-nums text-[var(--ink)]">{count}</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-[var(--bg-tile-alt)] overflow-hidden">
                          <div
                            className="h-full rounded-full report-bar__fill"
                            style={{
                              width: `${count > 0 ? Math.max(8, pct) : 0}%`,
                              background:
                                s === "cancelado"
                                  ? "var(--guava)"
                                  : s === "novo"
                                    ? "var(--tangerine)"
                                    : "var(--teal)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="plate p-5">
                <h2 className="font-display text-xl mb-4">Itens mais vendidos</h2>
                {data.topItems.length === 0 ? (
                  <EmptyState
                    title="Sem vendas no período"
                    description="Nenhum item vendido no período selecionado."
                  />
                ) : (
                  <div className="grid gap-3">
                    {data.topItems.map((item) => {
                      const pct = Math.round((item.quantity / maxTopQty) * 100);
                      return (
                        <div key={item.name} className="grid gap-1">
                          <div className="flex justify-between gap-2 text-sm font-bold">
                            <span className="text-[var(--ink)]">{item.name}</span>
                            <span className="text-[var(--ink-muted)] tabular-nums">
                              {item.quantity} · {formatBRL(item.totalCents)}
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-[var(--bg-tile-alt)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--tangerine)] report-bar__fill"
                              style={{ width: `${Math.max(10, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        )
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  tone,
  tip,
}: {
  label: string;
  value: string;
  tone: "butter" | "teal" | "soft";
  tip?: string;
}) {
  const bg =
    tone === "butter"
      ? "var(--butter-soft)"
      : tone === "teal"
        ? "var(--surface-tint)"
        : "var(--surface)";
  return (
    <div className="plate p-5" style={{ background: bg }}>
      <div className="flex items-center gap-1.5 mb-2">
        <p className="text-xs font-extrabold text-[var(--ink-muted)] m-0">{label}</p>
        {tip && <InfoTip label={`Sobre ${label}`} text={tip} />}
      </div>
      <p className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] tabular-nums">
        {value}
      </p>
    </div>
  );
}
