import { FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Button } from "../ui/Button";
import { Field, Input } from "../ui/Field";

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
      <form onSubmit={onSubmit} className="grid gap-4">
        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
          >
            {error}
          </div>
        )}

        <Field id="name" label="Nome da casa">
          <Input
            id="name"
            required
            maxLength={80}
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
          />
        </Field>

        <Field
          id="slug"
          label="Endereço do cardápio"
          hint={`Seus clientes vão acessar por /c/${slug || "sua-casa"}`}
        >
          <Input
            id="slug"
            required
            maxLength={48}
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(suggestSlug(e.target.value));
            }}
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="city" label="Cidade">
            <Input
              id="city"
              maxLength={80}
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </Field>
          <Field id="whatsapp" label="WhatsApp (opcional)">
            <Input
              id="whatsapp"
              maxLength={30}
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="11999990000"
            />
          </Field>
        </div>

        <Field
          id="tableCount"
          label="Quantas mesas?"
          hint="Você pode ajustar depois. Use 0 se quiser começar só pelo balcão."
        >
          <Input
            id="tableCount"
            type="number"
            min={0}
            max={100}
            value={tableCount}
            onChange={(e) => setTableCount(Number(e.target.value))}
          />
        </Field>

        <div className="p-4 rounded-2xl bg-[var(--bg-tile)] border border-[var(--border-soft)] grid gap-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={loadExampleMenu}
              onChange={(e) => setLoadExampleMenu(e.target.checked)}
              className="mt-1 w-5 h-5 accent-[var(--teal)]"
            />
            <span>
              <span className="block font-extrabold text-sm text-[var(--ink)]">
                Carregar cardápio de exemplo
              </span>
              <span className="block text-xs text-[var(--ink-muted)] mt-0.5">
                Categorias e itens fictícios para você ver tudo funcionando. Você pode editar ou
                apagar depois.
              </span>
            </span>
          </label>
          {!loadExampleMenu && (
            <Field id="firstCategory" label="Nome da primeira categoria">
              <Input
                id="firstCategory"
                maxLength={60}
                value={firstCategory}
                onChange={(e) => setFirstCategory(e.target.value)}
                placeholder="Ex.: Lanches"
              />
            </Field>
          )}
        </div>

        <Button type="submit" fullWidth loading={loading}>
          {loading ? "Salvando…" : "Abrir meu painel"}
        </Button>
      </form>
    </AuthShell>
  );
}
