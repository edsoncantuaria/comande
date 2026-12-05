import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { BrandMark } from "../components/Brand";
import { useAuth } from "../lib/auth";

const navItems = [
  { to: "/painel", label: "Pedidos", end: true },
  { to: "/painel/cardapio", label: "Cardápio" },
  { to: "/painel/mesas", label: "Mesas e QR" },
  { to: "/painel/relatorios", label: "Relatórios" },
  { to: "/painel/configuracoes", label: "Configurações" },
];

export function PanelLayout() {
  const { establishment, user, logout } = useAuth();
  const navigate = useNavigate();

  async function onLogout() {
    await logout();
    navigate("/entrar");
  }

  return (
    <div className="page" style={{ background: "var(--paper)" }}>
      <header
        style={{
          borderBottom: "1px solid var(--line)",
          background: "rgba(250,246,240,.92)",
          backdropFilter: "blur(8px)",
          position: "sticky",
          top: 0,
          zIndex: 20,
        }}
      >
        <div
          className="container-shell"
          style={{
            minHeight: 68,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            paddingBlock: 10,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <NavLink
              to="/painel"
              style={{
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                color: "var(--ink)",
              }}
            >
              <BrandMark size={34} />
              <span className="font-display" style={{ fontSize: 26, lineHeight: 1 }}>
                Comandê
              </span>
            </NavLink>
            {establishment && (
              <span
                style={{
                  color: "var(--ink-muted)",
                  fontSize: 14,
                  borderLeft: "1px solid var(--line-strong)",
                  paddingLeft: 14,
                }}
              >
                {establishment.name}
              </span>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <NavLink to="/cozinha" className="btn btn-secondary btn-sm">
              Abrir cozinha
            </NavLink>
            <span style={{ fontSize: 14, color: "var(--ink-muted)" }}>{user?.name}</span>
            <button className="btn btn-ghost btn-sm" onClick={onLogout}>
              Sair
            </button>
          </div>
        </div>
        <div
          className="container-shell"
          style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 10 }}
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              style={({ isActive }) => ({
                padding: "10px 14px",
                borderRadius: 999,
                textDecoration: "none",
                fontSize: 14,
                fontWeight: 600,
                whiteSpace: "nowrap",
                color: isActive ? "var(--ink)" : "var(--ink-muted)",
                background: isActive ? "var(--paper-warm)" : "transparent",
                border: isActive ? "1px solid var(--line-strong)" : "1px solid transparent",
              })}
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      </header>
      <main id="conteudo" className="page-main" style={{ padding: "28px 0 56px" }}>
        <div className="container-shell">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
