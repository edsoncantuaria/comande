import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { formatBRL } from "../lib/format";
import { BrandMark } from "../components/Brand";

interface Option {
  id: number;
  name: string;
  priceCents: number;
}
interface OptionGroup {
  id: number;
  name: string;
  kind: "unica" | "multipla";
  minChoices: number;
  maxChoices: number;
  options: Option[];
}
interface MenuItem {
  id: number;
  name: string;
  description: string;
  priceCents: number;
  photoUrl: string | null;
  tags: string[];
  available: boolean;
  optionGroups: OptionGroup[];
}
interface Category {
  id: number;
  name: string;
  items: MenuItem[];
}
interface MenuPayload {
  establishment: {
    name: string;
    slug: string;
    city: string;
    whatsapp: string | null;
    isOpen: boolean;
    serviceFeePercent: number;
  };
  table: { name: string; code: string } | null;
  categories: Category[];
}

interface CartItem {
  key: string;
  menuItemId: number;
  name: string;
  unitPriceCents: number;
  quantity: number;
  note: string;
  selectedOptionIds: number[];
  options: Array<{ groupName: string; optionName: string; priceCents: number }>;
  lineTotalCents: number;
}

function tagLabel(tag: string): string {
  const map: Record<string, string> = {
    vegetariano: "Vegetariano",
    vegano: "Vegano",
    sem_gluten: "Sem glúten",
    sem_lactose: "Sem lactose",
    picante: "Picante",
  };
  return map[tag] ?? tag;
}
function tagClass(tag: string): string {
  if (tag === "vegano" || tag === "vegetariano" || tag === "sem_gluten" || tag === "sem_lactose")
    return "tag-pill tag-pill-green";
  if (tag === "picante") return "tag-pill tag-pill-amber";
  return "tag-pill";
}

export function PublicMenuPage() {
  const { slug = "", code } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<MenuPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCat, setActiveCat] = useState<number | null>(null);
  const [selected, setSelected] = useState<MenuItem | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const path = code
          ? `/api/public/c/${encodeURIComponent(slug)}/m/${encodeURIComponent(code)}`
          : `/api/public/c/${encodeURIComponent(slug)}`;
        const payload = await api<MenuPayload>(path);
        if (!alive) return;
        setData(payload);
        setActiveCat(payload.categories[0]?.id ?? null);
      } catch (err) {
        if (!alive) return;
        setError(err instanceof ApiError ? err.message : "Não foi possível carregar o cardápio.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, code]);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.lineTotalCents, 0);
  const canOrder = Boolean(data?.table && data.establishment.isOpen);

  function addToCart(item: CartItem) {
    setCart((prev) => [...prev, item]);
    setSelected(null);
    setCartOpen(true);
  }

  if (loading)
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "var(--paper)",
          color: "var(--ink-muted)",
        }}
      >
        Carregando cardápio…
      </div>
    );
  if (error || !data)
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "var(--paper)",
          padding: 24,
        }}
      >
        <div className="card" style={{ padding: 28, maxWidth: 480 }}>
          <h1 className="font-display" style={{ fontSize: 32, marginBottom: 8 }}>
            Não deu para abrir
          </h1>
          <p style={{ color: "var(--ink-muted)" }}>{error ?? "Cardápio não encontrado."}</p>
        </div>
      </div>
    );

  const { establishment, table, categories } = data;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--paper)",
        paddingBottom: cart.length > 0 ? 120 : 40,
      }}
    >
      <header style={{ padding: "20px 0 0", background: "var(--paper)" }}>
        <div style={{ width: "min(760px, calc(100% - 32px))", margin: "0 auto" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              alignItems: "flex-start",
              marginBottom: 18,
            }}
          >
            <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
              <BrandMark size={42} />
              <div>
                <p style={{ fontSize: 13, color: "var(--ink-muted)", marginBottom: 4 }}>
                  {establishment.city || "Cardápio digital"}
                </p>
                <h1
                  className="font-display"
                  style={{ fontSize: 40, lineHeight: 1.05, color: "var(--ink)" }}
                >
                  {establishment.name}
                </h1>
                {table && (
                  <p style={{ marginTop: 8, fontSize: 15, color: "var(--ink-muted)" }}>
                    Você está na <strong style={{ color: "var(--ink)" }}>{table.name}</strong>
                  </p>
                )}
                {!table && (
                  <p style={{ marginTop: 8, fontSize: 15, color: "var(--ink-muted)" }}>
                    Cardápio para consulta.
                  </p>
                )}
              </div>
            </div>
          </div>

          {!establishment.isOpen && (
            <div
              style={{
                padding: "14px 16px",
                background: "#FBF3E3",
                border: "1px solid #F0DEBA",
                color: "#7A5010",
                borderRadius: 12,
                marginBottom: 16,
                fontWeight: 600,
              }}
              role="status"
            >
              A casa está fechada no momento. Você pode ver o cardápio, mas os pedidos estão
              pausados.
            </div>
          )}

          {categories.length > 0 && (
            <nav
              aria-label="Categorias"
              style={{
                display: "flex",
                gap: 8,
                overflowX: "auto",
                paddingBottom: 14,
                position: "sticky",
                top: 0,
                background: "var(--paper)",
                zIndex: 5,
              }}
            >
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setActiveCat(cat.id);
                    document
                      .getElementById(`cat-${cat.id}`)
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  style={{
                    minHeight: 40,
                    padding: "8px 16px",
                    borderRadius: 999,
                    border: "1px solid",
                    borderColor: activeCat === cat.id ? "var(--ink)" : "var(--line-strong)",
                    background: activeCat === cat.id ? "var(--ink)" : "var(--paper-warm)",
                    color: activeCat === cat.id ? "#FAF6F0" : "var(--ink)",
                    fontWeight: 600,
                    fontSize: 14,
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                  }}
                >
                  {cat.name}
                </button>
              ))}
            </nav>
          )}
        </div>
      </header>

      <main
        id="conteudo"
        style={{ width: "min(760px, calc(100% - 32px))", margin: "0 auto", paddingTop: 8 }}
      >
        {categories.filter((c) => c.items.some((i) => i.available)).length === 0 && (
          <div className="card" style={{ padding: 24, color: "var(--ink-muted)" }}>
            O cardápio ainda não foi publicado.
          </div>
        )}
        {categories.map((cat) => {
          const visibleItems = cat.items.filter((i) => i.available);
          if (visibleItems.length === 0) return null;
          return (
            <section
              key={cat.id}
              id={`cat-${cat.id}`}
              style={{ marginBottom: 28, scrollMarginTop: 80 }}
            >
              <h2
                className="font-display"
                style={{ fontSize: 34, lineHeight: 1.1, color: "var(--ink)", marginBottom: 14 }}
              >
                {cat.name}
              </h2>
              <div style={{ display: "grid", gap: 12 }}>
                {visibleItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => canOrder && item.available && setSelected(item)}
                    disabled={!canOrder || !item.available}
                    style={{
                      display: "grid",
                      gridTemplateColumns: item.photoUrl ? "1fr 112px" : "1fr",
                      gap: 16,
                      padding: 16,
                      background: "var(--white)",
                      border: "1px solid var(--line)",
                      borderRadius: 16,
                      boxShadow: "var(--shadow-card)",
                      textAlign: "left",
                      cursor: canOrder && item.available ? "pointer" : "default",
                      opacity: item.available ? 1 : 0.72,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "flex-start",
                          justifyContent: "space-between",
                        }}
                      >
                        <h3
                          className="font-display"
                          style={{ fontSize: 24, lineHeight: 1.15, color: "var(--ink)" }}
                        >
                          {item.name}
                        </h3>
                      </div>
                      {item.description && (
                        <p
                          style={{
                            marginTop: 6,
                            color: "var(--ink-muted)",
                            fontSize: 15,
                            lineHeight: 1.5,
                          }}
                        >
                          {item.description}
                        </p>
                      )}
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                        {item.tags.map((tag) => (
                          <span key={tag} className={tagClass(tag)}>
                            {tagLabel(tag)}
                          </span>
                        ))}
                      </div>
                      <p
                        style={{
                          marginTop: 12,
                          fontWeight: 700,
                          fontSize: 17,
                          color: "var(--ink)",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {formatBRL(item.priceCents)}
                      </p>
                    </div>
                    {item.photoUrl && (
                      <img
                        src={item.photoUrl}
                        alt=""
                        loading="lazy"
                        style={{
                          width: 112,
                          height: 112,
                          objectFit: "cover",
                          borderRadius: 12,
                          background: "var(--paper-warm)",
                        }}
                      />
                    )}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </main>

      {cart.length > 0 && canOrder && (
        <div
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            padding: "12px 16px calc(12px + env(safe-area-inset-bottom))",
            background: "rgba(250,246,240,.92)",
            backdropFilter: "blur(10px)",
            borderTop: "1px solid var(--line)",
            zIndex: 30,
          }}
        >
          <div style={{ width: "min(760px, calc(100% - 0px))", margin: "0 auto" }}>
            <button
              onClick={() => setCartOpen(true)}
              style={{
                width: "100%",
                minHeight: 58,
                borderRadius: 16,
                border: "none",
                background: "var(--ink)",
                color: "#FAF6F0",
                padding: "14px 18px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 16,
                cursor: "pointer",
                fontWeight: 700,
                fontSize: 16,
              }}
            >
              <span>
                Ver pedido ({cartCount} {cartCount === 1 ? "item" : "itens"})
              </span>
              <span
                style={{
                  background: "var(--terra)",
                  color: "#fff",
                  padding: "8px 14px",
                  borderRadius: 999,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {formatBRL(cartTotal)}
              </span>
            </button>
          </div>
        </div>
      )}

      {selected && (
        <ItemSheet item={selected} onClose={() => setSelected(null)} onAdd={addToCart} />
      )}
      {cartOpen && (
        <CartSheet
          cart={cart}
          onClose={() => setCartOpen(false)}
          onRemove={(key) => setCart((prev) => prev.filter((i) => i.key !== key))}
          onCheckout={() => {
            setCartOpen(false);
            setCheckoutOpen(true);
          }}
          total={cartTotal}
        />
      )}
      {checkoutOpen && data && table && (
        <CheckoutSheet
          cart={cart}
          total={cartTotal}
          onClose={() => setCheckoutOpen(false)}
          onSubmit={async (customerName, note) => {
            const payload = {
              customerName,
              note,
              items: cart.map((i) => ({
                menuItemId: i.menuItemId,
                quantity: i.quantity,
                note: i.note,
                selectedOptionIds: i.selectedOptionIds,
              })),
            };
            const res = await api<{ order: { publicToken: string } }>(
              `/api/public/c/${encodeURIComponent(slug)}/m/${encodeURIComponent(code!)}/orders`,
              {
                method: "POST",
                body: JSON.stringify(payload),
              },
            );
            setCart([]);
            setCheckoutOpen(false);
            navigate(
              `/c/${encodeURIComponent(slug)}/pedido/${encodeURIComponent(res.order.publicToken)}`,
            );
          }}
        />
      )}
    </div>
  );
}

function ItemSheet({
  item,
  onClose,
  onAdd,
}: {
  item: MenuItem;
  onClose: () => void;
  onAdd: (item: CartItem) => void;
}) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<Record<number, number[]>>(() => {
    const init: Record<number, number[]> = {};
    for (const g of item.optionGroups) {
      if (g.kind === "unica" && g.minChoices === 1 && g.options[0]) init[g.id] = [g.options[0].id];
      else init[g.id] = [];
    }
    return init;
  });
  const [err, setErr] = useState<string | null>(null);

  const selectedOptions = item.optionGroups.flatMap(
    (g) =>
      (selected[g.id] ?? [])
        .map((id) => {
          const opt = g.options.find((o) => o.id === id);
          return opt
            ? {
                groupName: g.name,
                optionName: opt.name,
                priceCents: opt.priceCents,
                optionId: opt.id,
              }
            : null;
        })
        .filter(Boolean) as Array<{
        groupName: string;
        optionName: string;
        priceCents: number;
        optionId: number;
      }>,
  );

  const optionsTotal = selectedOptions.reduce((s, o) => s + o.priceCents, 0);
  const lineTotal = (item.priceCents + optionsTotal) * qty;

  function toggle(group: OptionGroup, optionId: number) {
    setSelected((prev) => {
      const cur = prev[group.id] ?? [];
      if (group.kind === "unica") return { ...prev, [group.id]: [optionId] };
      if (cur.includes(optionId)) return { ...prev, [group.id]: cur.filter((x) => x !== optionId) };
      if (cur.length >= group.maxChoices) return prev;
      return { ...prev, [group.id]: [...cur, optionId] };
    });
  }

  function submit() {
    for (const g of item.optionGroups) {
      const count = (selected[g.id] ?? []).length;
      if (count < g.minChoices) {
        setErr(
          `Selecione ${g.minChoices === 1 ? "uma opção" : `pelo menos ${g.minChoices} opções`} em "${g.name}".`,
        );
        return;
      }
    }
    onAdd({
      key: `${item.id}-${Date.now()}-${Math.random()}`,
      menuItemId: item.id,
      name: item.name,
      unitPriceCents: item.priceCents,
      quantity: qty,
      note: note.trim(),
      selectedOptionIds: selectedOptions.map((o) => o.optionId),
      options: selectedOptions.map(({ groupName, optionName, priceCents }) => ({
        groupName,
        optionName,
        priceCents,
      })),
      lineTotalCents: lineTotal,
    });
  }

  return (
    <div
      className="modal-backdrop"
      style={{ alignItems: "flex-end", padding: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
        style={{
          width: "min(760px, 100%)",
          margin: "0 auto",
          background: "var(--paper)",
          borderRadius: "24px 24px 0 0",
          maxHeight: "92vh",
          overflow: "auto",
          boxShadow: "var(--shadow-float)",
        }}
      >
        <div
          style={{
            padding: "16px 20px 0",
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            alignItems: "flex-start",
          }}
        >
          <div
            style={{
              width: 44,
              height: 5,
              borderRadius: 999,
              background: "#D8CDC1",
              margin: "4px auto 0",
              position: "absolute",
              left: "50%",
              transform: "translateX(-50%)",
            }}
          />
          <div />
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Fechar">
            Fechar
          </button>
        </div>
        {item.photoUrl && (
          <img
            src={item.photoUrl}
            alt=""
            style={{
              width: "100%",
              maxHeight: 280,
              objectFit: "cover",
              background: "var(--paper-warm)",
            }}
          />
        )}
        <div style={{ padding: 20 }}>
          <p
            className="font-display"
            style={{ fontSize: 36, lineHeight: 1.1, color: "var(--ink)" }}
          >
            {item.name}
          </p>
          {item.description && (
            <p style={{ marginTop: 8, color: "var(--ink-muted)", lineHeight: 1.6 }}>
              {item.description}
            </p>
          )}
          <p
            style={{
              marginTop: 10,
              fontWeight: 700,
              fontSize: 20,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatBRL(item.priceCents)}
          </p>

          <div style={{ display: "grid", gap: 18, marginTop: 20 }}>
            {item.optionGroups.map((group) => (
              <fieldset key={group.id} style={{ border: "none", padding: 0, margin: 0 }}>
                <legend
                  style={{ fontWeight: 700, color: "var(--ink)", fontSize: 16, marginBottom: 4 }}
                >
                  {group.name}
                </legend>
                <p style={{ color: "var(--ink-muted)", fontSize: 13, marginBottom: 10 }}>
                  {group.kind === "unica"
                    ? "Escolha 1 opção"
                    : `Escolha de ${group.minChoices} a ${group.maxChoices}`}
                </p>
                <div style={{ display: "grid", gap: 8 }}>
                  {group.options.map((opt) => {
                    const checked = (selected[group.id] ?? []).includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          alignItems: "center",
                          padding: "12px 14px",
                          borderRadius: 10,
                          border: `1px solid ${checked ? "#D9B8A8" : "var(--line)"}`,
                          background: checked ? "#FBF4F0" : "#fff",
                          cursor: "pointer",
                        }}
                      >
                        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          <input
                            type={group.kind === "unica" ? "radio" : "checkbox"}
                            name={`g-${group.id}`}
                            checked={checked}
                            onChange={() => toggle(group, opt.id)}
                            style={{ accentColor: "var(--terra)", width: 18, height: 18 }}
                          />
                          <span style={{ fontSize: 15, color: "var(--ink)" }}>{opt.name}</span>
                        </span>
                        <span
                          style={{
                            fontSize: 14,
                            color: "var(--ink-muted)",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {opt.priceCents > 0 ? `+ ${formatBRL(opt.priceCents)}` : "Incluso"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>

          <div className="field" style={{ marginTop: 20 }}>
            <label className="field-label" htmlFor={`note-${item.id}`}>
              Observação (opcional)
            </label>
            <input
              className="input"
              id={`note-${item.id}`}
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: sem cebola"
            />
          </div>
          {err && (
            <div className="notice notice-error" role="alert" style={{ marginTop: 12 }}>
              {err}
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              marginTop: 20,
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                border: "1px solid var(--line-strong)",
                borderRadius: 999,
                overflow: "hidden",
                background: "#fff",
              }}
            >
              <button
                type="button"
                className="btn btn-ghost"
                style={{ minWidth: 44 }}
                aria-label="Diminuir quantidade"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span
                style={{
                  minWidth: 36,
                  textAlign: "center",
                  fontWeight: 700,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {qty}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ minWidth: 44 }}
                aria-label="Aumentar quantidade"
                onClick={() => setQty((q) => Math.min(99, q + 1))}
              >
                +
              </button>
            </div>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={submit}>
              Adicionar · {formatBRL(lineTotal)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CartSheet({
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
      style={{ alignItems: "flex-end", padding: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Seu pedido"
        style={{
          width: "min(760px, 100%)",
          margin: "0 auto",
          background: "var(--paper)",
          borderRadius: "24px 24px 0 0",
          maxHeight: "92vh",
          overflow: "auto",
          boxShadow: "var(--shadow-float)",
          padding: 20,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <h2 className="font-display" style={{ fontSize: 32, color: "var(--ink)" }}>
            Seu pedido
          </h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            Fechar
          </button>
        </div>
        <div style={{ display: "grid", gap: 12 }}>
          {cart.map((item) => (
            <div
              key={item.key}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                paddingBottom: 12,
                borderBottom: "1px solid var(--line)",
              }}
            >
              <div>
                <p style={{ fontWeight: 600, color: "var(--ink)" }}>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>{item.quantity}x</span>{" "}
                  {item.name}
                </p>
                {item.options.length > 0 && (
                  <p style={{ fontSize: 13, color: "var(--ink-muted)", marginTop: 2 }}>
                    {item.options.map((o) => o.optionName).join(", ")}
                  </p>
                )}
                {item.note && (
                  <p style={{ fontSize: 13, color: "var(--ink-muted)", marginTop: 2 }}>
                    Obs.: {item.note}
                  </p>
                )}
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ paddingInline: 0, minHeight: 32, color: "var(--danger)" }}
                  onClick={() => onRemove(item.key)}
                >
                  Remover
                </button>
              </div>
              <p style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                {formatBRL(item.lineTotalCents)}
              </p>
            </div>
          ))}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            marginTop: 16,
            fontSize: 18,
          }}
        >
          <span style={{ fontWeight: 600 }}>Total</span>
          <span style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
            {formatBRL(total)}
          </span>
        </div>
        <button
          className="btn btn-primary btn-block"
          style={{ marginTop: 18 }}
          onClick={onCheckout}
        >
          Continuar
        </button>
      </div>
    </div>
  );
}

function CheckoutSheet({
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
      style={{ alignItems: "flex-end", padding: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Finalizar pedido"
        style={{
          width: "min(760px, 100%)",
          margin: "0 auto",
          background: "var(--paper)",
          borderRadius: "24px 24px 0 0",
          maxHeight: "92vh",
          overflow: "auto",
          boxShadow: "var(--shadow-float)",
          padding: 20,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <h2 className="font-display" style={{ fontSize: 32, color: "var(--ink)" }}>
            Finalizar pedido
          </h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} disabled={loading}>
            Voltar
          </button>
        </div>
        {error && (
          <div className="notice notice-error" role="alert" style={{ marginBottom: 12 }}>
            {error}
          </div>
        )}
        <div className="field" style={{ marginBottom: 14 }}>
          <label className="field-label" htmlFor="customerName">
            Seu nome (opcional)
          </label>
          <input
            className="input"
            id="customerName"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Para chamarem quando ficar pronto"
          />
        </div>
        <div className="field" style={{ marginBottom: 14 }}>
          <label className="field-label" htmlFor="orderNote">
            Observação do pedido (opcional)
          </label>
          <textarea
            className="input"
            id="orderNote"
            maxLength={280}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex.: trazer guardanapos"
          />
        </div>
        <div
          style={{
            padding: 14,
            background: "var(--paper-warm)",
            borderRadius: 12,
            border: "1px solid var(--line)",
            marginBottom: 16,
          }}
        >
          <p style={{ fontWeight: 700, marginBottom: 8 }}>Resumo</p>
          {cart.map((item) => (
            <p key={item.key} style={{ fontSize: 14, color: "var(--ink-muted)", marginTop: 4 }}>
              {item.quantity}x {item.name} — {formatBRL(item.lineTotalCents)}
            </p>
          ))}
          <p style={{ marginTop: 10, fontWeight: 800, color: "var(--ink)" }}>
            Total: {formatBRL(total)}
          </p>
        </div>
        <button
          className="btn btn-primary btn-block"
          onClick={() => void submit()}
          disabled={loading}
        >
          {loading ? "Enviando pedido…" : "Enviar pedido"}
        </button>
      </div>
    </div>
  );
}
