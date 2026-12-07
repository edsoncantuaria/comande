import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BrandMark } from "../components/Brand";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Button } from "../ui/Button";
import { IconPrinter } from "../ui/Icons";

interface Table {
  id: number;
  name: string;
  url: string;
}

export function PrintTablesPage() {
  const { establishment } = useAuth();
  const [tables, setTables] = useState<Table[]>([]);

  useEffect(() => {
    void (async () => {
      const data = await api<{ tables: Table[] }>("/api/tables");
      setTables(data.tables);
    })();
  }, []);

  return (
    <div className="min-h-dvh bg-white text-[var(--ink)]">
      <div className="no-print awning-top-bar" aria-hidden="true" />
      <header className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-[var(--bg-tile)] border-b border-[var(--border-soft)]">
        <div>
          <p className="font-display font-extrabold text-lg text-[var(--ink)]">Imprimir QRs</p>
          <p className="text-sm text-[var(--ink-muted)]">
            Use a impressão do navegador. O layout foi preparado para A4.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link className="btn btn--ghost btn--sm" to="/painel/mesas">
            Voltar
          </Link>
          <Button size="sm" onClick={() => window.print()}>
            <IconPrinter size={16} />
            Imprimir
          </Button>
        </div>
      </header>

      <main id="conteudo" className="p-6 max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <BrandMark size={40} />
          <div>
            <h1 className="font-display text-2xl m-0">{establishment?.name ?? "Comandê"}</h1>
            <p className="text-sm text-[var(--ink-muted)]">
              Aponte a câmera para ver o cardápio e fazer o pedido.
            </p>
          </div>
        </div>

        <div className="print-grid grid gap-5 sm:grid-cols-2">
          {tables.map((table) => (
            <article
              key={table.id}
              className="print-card p-5 rounded-2xl border-2 border-[var(--teal-deep)] bg-white flex flex-col sm:flex-row items-center gap-4"
            >
              <img
                src={`/api/tables/${table.id}/qr.svg`}
                alt={`QR da ${table.name}`}
                width={140}
                height={140}
                className="w-[140px] h-[140px] shrink-0"
              />
              <div className="text-center sm:text-left min-w-0">
                <p className="text-xs font-extrabold text-[var(--teal)]">Comandê</p>
                <p className="font-display text-3xl font-black text-[var(--ink)] my-1">
                  {table.name}
                </p>
                <p className="text-sm text-[var(--ink)]">
                  Aponte a câmera do celular para ver o cardápio e fazer seu pedido.
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] mt-2 break-all">{table.url}</p>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
