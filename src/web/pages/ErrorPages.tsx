import { Link } from "react-router-dom";
import { BrandMark } from "../components/Brand";

function ErrorShell({ code, title, message }: { code: string; title: string; message: string }) {
  return (
    <div className="auth-page">
      <div className="awning-top-bar" aria-hidden="true" />
      <main id="conteudo" className="auth-main">
        <div className="auth-card">
          <div className="flex items-center gap-3 mb-4">
            <BrandMark size={42} />
            <span className="pill-kicker pill-kicker--guava">Erro {code}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl mb-2 text-[var(--ink)]">{title}</h1>
          <p className="text-[var(--ink-muted)] mb-6">{message}</p>
          <div className="flex flex-wrap gap-3">
            <Link className="btn btn--primary" to="/">
              Ir para o início
            </Link>
            <Link className="btn btn--teal" to="/entrar">
              Entrar
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <ErrorShell
      code="404"
      title="Página não encontrada"
      message="O endereço que você abriu não existe ou mudou de lugar."
    />
  );
}

export function ForbiddenPage() {
  return (
    <ErrorShell code="403" title="Sem permissão" message="Você não tem permissão para ver isso." />
  );
}

export function RateLimitPage() {
  return (
    <ErrorShell code="429" title="Muitas tentativas" message="Aguarde um pouco e tente de novo." />
  );
}

export function ServerErrorPage() {
  return (
    <ErrorShell
      code="500"
      title="Algo deu errado"
      message="Tivemos um erro interno. Tente de novo em instantes."
    />
  );
}
