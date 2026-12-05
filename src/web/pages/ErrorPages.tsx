import { Link } from "react-router-dom";
import { BrandMark } from "../components/Brand";

function ErrorShell({ code, title, message }: { code: string; title: string; message: string }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--paper)",
        display: "grid",
        placeItems: "center",
        padding: 24,
      }}
    >
      <div className="card" style={{ padding: 32, maxWidth: 520, width: "100%" }}>
        <BrandMark size={40} />
        <p
          style={{
            marginTop: 18,
            color: "var(--terra-text)",
            fontWeight: 800,
            fontSize: 13,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          Erro {code}
        </p>
        <h1
          className="font-display"
          style={{ fontSize: 40, lineHeight: 1.1, marginTop: 8, marginBottom: 10 }}
        >
          {title}
        </h1>
        <p style={{ color: "var(--ink-muted)", lineHeight: 1.7 }}>{message}</p>
        <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
          <Link className="btn btn-primary" to="/">
            Ir para o início
          </Link>
          <Link className="btn btn-secondary" to="/entrar">
            Entrar
          </Link>
        </div>
      </div>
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
