import { FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { api, ApiError } from "../lib/api";

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("As senhas não conferem.");
      return;
    }
    setLoading(true);
    try {
      await api("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível redefinir a senha.");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <AuthShell title="Link inválido" subtitle="Este link de redefinição está incompleto.">
        <div className="notice notice-error" role="alert">
          Falta o token de redefinição.
        </div>
        <p style={{ marginTop: 16 }}>
          <Link to="/esqueci-senha" style={{ color: "var(--terra-text)", fontWeight: 600 }}>
            Pedir um novo link
          </Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Nova senha"
      subtitle="Escolha uma nova senha para sua conta."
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
          Senha redefinida.{" "}
          <Link to="/entrar" style={{ color: "#1F5A3D", fontWeight: 700 }}>
            Entrar com a nova senha
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} style={{ display: "grid", gap: 16 }}>
          {error && (
            <div className="notice notice-error" role="alert">
              {error}
            </div>
          )}
          <div className="field">
            <label className="field-label" htmlFor="password">
              Nova senha
            </label>
            <input
              className="input"
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
            <p className="field-hint">Pelo menos 8 caracteres.</p>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="confirm">
              Confirmar senha
            </label>
            <input
              className="input"
              id="confirm"
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
            {loading ? "Salvando…" : "Redefinir senha"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
