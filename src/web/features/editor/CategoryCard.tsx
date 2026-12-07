import { Button } from "../../ui/Button";
import { IconPlus } from "../../ui/Icons";
import { PriceTag } from "../../ui/PriceTag";
import { TagTile } from "../../ui/StatusBadge";
import type { EditorCategory, EditorItem } from "./editor-types";

interface CategoryCardProps {
  category: EditorCategory;
  isFirst: boolean;
  isLast: boolean;
  onMoveCategory: (cat: EditorCategory, dir: -1 | 1) => void;
  onCreateItem: (categoryId: number) => void;
  onDeleteCategory: (cat: EditorCategory) => void;
  onMoveItem: (cat: EditorCategory, item: EditorItem, dir: -1 | 1) => void;
  onToggleAvailable: (item: EditorItem) => void;
  onEditItem: (item: EditorItem) => void;
  onDeleteItem: (item: EditorItem) => void;
}

export function CategoryCard({
  category,
  isFirst,
  isLast,
  onMoveCategory,
  onCreateItem,
  onDeleteCategory,
  onMoveItem,
  onToggleAvailable,
  onEditItem,
  onDeleteItem,
}: CategoryCardProps) {
  return (
    <section className="editor-cat">
      <div className="editor-cat__stripe" aria-hidden="true" />
      <div className="editor-cat__head">
        <div>
          <h2 className="font-display text-2xl m-0 text-[var(--ink)]">{category.name}</h2>
          <p className="text-xs font-extrabold text-[var(--ink-muted)] mt-0.5">
            {category.items.length} {category.items.length === 1 ? "item" : "itens"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="wavy"
            size="sm"
            aria-label={`Subir categoria ${category.name}`}
            disabled={isFirst}
            onClick={() => onMoveCategory(category, -1)}
          >
            Subir
          </Button>
          <Button
            variant="wavy"
            size="sm"
            aria-label={`Descer categoria ${category.name}`}
            disabled={isLast}
            onClick={() => onMoveCategory(category, 1)}
          >
            Descer
          </Button>
          <Button variant="teal" size="sm" onClick={() => onCreateItem(category.id)}>
            <IconPlus size={16} />
            Adicionar item
          </Button>
          <Button variant="wavy-danger" size="sm" onClick={() => onDeleteCategory(category)}>
            Remover
          </Button>
        </div>
      </div>

      {category.items.length === 0 ? (
        <div className="p-5 text-sm text-[var(--ink-muted)]">
          Nenhum item nesta categoria. Clique em &ldquo;Adicionar item&rdquo;.
        </div>
      ) : (
        <div>
          {category.items.map((item, idx) => (
            <div key={item.id} className={`editor-row ${!item.available ? "is-hidden-item" : ""}`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="font-display text-lg text-[var(--ink)]">{item.name}</strong>
                  {!item.available && (
                    <span className="pill-kicker pill-kicker--guava text-xs py-0.5 px-2.5">
                      Escondido
                    </span>
                  )}
                  {item.tags.map((t) => (
                    <TagTile key={t} tag={t} />
                  ))}
                </div>
                <p className="text-sm text-[var(--ink-muted)] mt-1">
                  {item.description || "Sem descrição."}
                </p>
                {item.optionGroups.length > 0 && (
                  <p className="text-xs font-extrabold text-[var(--teal)] mt-1">
                    Opções:{" "}
                    {item.optionGroups
                      .map((g) => `${g.name} (${g.options.map((o) => o.name).join(", ")})`)
                      .join(" · ")}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <PriceTag cents={item.priceCents} className="text-xl mr-1" />
                <button
                  type="button"
                  className="btn btn--icon"
                  aria-label={`Subir ${item.name}`}
                  disabled={idx === 0}
                  onClick={() => onMoveItem(category, item, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn--icon"
                  aria-label={`Descer ${item.name}`}
                  disabled={idx === category.items.length - 1}
                  onClick={() => onMoveItem(category, item, 1)}
                >
                  ↓
                </button>
                <Button variant="butter" size="sm" onClick={() => onToggleAvailable(item)}>
                  {item.available ? "Esconder" : "Mostrar"}
                </Button>
                <Button variant="teal" size="sm" onClick={() => onEditItem(item)}>
                  Editar
                </Button>
                <Button variant="wavy-danger" size="sm" onClick={() => onDeleteItem(item)}>
                  Remover
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
