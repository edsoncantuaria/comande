import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Button } from "../ui/Button";
import { Field, Input } from "../ui/Field";

export function LoginPage() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      await refresh();
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || "/painel", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível entrar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Entrar"
      subtitle="Acesse o painel da sua casa para ver pedidos, cardápio e mesas."
      footer={
        <p>
          Não tem conta?{" "}
          <Link to="/criar-conta" className="font-extrabold text-[var(--teal)] underline">
            Criar conta
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="grid gap-4">
        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
          >
            {error}
          </div>
        )}
        <Field id="email" label="E-mail">
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <div className="field">
          <div className="flex items-baseline justify-between gap-3">
            <label className="field__label" htmlFor="password">
              Senha
            </label>
            <Link
              to="/esqueci-senha"
              className="text-sm font-extrabold text-[var(--teal)] underline"
            >
              Esqueci a senha
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <Button type="submit" fullWidth loading={loading}>
          {loading ? "Entrando…" : "Entrar"}
        </Button>
      </form>
    </AuthShell>
  );
}
