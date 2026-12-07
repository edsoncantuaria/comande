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
    <div className="auth-page">
      <div className="awning-top-bar" aria-hidden="true" />
      <header className="py-5">
        <div className="wrap">
          <Link
            to="/"
            className="inline-flex items-center no-underline"
            aria-label="Comandê, ir para a página inicial"
          >
            <Brand size={38} />
          </Link>
        </div>
      </header>
      <main id="conteudo" className="auth-main">
        <div className="auth-card">
          <span className="pill-kicker pill-kicker--butter mb-3">Comandê</span>
          <h1 className="font-display text-3xl sm:text-4xl mb-2 text-[var(--ink)]">{title}</h1>
          <p className="text-[var(--ink-muted)] text-base mb-6">{subtitle}</p>
          {children}
          {footer ? (
            <div className="mt-6 pt-4 border-t border-dashed border-[var(--border-soft)] text-sm text-[var(--ink-muted)]">
              {footer}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
