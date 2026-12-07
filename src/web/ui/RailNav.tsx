import { NavLink } from "react-router-dom";
import { BrandMark } from "../components/Brand";
import { IconBook, IconChart, IconFlame, IconQr, IconReceipt, IconSettings } from "./Icons";

const ITEMS = [
  { to: "/painel", label: "Pedidos", end: true, icon: IconReceipt },
  { to: "/painel/cardapio", label: "Cardápio", end: false, icon: IconBook },
  { to: "/cozinha", label: "KDS", end: false, icon: IconFlame },
  { to: "/painel/mesas", label: "Mesas e QR", end: false, icon: IconQr },
  { to: "/painel/relatorios", label: "Relatórios", end: false, icon: IconChart },
  { to: "/painel/configuracoes", label: "Configurações", end: false, icon: IconSettings },
] as const;

interface RailNavProps {
  dark?: boolean;
  userName?: string;
  establishmentName?: string;
  onLogout?: () => void;
}

export function RailNav({ dark = false, userName, establishmentName, onLogout }: RailNavProps) {
  return (
    <aside className={`rail ${dark ? "kds-rail" : ""}`} aria-label="Navegação do painel">
      <NavLink to="/painel" className="rail__brand" aria-label="Comandê, ir para pedidos">
        <BrandMark tone="light" size={40} />
        <span className="font-display text-sm font-black tracking-tight">Comandê</span>
      </NavLink>

      <nav className="rail__nav">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `rail__link ${isActive ? "is-active" : ""}`}
            >
              <Icon size={20} />
              <span className="text-center leading-tight">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="rail__footer">
        {userName && (
          <p className="text-xs font-extrabold text-white truncate max-w-full">{userName}</p>
        )}
        {establishmentName && (
          <p className="text-[11px] text-[var(--teal-soft)] leading-tight line-clamp-2">
            {establishmentName}
          </p>
        )}
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="mt-1 px-3 py-1.5 min-h-[36px] rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer border-0"
          >
            Sair
          </button>
        )}
      </div>
    </aside>
  );
}
