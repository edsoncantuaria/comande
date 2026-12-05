import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import { useAuth } from "../lib/auth";

interface Table {
  id: number;
  name: string;
  code: string;
  active: boolean;
  url: string;
}

export function TablesPage() {
  const { establishment } = useAuth();
  const { show } = useToast();
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Table | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ tables: Table[] }>("/api/tables");
      setTables(data.tables);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar as mesas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/tables", { method: "POST", body: JSON.stringify({ name }) });
      setName("");
      await load();
      show("Mesa criada.", "success");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível criar a mesa.");
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    try {
      await api(`/api/tables/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      await load();
      show("Mesa removida.", "success");
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Não foi possível remover.", "error");
    }
  }

  async function regen(table: Table) {
    try {
      await api(`/api/tables/${table.id}/regenerate-code`, { method: "POST", body: "{}" });
      await load();
      show("Código do QR renovado.", "success");
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Não foi possível renovar.", "error");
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
            Salão
          </p>
          <h1
            className="font-display"
            style={{ fontSize: 40, lineHeight: 1.1, color: "var(--ink)" }}
          >
            Mesas e QR
          </h1>
          <p style={{ color: "var(--ink-muted)", marginTop: 8 }}>
            Cada mesa tem um código próprio. Imprima e coloque no salão.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {establishment && (
            <a
              className="btn btn-secondary btn-sm"
              href={`/c/${encodeURIComponent(establishment.slug)}`}
              target="_blank"
              rel="noreferrer"
            >
              Abrir cardápio geral
            </a>
          )}
          <Link className="btn btn-primary btn-sm" to="/painel/mesas/imprimir">
            Imprimir QRs
          </Link>
        </div>
      </div>

      {error && (
        <div className="notice notice-error" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="card" style={{ padding: 18, marginBottom: 18 }}>
        <form
          onSubmit={create}
          style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap" }}
        >
          <div className="field" style={{ flex: "1 1 220px" }}>
            <label className="field-label" htmlFor="tableName">
              Nova mesa
            </label>
            <input
              className="input"
              id="tableName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Mesa 09"
              required
              maxLength={40}
            />
          </div>
          <button className="btn btn-primary" type="submit">
            Adicionar mesa
          </button>
        </form>
      </div>

      {loading ? (
        <p style={{ color: "var(--ink-muted)" }}>Carregando mesas…</p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: 16,
          }}
        >
          {tables.map((table) => (
            <article key={table.id} className="card" style={{ padding: 18 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  alignItems: "flex-start",
                }}
              >
                <div>
                  <h2 style={{ fontSize: 20, fontWeight: 700, color: "var(--ink)" }}>
                    {table.name}
                  </h2>
                  <p
                    style={{
                      fontSize: 13,
                      color: "var(--ink-muted)",
                      marginTop: 4,
                      wordBreak: "break-all",
                    }}
                  >
                    {table.url}
                  </p>
                </div>
              </div>
              <div
                style={{
                  marginTop: 14,
                  background: "var(--paper)",
                  border: "1px solid var(--line)",
                  borderRadius: 12,
                  padding: 12,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <img
                  src={`/api/tables/${table.id}/qr.svg`}
                  alt={`QR da ${table.name}`}
                  width={160}
                  height={160}
                  style={{ width: 160, height: 160 }}
                />
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                <a
                  className="btn btn-secondary btn-sm"
                  href={table.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir
                </a>
                <button className="btn btn-ghost btn-sm" onClick={() => void regen(table)}>
                  Novo código
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ color: "var(--danger)" }}
                  onClick={() => setDeleteTarget(table)}
                >
                  Remover
                </button>
              </div>
            </article>
          ))}
          {tables.length === 0 && (
            <div className="card" style={{ padding: 20, color: "var(--ink-muted)" }}>
              Nenhuma mesa cadastrada.
            </div>
          )}
        </div>
      )}

      <Modal
        open={!!deleteTarget}
        title="Remover mesa"
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>
              Voltar
            </button>
            <button
              className="btn btn-primary"
              style={{ background: "var(--danger)" }}
              onClick={() => void remove()}
            >
              Remover
            </button>
          </>
        }
      >
        <p>
          A mesa <strong>{deleteTarget?.name}</strong> será removida. O QR antigo deixará de
          funcionar.
        </p>
      </Modal>
    </div>
  );
}
