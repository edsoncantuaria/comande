import { FormEvent, useEffect, useState } from "react";
import { useToast } from "../components/Toast";
import { AccountSecuritySection } from "../features/settings/AccountSecuritySection";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Button } from "../ui/Button";
import { Field, Input } from "../ui/Field";

export function SettingsPage() {
  const { establishment, refresh } = useAuth();
  const { show } = useToast();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [city, setCity] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [isOpen, setIsOpen] = useState(true);
  const [serviceFeePercent, setServiceFeePercent] = useState(0);
  const [kdsAttentionMin, setKdsAttentionMin] = useState(10);
  const [kdsLateMin, setKdsLateMin] = useState(20);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!establishment) return;
    setName(establishment.name);
    setSlug(establishment.slug);
    setCity(establishment.city || "");
    setWhatsapp(establishment.whatsapp || "");
    setIsOpen(establishment.isOpen);
    setServiceFeePercent(establishment.serviceFeePercent);
    setKdsAttentionMin(establishment.kdsAttentionMin);
    setKdsLateMin(establishment.kdsLateMin);
  }, [establishment]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/establishment", {
        method: "PATCH",
        body: JSON.stringify({
          name,
          slug,
          city,
          whatsapp: whatsapp || null,
          isOpen,
          serviceFeePercent,
          kdsAttentionMin,
          kdsLateMin,
        }),
      });
      await refresh();
      show("Configurações salvas.", "success");
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao salvar.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6">
      <header className="page-head mb-0">
        <div>
          <span className="pill-kicker pill-kicker--butter">Configurações</span>
          <h1 className="page-head__title">Sua casa</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Dados do cardápio, abertura da casa e tempos de alerta da cozinha.
          </p>
        </div>
      </header>

      <form onSubmit={save} className="plate p-6 grid gap-5">
        <h2 className="font-display text-xl">Dados do estabelecimento</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="name" label="Nome">
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={80}
            />
          </Field>
          <Field id="slug" label="Endereço (slug)">
            <Input
              id="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              required
              maxLength={48}
            />
          </Field>
          <Field id="city" label="Cidade">
            <Input
              id="city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              maxLength={80}
            />
          </Field>
          <Field id="whatsapp" label="WhatsApp">
            <Input
              id="whatsapp"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              maxLength={30}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            id="fee"
            label="Taxa de serviço (%)"
            hint="Informativa, não é cobrada pelo Comandê."
          >
            <Input
              id="fee"
              type="number"
              min={0}
              max={100}
              value={serviceFeePercent}
              onChange={(e) => setServiceFeePercent(Number(e.target.value))}
            />
          </Field>
          <Field id="att" label="Atenção no KDS (min)">
            <Input
              id="att"
              type="number"
              min={1}
              max={240}
              value={kdsAttentionMin}
              onChange={(e) => setKdsAttentionMin(Number(e.target.value))}
            />
          </Field>
          <Field id="late" label="Atrasado no KDS (min)">
            <Input
              id="late"
              type="number"
              min={1}
              max={480}
              value={kdsLateMin}
              onChange={(e) => setKdsLateMin(Number(e.target.value))}
            />
          </Field>
        </div>

        <label className="check-row">
          <input type="checkbox" checked={isOpen} onChange={(e) => setIsOpen(e.target.checked)} />
          <span>Casa aberta para receber pedidos</span>
        </label>

        <div>
          <Button type="submit" loading={saving}>
            {saving ? "Salvando…" : "Salvar configurações"}
          </Button>
        </div>
      </form>

      <AccountSecuritySection />
    </div>
  );
}
