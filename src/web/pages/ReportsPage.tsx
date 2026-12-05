import { useEffect, useState } from "react";
import { api, ApiError } from "../lib/api";
import { formatBRL, formatMinutes, todayKey } from "../lib/format";

interface Summary {
  period: { from: string; to: string };
  totalOrders: number;
  revenueCents: number;
  avgTicketCents: number;
  avgReadyMinutes: number | null;
  statusCounts: {
    novo: number;
    preparando: number;
    pronto: number;
    entregue: number;
    cancelado: number;
  };
  topItems: Array<{ name: string; quantity: number; totalCents: number }>;
}

export function ReportsPage() {
  const today = todayKey();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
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
  }

  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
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
          Relatórios
        </p>
        <h1 className="font-display" style={{ fontSize: 40, lineHeight: 1.1, color: "var(--ink)" }}>
          Resumo do período
        </h1>
        <p style={{ color: "var(--ink-muted)", marginTop: 8 }}>
          Pedidos, ticket médio, itens mais vendidos e tempo até ficar pronto.
        </p>
      </div>

      <div
        className="card"
        style={{
          padding: 18,
          marginBottom: 18,
          display: "flex",
          gap: 12,
          alignItems: "end",
          flexWrap: "wrap",
        }}
      >
        <div className="field">
          <label className="field-label" htmlFor="from">
            De
          </label>
          <input
            className="input"
            id="from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="to">
            Até
          </label>
          <input
            className="input"
            id="to"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" onClick={() => void load()} disabled={loading}>
          {loading ? "Carregando…" : "Ver relatório"}
        </button>
        <a
          className="btn btn-secondary"
          href={`/api/reports/export.csv?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
        >
          Exportar CSV
        </a>
      </div>

      {error && (
        <div className="notice notice-error" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {data && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 14,
              marginBottom: 18,
            }}
          >
            <Metric label="Pedidos" value={String(data.totalOrders)} />
            <Metric label="Receita" value={formatBRL(data.revenueCents)} />
            <Metric label="Ticket médio" value={formatBRL(data.avgTicketCents)} />
            <Metric label="Tempo médio até pronto" value={formatMinutes(data.avgReadyMinutes)} />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: 16,
            }}
          >
            <div className="card" style={{ padding: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 14 }}>Por status</h2>
              <div style={{ display: "grid", gap: 10 }}>
                {(["novo", "preparando", "pronto", "entregue", "cancelado"] as const).map((s) => (
                  <div
                    key={s}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      fontSize: 15,
                    }}
                  >
                    <span style={{ color: "var(--ink-muted)", textTransform: "capitalize" }}>
                      {s}
                    </span>
                    <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                      {data.statusCounts[s]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card" style={{ padding: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 14 }}>
                Itens mais vendidos
              </h2>
              {data.topItems.length === 0 ? (
                <p style={{ color: "var(--ink-muted)", fontSize: 14 }}>
                  Nenhum item vendido no período.
                </p>
              ) : (
                <div style={{ display: "grid", gap: 10 }}>
                  {data.topItems.map((item) => (
                    <div
                      key={item.name}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                        fontSize: 15,
                      }}
                    >
                      <span style={{ color: "var(--ink)" }}>{item.name}</span>
                      <span
                        style={{ color: "var(--ink-muted)", fontVariantNumeric: "tabular-nums" }}
                      >
                        {item.quantity} · {formatBRL(item.totalCents)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="card" style={{ padding: 18 }}>
      <p style={{ fontSize: 13, color: "var(--ink-muted)", marginBottom: 8 }}>{label}</p>
      <p
        style={{
          fontSize: 28,
          fontWeight: 800,
          color: "var(--ink)",
          fontVariantNumeric: "tabular-nums",
          lineHeight: 1.1,
        }}
      >
        {value}
      </p>
    </div>
  );
}
