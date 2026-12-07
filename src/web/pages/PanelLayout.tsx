import { Outlet, useNavigate } from "react-router-dom";
import { Brand } from "../components/Brand";
import { useAuth } from "../lib/auth";
import { RailNav } from "../ui/RailNav";

export function PanelLayout() {
  const { establishment, user, logout } = useAuth();
  const navigate = useNavigate();

  async function onLogout() {
    await logout();
    navigate("/entrar");
  }

  return (
    <div className="panel-shell">
      <header className="panel-mobile-top">
        <Brand tone="light" size={32} />
        <div className="flex items-center gap-2">
          {establishment && (
            <span className="text-xs font-bold text-[var(--teal-soft)] max-w-[140px] truncate">
              {establishment.name}
            </span>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-2 min-h-[44px] rounded-full bg-white/15 text-white text-xs font-extrabold border-0 cursor-pointer"
          >
            Sair
          </button>
        </div>
      </header>

      <RailNav userName={user?.name} establishmentName={establishment?.name} onLogout={onLogout} />

      <main id="conteudo" className="panel-main">
        <div className="max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
