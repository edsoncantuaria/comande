import { FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";

function suggestSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function OnboardingPage() {
  const { establishment, refresh } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [city, setCity] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [tableCount, setTableCount] = useState(6);
  const [firstCategory, setFirstCategory] = useState("Lanches");
  const [loadExampleMenu, setLoadExampleMenu] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    if (establishment) {
      setName((v) => v || establishment.name);
      setCity((v) => v || establishment.city || "");
      setWhatsapp((v) => v || establishment.whatsapp || "");
      setSlug((v) => v || establishment.slug || "");
    }
  }, [establishment]);

  function onNameChange(v: string) {
    setName(v);
    if (!slugTouched) setSlug(suggestSlug(v));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/establishment/onboarding", {
        method: "POST",
        body: JSON.stringify({
          name,
          slug,
          city,
          whatsapp: whatsapp || null,
          tableCount,
          firstCategory: loadExampleMenu ? "" : firstCategory,
          loadExampleMenu,
        }),
      });
      await refresh();
      navigate("/painel", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível salvar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Prepare sua casa"
      subtitle="Só o essencial para começar. O cardápio e os detalhes ficam a um passo."
    >
      <form onSubmit={onSubmit} style={{ display: "grid", gap: 16 }}>
        {error && (
          <div className="notice notice-error" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label className="field-label" htmlFor="name">
            Nome da casa
          </label>
          <input
            className="input"
            id="name"
            required
            maxLength={80}
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="slug">
            Endereço do cardápio
          </label>
          <input
            className="input"
            id="slug"
            required
            maxLength={48}
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(suggestSlug(e.target.value));
            }}
          />
          <p className="field-hint">Seus clientes vão acessar por /c/{slug || "sua-casa"}</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div className="field">
            <label className="field-label" htmlFor="city">
              Cidade
            </label>
            <input
              className="input"
              id="city"
              maxLength={80}
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="whatsapp">
              WhatsApp (opcional)
            </label>
            <input
              className="input"
              id="whatsapp"
              maxLength={30}
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="11999990000"
            />
          </div>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="tableCount">
            Quantas mesas?
          </label>
          <input
            className="input"
            id="tableCount"
            type="number"
            min={0}
            max={100}
            value={tableCount}
            onChange={(e) => setTableCount(Number(e.target.value))}
          />
          <p className="field-hint">
            Você pode ajustar depois. Use 0 se quiser começar só pelo balcão.
          </p>
        </div>

        <div
          style={{
            padding: 16,
            background: "var(--paper-warm)",
            borderRadius: 12,
            border: "1px solid var(--line)",
          }}
        >
          <label style={{ display: "flex", gap: 12, alignItems: "flex-start", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={loadExampleMenu}
              onChange={(e) => setLoadExampleMenu(e.target.checked)}
              style={{ marginTop: 4, width: 18, height: 18, accentColor: "var(--terra)" }}
            />
            <span>
              <span style={{ display: "block", fontWeight: 600, color: "var(--ink)" }}>
                Carregar cardápio de exemplo
              </span>
              <span
                style={{ display: "block", fontSize: 14, color: "var(--ink-muted)", marginTop: 4 }}
              >
                Categorias e itens fictícios para você ver tudo funcionando. Você pode editar ou
                apagar depois.
              </span>
            </span>
          </label>
          {!loadExampleMenu && (
            <div className="field" style={{ marginTop: 14 }}>
              <label className="field-label" htmlFor="firstCategory">
                Nome da primeira categoria
              </label>
              <input
                className="input"
                id="firstCategory"
                maxLength={60}
                value={firstCategory}
                onChange={(e) => setFirstCategory(e.target.value)}
                placeholder="Ex.: Lanches"
              />
            </div>
          )}
        </div>

        <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
          {loading ? "Salvando…" : "Abrir meu painel"}
        </button>
      </form>
    </AuthShell>
  );
}
