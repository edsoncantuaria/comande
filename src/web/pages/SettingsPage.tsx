import { FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useToast } from "../components/Toast";
import { Modal } from "../components/Modal";

export function SettingsPage() {
  const { establishment, refresh, logout } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [city, setCity] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [isOpen, setIsOpen] = useState(true);
  const [serviceFeePercent, setServiceFeePercent] = useState(0);
  const [kdsAttentionMin, setKdsAttentionMin] = useState(10);
  const [kdsLateMin, setKdsLateMin] = useState(20);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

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

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    try {
      await api("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      show("Senha alterada.", "success");
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao alterar senha.", "error");
    }
  }

  async function deleteAccount() {
    try {
      await api("/api/auth/delete-account", {
        method: "POST",
        body: JSON.stringify({ password: deletePassword }),
      });
      await logout();
      navigate("/");
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao apagar conta.", "error");
    }
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div>
        <p
          style={{
            color: "var(--terra-text)",
            fontWeight: 700,
            fontSize: 13,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            marginBottom: 6,
          }}
        >
          Configurações
        </p>
        <h1 className="font-display" style={{ fontSize: 40, lineHeight: 1.1, color: "var(--ink)" }}>
          Sua casa
        </h1>
      </div>

      <form onSubmit={save} className="card" style={{ padding: 22, display: "grid", gap: 14 }}>
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>Dados do estabelecimento</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
          }}
        >
          <div className="field">
            <label className="field-label" htmlFor="name">
              Nome
            </label>
            <input
              className="input"
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={80}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="slug">
              Endereço (slug)
            </label>
            <input
              className="input"
              id="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              required
              maxLength={48}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="city">
              Cidade
            </label>
            <input
              className="input"
              id="city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              maxLength={80}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="whatsapp">
              WhatsApp
            </label>
            <input
              className="input"
              id="whatsapp"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              maxLength={30}
            />
          </div>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 14,
          }}
        >
          <div className="field">
            <label className="field-label" htmlFor="fee">
              Taxa de serviço (%)
            </label>
            <input
              className="input"
              id="fee"
              type="number"
              min={0}
              max={100}
              value={serviceFeePercent}
              onChange={(e) => setServiceFeePercent(Number(e.target.value))}
            />
            <p className="field-hint">Informativa, não é cobrada pelo Comandê.</p>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="att">
              Atenção no KDS (min)
            </label>
            <input
              className="input"
              id="att"
              type="number"
              min={1}
              max={240}
              value={kdsAttentionMin}
              onChange={(e) => setKdsAttentionMin(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="late">
              Atrasado no KDS (min)
            </label>
            <input
              className="input"
              id="late"
              type="number"
              min={1}
              max={480}
              value={kdsLateMin}
              onChange={(e) => setKdsLateMin(Number(e.target.value))}
            />
          </div>
        </div>
        <label style={{ display: "inline-flex", gap: 10, alignItems: "center", fontWeight: 600 }}>
          <input
            type="checkbox"
            checked={isOpen}
            onChange={(e) => setIsOpen(e.target.checked)}
            style={{ accentColor: "var(--terra)" }}
          />
          Casa aberta para receber pedidos
        </label>
        <div>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Salvando…" : "Salvar configurações"}
          </button>
        </div>
      </form>

      <form
        onSubmit={changePassword}
        className="card"
        style={{ padding: 22, display: "grid", gap: 14 }}
      >
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>Alterar senha</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
          }}
        >
          <div className="field">
            <label className="field-label" htmlFor="currentPassword">
              Senha atual
            </label>
            <input
              className="input"
              id="currentPassword"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="newPassword">
              Nova senha
            </label>
            <input
              className="input"
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>
        </div>
        <div>
          <button className="btn btn-secondary" type="submit">
            Alterar senha
          </button>
        </div>
      </form>

      <div className="card" style={{ padding: 22, borderColor: "#F0D6D3" }}>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#8E2D23" }}>Apagar conta</h2>
        <p style={{ color: "var(--ink-muted)", marginTop: 8, marginBottom: 14 }}>
          Isso remove sua conta, estabelecimento, cardápio e pedidos. Não há como desfazer.
        </p>
        <button className="btn btn-danger" onClick={() => setDeleteOpen(true)}>
          Apagar minha conta
        </button>
      </div>

      <Modal
        open={deleteOpen}
        title="Apagar conta"
        tone="danger"
        onClose={() => setDeleteOpen(false)}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setDeleteOpen(false)}>
              Voltar
            </button>
            <button
              className="btn btn-primary"
              style={{ background: "var(--danger)" }}
              onClick={() => void deleteAccount()}
            >
              Apagar conta
            </button>
          </>
        }
      >
        <p style={{ marginBottom: 14 }}>Confirme sua senha para apagar a conta e todos os dados.</p>
        <div className="field">
          <label className="field-label" htmlFor="deletePassword">
            Senha
          </label>
          <input
            className="input"
            id="deletePassword"
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
