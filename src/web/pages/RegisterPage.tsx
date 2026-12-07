import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Button } from "../ui/Button";
import { Field, Input } from "../ui/Field";

export function RegisterPage() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [establishmentName, setEstablishmentName] = useState("");
  const [city, setCity] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password, establishmentName, city }),
      });
      await refresh();
      navigate("/painel/comecar", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível criar a conta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Criar conta"
      subtitle="Comece com o essencial. Você ajusta o cardápio e as mesas em seguida."
      footer={
        <p>
          Já tem conta?{" "}
          <Link to="/entrar" className="font-extrabold text-[var(--teal)] underline">
            Entrar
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
        <Field id="name" label="Seu nome">
          <Input
            id="name"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
          />
        </Field>
        <Field id="establishmentName" label="Nome da casa">
          <Input
            id="establishmentName"
            required
            maxLength={80}
            value={establishmentName}
            onChange={(e) => setEstablishmentName(e.target.value)}
            placeholder="Ex.: Cantina do Largo"
          />
        </Field>
        <Field id="city" label="Cidade (opcional)">
          <Input
            id="city"
            maxLength={80}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            autoComplete="address-level2"
          />
        </Field>
        <Field id="email" label="E-mail">
          <Input
            id="email"
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </Field>
        <Field id="password" label="Senha" hint="Pelo menos 8 caracteres.">
          <Input
            id="password"
            type="password"
            required
            minLength={8}
            maxLength={200}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </Field>
        <Button type="submit" fullWidth loading={loading}>
          {loading ? "Criando conta…" : "Criar conta"}
        </Button>
      </form>
    </AuthShell>
  );
}
