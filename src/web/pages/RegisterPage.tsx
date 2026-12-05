import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";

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
          <Link to="/entrar" style={{ color: "var(--terra-text)", fontWeight: 600 }}>
            Entrar
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} style={{ display: "grid", gap: 16 }}>
        {error && (
          <div className="notice notice-error" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label className="field-label" htmlFor="name">
            Seu nome
          </label>
          <input
            className="input"
            id="name"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="establishmentName">
            Nome da casa
          </label>
          <input
            className="input"
            id="establishmentName"
            required
            maxLength={80}
            value={establishmentName}
            onChange={(e) => setEstablishmentName(e.target.value)}
            placeholder="Ex.: Cantina do Largo"
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="city">
            Cidade (opcional)
          </label>
          <input
            className="input"
            id="city"
            maxLength={80}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            autoComplete="address-level2"
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="email">
            E-mail
          </label>
          <input
            className="input"
            id="email"
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="password">
            Senha
          </label>
          <input
            className="input"
            id="password"
            type="password"
            required
            minLength={8}
            maxLength={200}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
          <p className="field-hint">Pelo menos 8 caracteres.</p>
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
          {loading ? "Criando conta…" : "Criar conta"}
        </button>
      </form>
    </AuthShell>
  );
}
