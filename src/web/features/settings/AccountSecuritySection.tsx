import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { Button } from "../../ui/Button";
import { Field, Input } from "../../ui/Field";

export function AccountSecuritySection() {
  const { logout } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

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
    <>
      <form onSubmit={changePassword} className="plate p-6 grid gap-4">
        <h2 className="font-display text-xl">Alterar senha</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="currentPassword" label="Senha atual">
            <Input
              id="currentPassword"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </Field>
          <Field id="newPassword" label="Nova senha">
            <Input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
            />
          </Field>
        </div>
        <div>
          <Button variant="teal" type="submit">
            Alterar senha
          </Button>
        </div>
      </form>

      <div className="plate p-6 border-[var(--guava)] bg-[var(--guava-soft)]/40">
        <h2 className="font-display text-xl text-[var(--guava-deep)]">Apagar conta</h2>
        <p className="text-sm text-[var(--ink-muted)] mt-1 mb-4">
          Isso remove sua conta, estabelecimento, cardápio e pedidos. Não há como desfazer.
        </p>
        <Button variant="danger" onClick={() => setDeleteOpen(true)}>
          Apagar minha conta
        </Button>
      </div>

      <Modal
        open={deleteOpen}
        title="Apagar conta"
        tone="danger"
        onClose={() => setDeleteOpen(false)}
        actions={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Voltar
            </Button>
            <Button variant="danger" onClick={() => void deleteAccount()}>
              Apagar conta
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--ink-muted)] mb-4">
          Confirme sua senha para apagar a conta e todos os dados.
        </p>
        <Field id="deletePassword" label="Senha">
          <Input
            id="deletePassword"
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
          />
        </Field>
      </Modal>
    </>
  );
}
