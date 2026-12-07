import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { api, ApiError } from "../lib/api";
import { Button } from "../ui/Button";
import { Field, Input } from "../ui/Field";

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
          <Link to="/entrar" className="font-extrabold text-[var(--teal)] underline">
            Voltar para entrar
          </Link>
        </p>
      }
    >
      {done ? (
        <div
          role="status"
          className="p-4 rounded-xl bg-[var(--teal-soft)] text-[var(--teal-deep)] font-bold text-sm"
        >
          Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.
        </div>
      ) : (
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
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </Field>
          <Button type="submit" fullWidth loading={loading}>
            {loading ? "Enviando…" : "Enviar link"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
