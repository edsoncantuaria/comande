import { Link } from "react-router-dom";
import { Brand } from "./Brand";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="page" style={{ background: "var(--paper)" }}>
      <header style={{ padding: "24px 0" }}>
        <div className="container-shell">
          <Link
            to="/"
            style={{ textDecoration: "none" }}
            aria-label="Comandê, ir para a página inicial"
          >
            <Brand />
          </Link>
        </div>
      </header>
      <main
        id="conteudo"
        className="page-main"
        style={{ display: "flex", alignItems: "flex-start", padding: "24px 0 64px" }}
      >
        <div className="container-shell" style={{ display: "grid", placeItems: "center" }}>
          <div className="card" style={{ width: "min(520px, 100%)", padding: "32px 28px" }}>
            <p
              style={{
                color: "var(--terra-text)",
                fontWeight: 700,
                fontSize: 13,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              Comandê
            </p>
            <h1
              className="font-display"
              style={{ fontSize: 40, lineHeight: 1.1, marginBottom: 10, color: "var(--ink)" }}
            >
              {title}
            </h1>
            <p
              style={{ color: "var(--ink-muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 24 }}
            >
              {subtitle}
            </p>
            {children}
            {footer ? (
              <div
                style={{ marginTop: 20, color: "var(--ink-muted)", fontSize: 14, lineHeight: 1.6 }}
              >
                {footer}
              </div>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
