import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BrandMark } from "../components/Brand";
import { BagPanel } from "../features/menu/BagPanel";
import { CartSheet } from "../features/menu/CartSheet";
import { CheckoutSheet } from "../features/menu/CheckoutSheet";
import { ItemSheet } from "../features/menu/ItemSheet";
import { MenuCard } from "../features/menu/MenuCard";
import { api, ApiError } from "../lib/api";
import type { CartItem, MenuItem, MenuPayload } from "../lib/menu-types";
import { flyPlateToBag, useReducedMotion } from "../lib/motion";
import { EmptyState } from "../ui/EmptyState";
import { CardSkeletonList } from "../ui/Skeleton";

export function PublicMenuPage() {
  const { slug = "", code } = useParams();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [data, setData] = useState<MenuPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCat, setActiveCat] = useState<number | null>(null);
  const [selected, setSelected] = useState<MenuItem | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [bagFlash, setBagFlash] = useState(false);

  const desktopCounterRef = useRef<HTMLSpanElement>(null);
  const mobileCounterRef = useRef<HTMLSpanElement>(null);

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

  // Destaca a categoria atual ao rolar a página
  useEffect(() => {
    if (!data || typeof IntersectionObserver === "undefined") return;
    const sections = data.categories
      .map((c) => document.getElementById(`cat-${c.id}`))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries.find((e) => e.isIntersecting);
        if (top) {
          const id = Number(top.target.id.replace("cat-", ""));
          if (!Number.isNaN(id)) setActiveCat(id);
        }
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: 0.05 },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [data]);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.lineTotalCents, 0);
  const canOrder = Boolean(data?.table && data.establishment.isOpen);

  function triggerFlash() {
    if (reduced) return;
    setBagFlash(false);
    requestAnimationFrame(() => {
      setBagFlash(true);
      window.setTimeout(() => setBagFlash(false), 300);
    });
  }

  function addToCartFromSheet(item: CartItem) {
    setCart((prev) => [...prev, item]);
    setSelected(null);
    setCartOpen(true);
    triggerFlash();
  }

  function handleQuickAdd(item: MenuItem, btnEl: HTMLButtonElement) {
    if (!canOrder || !item.available) return;
    const needsChoice = item.optionGroups.some((g) => g.minChoices > 0 && g.options.length > 0);
    if (needsChoice) {
      setSelected(item);
      return;
    }
    const target =
      desktopCounterRef.current && desktopCounterRef.current.getBoundingClientRect().width > 0
        ? desktopCounterRef.current
        : mobileCounterRef.current;

    flyPlateToBag(btnEl, target, reduced, () => {
      setCart((prev) => [
        ...prev,
        {
          key: `${item.id}-${Date.now()}-${Math.random()}`,
          menuItemId: item.id,
          name: item.name,
          unitPriceCents: item.priceCents,
          quantity: 1,
          note: "",
          selectedOptionIds: [],
          options: [],
          lineTotalCents: item.priceCents,
        },
      ]);
      triggerFlash();
    });
  }

  if (loading) {
    return (
      <div className="menu-page">
        <div className="awning-top-bar" aria-hidden="true" />
        <div className="wrap py-8 max-w-3xl">
          <CardSkeletonList count={4} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="auth-page">
        <div className="awning-top-bar" aria-hidden="true" />
        <main id="conteudo" className="auth-main">
          <div className="auth-card">
            <h1 className="font-display text-3xl mb-2">Não deu para abrir</h1>
            <p className="text-[var(--ink-muted)]">{error ?? "Cardápio não encontrado."}</p>
          </div>
        </main>
      </div>
    );
  }

  const { establishment, table, categories } = data;
  const visibleCategories = categories.filter((c) => c.items.some((i) => i.available));

  return (
    <div className="menu-page">
      <div className="awning-top-bar" aria-hidden="true" />
      <header className="menu-hero">
        <div className="wrap menu-hero__inner">
          <BrandMark tone="light" size={50} />
          <div>
            <span className="inline-block px-3 py-0.5 rounded-full bg-[#06383B] text-[var(--butter)] text-xs font-extrabold mb-1">
              {establishment.city || "Cardápio digital"}
            </span>
            <h1 className="menu-hero__title">{establishment.name}</h1>
            <p className="menu-hero__meta">
              {table ? (
                <span>
                  Você está na <strong className="text-white">{table.name}</strong>
                </span>
              ) : (
                <span>Cardápio para consulta.</span>
              )}
            </p>
          </div>
        </div>
      </header>

      {!establishment.isOpen && (
        <div className="menu-closed-banner" role="status">
          A casa está fechada no momento. Você pode ver o cardápio, mas os pedidos estão pausados.
        </div>
      )}

      {visibleCategories.length > 0 && (
        <nav className="menu-cats-bar" aria-label="Categorias">
          <div className="wrap menu-cats-scroll">
            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`awning-chip ${activeCat === cat.id ? "is-active" : ""}`}
                onClick={() => {
                  setActiveCat(cat.id);
                  document
                    .getElementById(`cat-${cat.id}`)
                    ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
                }}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </nav>
      )}

      <main id="conteudo" className="wrap menu-layout">
        <div>
          {visibleCategories.length === 0 ? (
            <EmptyState
              title="Cardápio em preparo"
              description="O cardápio ainda não foi publicado."
            />
          ) : (
            visibleCategories.map((cat, idx) => {
              const items = cat.items.filter((i) => i.available);
              return (
                <section key={cat.id} id={`cat-${cat.id}`} className="menu-cat-section">
                  {idx > 0 && <div className="tile-divider" aria-hidden="true" />}
                  <div className="menu-cat-head">
                    <h2>{cat.name}</h2>
                    <span className="pill-kicker pill-kicker--soft">
                      {items.length} {items.length === 1 ? "item" : "itens"}
                    </span>
                  </div>
                  <div className="menu-items-grid">
                    {items.map((item) => (
                      <MenuCard
                        key={item.id}
                        item={item}
                        canOrder={canOrder}
                        onOpenSheet={setSelected}
                        onQuickAdd={handleQuickAdd}
                      />
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </div>

        <BagPanel
          cart={cart}
          cartCount={cartCount}
          cartTotal={cartTotal}
          canOrder={canOrder}
          flash={bagFlash}
          onOpenCart={() => setCartOpen(true)}
          desktopCounterRef={desktopCounterRef}
          mobileCounterRef={mobileCounterRef}
        />
      </main>

      {selected && (
        <ItemSheet item={selected} onClose={() => setSelected(null)} onAdd={addToCartFromSheet} />
      )}
      {cartOpen && (
        <CartSheet
          cart={cart}
          total={cartTotal}
          onClose={() => setCartOpen(false)}
          onRemove={(key) => setCart((prev) => prev.filter((i) => i.key !== key))}
          onCheckout={() => {
            setCartOpen(false);
            setCheckoutOpen(true);
          }}
        />
      )}
      {checkoutOpen && table && (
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
              { method: "POST", body: JSON.stringify(payload) },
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
