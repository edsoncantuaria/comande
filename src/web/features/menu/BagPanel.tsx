import type { RefObject } from "react";
import { formatBRL } from "../../lib/format";
import type { CartItem } from "../../lib/menu-types";
import { Button } from "../../ui/Button";
import { IconArrowRight } from "../../ui/Icons";

interface BagPanelProps {
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  canOrder: boolean;
  flash: boolean;
  onOpenCart: () => void;
  desktopCounterRef: RefObject<HTMLSpanElement | null>;
  mobileCounterRef: RefObject<HTMLSpanElement | null>;
}

export function BagPanel({
  cart,
  cartCount,
  cartTotal,
  canOrder,
  flash,
  onOpenCart,
  desktopCounterRef,
  mobileCounterRef,
}: BagPanelProps) {
  const label =
    cartCount === 0
      ? "Sua sacola está vazia"
      : cartCount === 1
        ? "1 item na sacola"
        : `${cartCount} itens na sacola`;

  return (
    <>
      {/* Painel lateral fixo no desktop (>= 900px) */}
      <aside
        className={`bag-aside ${flash ? "is-flash" : ""}`}
        aria-label="Sua sacola"
        data-bag-aside=""
      >
        <div className="bag-aside__stripe" aria-hidden="true" />
        <div className="bag-aside__body">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl text-white m-0">Sua sacola</h2>
              <p className="text-xs text-[var(--teal-soft)] mt-0.5" aria-live="polite">
                {label}
              </p>
            </div>
            <span
              ref={desktopCounterRef}
              className="bag-aside__count tabular-nums"
              data-bag-count=""
            >
              {cartCount}
            </span>
          </div>

          <div className="bag-aside__list">
            {cart.length === 0 ? (
              <p className="text-[var(--teal-soft)]">
                {canOrder
                  ? "Toque no + de um item para montar seu pedido."
                  : "Cardápio em modo consulta."}
              </p>
            ) : (
              cart.map((entry) => (
                <div key={entry.key} className="flex justify-between gap-2 text-white font-bold">
                  <span>
                    {entry.quantity}x {entry.name}
                  </span>
                  <span className="tabular-nums">{formatBRL(entry.lineTotalCents)}</span>
                </div>
              ))
            )}
          </div>

          <div className="flex items-baseline justify-between">
            <span className="text-sm font-bold text-[var(--teal-soft)]">Total</span>
            <span
              className="font-display text-2xl font-black text-white tabular-nums"
              data-bag-total=""
            >
              {formatBRL(cartTotal)}
            </span>
          </div>

          <Button
            variant="primary"
            fullWidth
            disabled={!canOrder || cartCount === 0}
            onClick={onOpenCart}
          >
            Ver pedido
            <IconArrowRight size={18} />
          </Button>
        </div>
      </aside>

      {/* Barra fixa inferior no mobile (< 900px) */}
      {canOrder && (
        <div
          className={`bag-mobile-bar ${flash ? "is-flash" : ""}`}
          data-bag-bar=""
          aria-live="polite"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              ref={mobileCounterRef}
              className="bag-aside__count tabular-nums shrink-0"
              data-bag-count-mobile=""
            >
              {cartCount}
            </span>
            <div className="min-w-0">
              <p className="text-xs text-[var(--teal-soft)] truncate">{label}</p>
              <p className="font-display text-lg font-black text-white tabular-nums">
                {formatBRL(cartTotal)}
              </p>
            </div>
          </div>
          <Button variant="primary" size="sm" disabled={cartCount === 0} onClick={onOpenCart}>
            Ver pedido
            <IconArrowRight size={16} />
          </Button>
        </div>
      )}
    </>
  );
}
