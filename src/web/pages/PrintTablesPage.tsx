import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { BrandMark } from "../components/Brand";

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
    <div style={{ background: "#fff", minHeight: "100vh", color: "#1F1713" }}>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff !important; }
          .print-sheet { padding: 0 !important; }
          .qr-grid { gap: 12mm !important; grid-template-columns: repeat(2, 1fr) !important; }
          .qr-card { break-inside: avoid; page-break-inside: avoid; grid-template-columns: 140px 1fr !important; }
        }
        @page { size: A4; margin: 12mm; }
        @media screen and (max-width: 700px) {
          .qr-grid { grid-template-columns: 1fr !important; }
          .qr-card { grid-template-columns: 1fr !important; justify-items: center; text-align: center; }
        }
      `}</style>
      <div
        className="no-print"
        style={{
          padding: 16,
          borderBottom: "1px solid #ddd",
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          alignItems: "center",
          background: "#FAF6F0",
        }}
      >
        <div>
          <p style={{ fontWeight: 700 }}>Imprimir QRs</p>
          <p style={{ color: "#6E6259", fontSize: 14 }}>
            Use a impressão do navegador. O layout foi preparado para A4.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="btn btn-secondary btn-sm" to="/painel/mesas">
            Voltar
          </Link>
          <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
            Imprimir
          </button>
        </div>
      </div>

      <div className="print-sheet" style={{ padding: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
          <BrandMark size={40} />
          <div>
            <p
              style={{
                fontFamily: "Playfair Display, Georgia, serif",
                fontSize: 28,
                lineHeight: 1,
              }}
            >
              {establishment?.name ?? "Comandê"}
            </p>
            <p style={{ color: "#6E6259", fontSize: 14, marginTop: 4 }}>
              Aponte a câmera para ver o cardápio e fazer o pedido.
            </p>
          </div>
        </div>

        <div
          className="qr-grid"
          style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 20 }}
        >
          {tables.map((table) => (
            <article
              key={table.id}
              className="qr-card"
              style={{
                border: "1px solid rgba(31,23,19,.18)",
                borderRadius: 16,
                padding: 20,
                display: "grid",
                gridTemplateColumns: "140px minmax(0, 1fr)",
                gap: 16,
                alignItems: "center",
                minHeight: 180,
              }}
            >
              <img
                src={`/api/tables/${table.id}/qr.svg`}
                alt={`QR da ${table.name}`}
                width={140}
                height={140}
                style={{ width: 140, height: 140 }}
              />
              <div>
                <p
                  style={{
                    fontSize: 12,
                    color: "#6E6259",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    fontWeight: 700,
                  }}
                >
                  Comandê
                </p>
                <p
                  style={{
                    fontFamily: "Playfair Display, Georgia, serif",
                    fontSize: 34,
                    lineHeight: 1.1,
                    marginTop: 6,
                    marginBottom: 8,
                  }}
                >
                  {table.name}
                </p>
                <p style={{ fontSize: 14, color: "#1F1713", lineHeight: 1.5 }}>
                  Aponte a câmera do celular para ver o cardápio e fazer seu pedido.
                </p>
                <p
                  style={{ fontSize: 11, color: "#6E6259", marginTop: 10, wordBreak: "break-all" }}
                >
                  {table.url}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
