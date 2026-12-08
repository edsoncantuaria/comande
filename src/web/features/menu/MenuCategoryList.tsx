import type { Category, MenuItem } from "../../lib/menu-types";
import { EmptyState } from "../../ui/EmptyState";
import { MenuCard } from "./MenuCard";

interface MenuCategoryListProps {
  categories: Category[];
  canOrder: boolean;
  onOpenSheet: (item: MenuItem) => void;
  onQuickAdd: (item: MenuItem, buttonEl: HTMLButtonElement) => void;
}

export function MenuCategoryList({
  categories,
  canOrder,
  onOpenSheet,
  onQuickAdd,
}: MenuCategoryListProps) {
  return (
    <div>
      {categories.length === 0 ? (
        <EmptyState title="Cardápio em preparo" description="O cardápio ainda não foi publicado." />
      ) : (
        categories.map((cat, idx) => {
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
                    onOpenSheet={onOpenSheet}
                    onQuickAdd={onQuickAdd}
                  />
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
