import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import { TableAccountModal } from "../features/tables/TableAccountModal";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatBRL } from "../lib/format";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input } from "../ui/Field";
import { IconArrowRight, IconPlus, IconPrinter } from "../ui/Icons";
import { CardSkeletonList } from "../ui/Skeleton";

interface Table {
  id: number;
  name: string;
  code: string;
  active: boolean;
  url: string;
  openOrdersCount?: number;
  openTotalCents?: number;
}

export function TablesPage() {
  const { establishment } = useAuth();
  const { show } = useToast();
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Table | null>(null);
  const [accountTarget, setAccountTarget] = useState<Table | null>(null);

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
      <header className="page-head">
        <div>
          <span className="pill-kicker pill-kicker--butter">Salão</span>
          <h1 className="page-head__title">Mesas e QR</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Cada mesa tem um código próprio. Imprima e coloque no salão.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {establishment && (
            <a
              className="btn btn--teal btn--sm"
              href={`/c/${encodeURIComponent(establishment.slug)}`}
              target="_blank"
              rel="noreferrer"
            >
              Abrir cardápio geral
              <IconArrowRight size={16} />
            </a>
          )}
          <Link className="btn btn--primary btn--sm" to="/painel/mesas/imprimir">
            <IconPrinter size={16} />
            Imprimir QRs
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

      <div className="plate plate--accent p-5 mb-6">
        <form onSubmit={create} className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <Field id="tableName" label="Nova mesa">
              <Input
                id="tableName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Mesa 09"
                required
                maxLength={40}
              />
            </Field>
          </div>
          <Button type="submit">
            <IconPlus size={18} />
            Adicionar mesa
          </Button>
        </form>
      </div>

      {loading ? (
        <CardSkeletonList count={3} />
      ) : tables.length === 0 ? (
        <EmptyState
          title="Nenhuma mesa cadastrada"
          description="Crie a primeira mesa acima para gerar o QR do salão ou do balcão."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((table) => (
            <article key={table.id} className="plate p-5 grid gap-4">
              <div>
                <h2 className="font-display text-xl text-[var(--ink)]">{table.name}</h2>
                <p className="text-xs font-extrabold mt-1 tabular-nums">
                  {(table.openOrdersCount ?? 0) > 0 ? (
                    <span className="text-[var(--teal-deep)]">
                      Em aberto: {formatBRL(table.openTotalCents ?? 0)} · {table.openOrdersCount}{" "}
                      {table.openOrdersCount === 1 ? "pedido" : "pedidos"}
                    </span>
                  ) : (
                    <span className="text-[var(--ink-muted)]">Conta zerada</span>
                  )}
                </p>
                <p className="text-xs text-[var(--ink-muted)] mt-1 break-all">{table.url}</p>
              </div>
              <div className="p-4 rounded-2xl bg-[var(--bg-tile)] border border-[var(--border-soft)] grid place-items-center">
                <img
                  src={`/api/tables/${table.id}/qr.svg`}
                  alt={`QR da ${table.name}`}
                  width={156}
                  height={156}
                  className="w-[156px] h-[156px]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="butter" size="sm" onClick={() => setAccountTarget(table)}>
                  Ver conta
                </Button>
                <a
                  className="btn btn--teal btn--sm"
                  href={table.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir
                </a>
                <Button variant="ghost" size="sm" onClick={() => void regen(table)}>
                  Novo código
                </Button>
                <Button variant="wavy-danger" size="sm" onClick={() => setDeleteTarget(table)}>
                  Remover
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        title="Remover mesa"
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        actions={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Voltar
            </Button>
            <Button variant="danger" onClick={() => void remove()}>
              Remover
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--ink-muted)]">
          A mesa <strong className="text-[var(--ink)]">{deleteTarget?.name}</strong> será removida.
          O QR antigo deixará de funcionar.
        </p>
      </Modal>
      <TableAccountModal
        tableId={accountTarget?.id ?? null}
        tableName={accountTarget?.name ?? ""}
        onClose={() => setAccountTarget(null)}
        onChanged={() => void load()}
      />
    </div>
  );
}
