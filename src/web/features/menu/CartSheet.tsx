import { formatBRL } from "../../lib/format";
import type { CartItem } from "../../lib/menu-types";
import { Button } from "../../ui/Button";
import { IconArrowRight, IconClose } from "../../ui/Icons";
import { PriceTag } from "../../ui/PriceTag";

export function CartSheet({
  cart,
  total,
  onClose,
  onRemove,
  onCheckout,
}: {
  cart: CartItem[];
  total: number;
  onClose: () => void;
  onRemove: (key: string) => void;
  onCheckout: () => void;
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel" role="dialog" aria-modal="true" aria-label="Seu pedido">
        <div className="modal-header">
          <h2 className="font-display text-2xl m-0 text-[var(--ink)]">Seu pedido</h2>
          <button type="button" className="btn btn--icon" onClick={onClose} aria-label="Fechar">
            <IconClose size={18} />
          </button>
        </div>

        <div className="modal-body grid gap-4">
          {cart.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">Sua sacola está vazia.</p>
          ) : (
            <>
              <div className="grid gap-3">
                {cart.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-3 pb-3 border-b border-dashed border-[var(--border-soft)]"
                  >
                    <div>
                      <p className="font-extrabold text-[var(--ink)]">
                        <span className="tabular-nums">{item.quantity}x</span> {item.name}
                      </p>
                      {item.options.length > 0 && (
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          {item.options.map((o) => o.optionName).join(", ")}
                        </p>
                      )}
                      {item.note && (
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">Obs.: {item.note}</p>
                      )}
                      <button
                        type="button"
                        className="btn btn--wavy btn--wavy-danger text-xs mt-1 px-0"
                        onClick={() => onRemove(item.key)}
                      >
                        Remover
                      </button>
                    </div>
                    <span className="font-extrabold tabular-nums text-[var(--ink)]">
                      {formatBRL(item.lineTotalCents)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-baseline justify-between pt-1">
                <span className="font-bold text-[var(--ink-muted)]">Total</span>
                <PriceTag cents={total} className="text-2xl" />
              </div>

              <Button fullWidth onClick={onCheckout}>
                Continuar
                <IconArrowRight size={18} />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
