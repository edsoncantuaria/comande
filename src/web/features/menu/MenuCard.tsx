import type { MenuItem } from "../../lib/menu-types";
import { IconPlus } from "../../ui/Icons";
import { PriceTag } from "../../ui/PriceTag";
import { TagTile } from "../../ui/StatusBadge";

interface MenuCardProps {
  item: MenuItem;
  canOrder: boolean;
  onOpenSheet: (item: MenuItem) => void;
  onQuickAdd: (item: MenuItem, buttonEl: HTMLButtonElement) => void;
}

export function MenuCard({ item, canOrder, onOpenSheet, onQuickAdd }: MenuCardProps) {
  const optionNames = item.optionGroups.map((g) => g.name).join(" · ");

  return (
    <article className="menu-card">
      <div
        className="menu-card__top"
        onClick={() => canOrder && item.available && onOpenSheet(item)}
      >
        <div className="min-w-0 flex-1">
          <h3 className="menu-card__title">
            <button
              type="button"
              disabled={!canOrder || !item.available}
              onClick={(e) => {
                e.stopPropagation();
                if (canOrder && item.available) onOpenSheet(item);
              }}
              className="text-left bg-transparent border-0 p-0 font-display text-inherit cursor-pointer disabled:cursor-default"
            >
              {item.name}
            </button>
          </h3>
          {item.description && <p className="menu-card__desc">{item.description}</p>}
          {item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {item.tags.map((tag) => (
                <TagTile key={tag} tag={tag} />
              ))}
            </div>
          )}
          {optionNames && (
            <p className="text-xs font-extrabold text-[var(--teal)]">Opções: {optionNames}</p>
          )}
        </div>
        {item.photoUrl && (
          <img src={item.photoUrl} alt="" loading="lazy" className="menu-card__photo" />
        )}
      </div>

      <div className="menu-card__foot">
        <PriceTag cents={item.priceCents} variant="ribbon" />
        <button
          type="button"
          className="btn-plus"
          disabled={!canOrder || !item.available}
          aria-label={`Incluir ${item.name} na sacola`}
          onClick={(e) => onQuickAdd(item, e.currentTarget)}
        >
          <IconPlus size={20} />
        </button>
      </div>
    </article>
  );
}
