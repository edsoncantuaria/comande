import { useState } from "react";
import { ApiError } from "../../lib/api";
import { formatBRL } from "../../lib/format";
import type { CartItem } from "../../lib/menu-types";
import { Button } from "../../ui/Button";
import { Field, Input, Textarea } from "../../ui/Field";
import { IconArrowRight, IconClose } from "../../ui/Icons";

export function CheckoutSheet({
  cart,
  total,
  onClose,
  onSubmit,
}: {
  cart: CartItem[];
  total: number;
  onClose: () => void;
  onSubmit: (name: string, note: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      await onSubmit(name.trim(), note.trim());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível enviar o pedido.");
      setLoading(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="modal-panel" role="dialog" aria-modal="true" aria-label="Finalizar pedido">
        <div className="modal-header">
          <h2 className="font-display text-2xl m-0 text-[var(--ink)]">Finalizar pedido</h2>
          <button
            type="button"
            className="btn btn--icon"
            onClick={onClose}
            disabled={loading}
            aria-label="Voltar"
          >
            <IconClose size={18} />
          </button>
        </div>

        <div className="modal-body grid gap-4">
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
            >
              {error}
            </div>
          )}

          <Field id="customerName" label="Seu nome (opcional)">
            <Input
              id="customerName"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Para chamarem quando ficar pronto"
            />
          </Field>

          <Field id="orderNote" label="Observação do pedido (opcional)">
            <Textarea
              id="orderNote"
              rows={2}
              maxLength={280}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: trazer guardanapos"
            />
          </Field>

          <div className="p-4 rounded-2xl bg-[var(--bg-tile)] border border-[var(--border-soft)]">
            <p className="font-extrabold text-sm text-[var(--ink)] mb-2">Resumo</p>
            <div className="grid gap-1 text-sm text-[var(--ink-muted)]">
              {cart.map((item) => (
                <p key={item.key}>
                  {item.quantity}x {item.name} — {formatBRL(item.lineTotalCents)}
                </p>
              ))}
            </div>
            <p className="mt-3 pt-2 border-t border-dashed border-[var(--border-soft)] font-extrabold text-[var(--ink)] tabular-nums">
              Total: {formatBRL(total)}
            </p>
          </div>

          <Button fullWidth loading={loading} onClick={() => void submit()}>
            {loading ? "Enviando pedido…" : "Enviar pedido"}
            {!loading && <IconArrowRight size={18} />}
          </Button>
        </div>
      </div>
    </div>
  );
}
