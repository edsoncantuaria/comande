import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { api, ApiError } from "../lib/api";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível enviar o link.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Esqueci a senha"
      subtitle="Informe seu e-mail. Se ele estiver cadastrado, enviaremos um link para criar uma nova senha."
      footer={
        <p>
          <Link to="/entrar" style={{ color: "var(--terra-text)", fontWeight: 600 }}>
            Voltar para entrar
          </Link>
        </p>
      }
    >
      {done ? (
        <div className="notice notice-success" role="status">
          Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.
        </div>
      ) : (
        <form onSubmit={onSubmit} style={{ display: "grid", gap: 16 }}>
          {error && (
            <div className="notice notice-error" role="alert">
              {error}
            </div>
          )}
          <div className="field">
            <label className="field-label" htmlFor="email">
              E-mail
            </label>
            <input
              className="input"
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
            {loading ? "Enviando…" : "Enviar link"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
