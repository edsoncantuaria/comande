import { FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { api, ApiError } from "../lib/api";
import { Button } from "../ui/Button";
import { Field, Input } from "../ui/Field";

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
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
        >
          Falta o token de redefinição.
        </div>
        <p className="mt-4">
          <Link to="/esqueci-senha" className="font-extrabold text-[var(--teal)] underline">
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
          Senha redefinida.{" "}
          <Link to="/entrar" className="underline font-extrabold">
            Entrar com a nova senha
          </Link>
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
          <Field id="password" label="Nova senha" hint="Pelo menos 8 caracteres.">
            <Input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <Field id="confirm" label="Confirmar senha">
            <Input
              id="confirm"
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <Button type="submit" fullWidth loading={loading}>
            {loading ? "Salvando…" : "Redefinir senha"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
