import { useState } from "react";
import { Link } from "react-router-dom";
import { Brand } from "../../components/Brand";
import { IconArrowRight, IconClose, IconMenu, IconPlus } from "../../ui/Icons";

export function LandingNav() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <div className="awning-top-bar" aria-hidden="true" />
      <header className="landing-nav">
        <div className="wrap landing-nav__inner">
          <Link to="/" className="no-underline" aria-label="Comandê, início">
            <Brand size={36} />
          </Link>

          <nav className="landing-nav__links" aria-label="Navegação principal">
            <a href="#como-funciona">Como funciona</a>
            <a href="#recursos">Recursos</a>
            <a href="#planos">Planos</a>
            <a href="#faq">Dúvidas</a>
          </nav>

          <div className="landing-nav__actions">
            <Link to="/entrar" className="btn btn--teal btn--sm landing-nav__desktop-login">
              Entrar
              <IconArrowRight size={16} />
            </Link>
            <Link to="/criar-conta" className="btn btn--primary btn--sm">
              Criar conta
              <IconPlus size={16} />
            </Link>
            <button
              type="button"
              className="btn btn--icon landing-nav__burger"
              aria-expanded={menuOpen}
              aria-controls="toldo-menu"
              aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? <IconClose size={20} /> : <IconMenu size={20} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="toldo-menu" className="landing-drawer" aria-label="Menu mobile">
            <a href="#como-funciona" onClick={() => setMenuOpen(false)}>
              Como funciona
            </a>
            <a href="#recursos" onClick={() => setMenuOpen(false)}>
              Recursos
            </a>
            <a href="#planos" onClick={() => setMenuOpen(false)}>
              Planos
            </a>
            <a href="#faq" onClick={() => setMenuOpen(false)}>
              Perguntas frequentes
            </a>
            <Link to="/entrar" onClick={() => setMenuOpen(false)}>
              Entrar no painel
            </Link>
          </nav>
        )}
      </header>
    </>
  );
}
