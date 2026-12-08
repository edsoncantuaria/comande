import { formatBRL } from "../../lib/format";
import { Button } from "../../ui/Button";
import { IconMinus, IconPlus } from "../../ui/Icons";
import type { EditorItem } from "../editor/editor-types";

export interface CounterCartEntry {
  item: EditorItem;
  quantity: number;
  selectedOptionIds: number[];
}

interface CounterItemCardProps {
  item: EditorItem;
  entry?: CounterCartEntry;
  onAdjust: (item: EditorItem, delta: 1 | -1) => void;
  onSelectSingleOption: (itemId: number, groupOptionIds: number[], chosenId: number) => void;
}

export function CounterItemCard({
  item,
  entry,
  onAdjust,
  onSelectSingleOption,
}: CounterItemCardProps) {
  const qty = entry?.quantity ?? 0;

  return (
    <div
      className={`p-3 rounded-xl border border-[var(--border-soft)] grid gap-2 ${
        item.available ? "bg-[var(--bg-tile)]" : "bg-[var(--bg-tile-alt)] opacity-60"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-sm text-[var(--ink)]">{item.name}</p>
          <p className="text-xs font-bold text-[var(--ink-muted)] tabular-nums">
            {formatBRL(item.priceCents)}
            {!item.available ? " · Indisponível" : ""}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {qty > 0 && (
            <>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Remover 1 ${item.name}`}
                onClick={() => onAdjust(item, -1)}
              >
                <IconMinus size={14} />
              </Button>
              <span className="min-w-6 text-center font-extrabold text-sm tabular-nums">{qty}</span>
            </>
          )}
          <Button
            size="sm"
            variant={qty > 0 ? "teal" : "ghost"}
            disabled={!item.available}
            aria-label={`Adicionar ${item.name}`}
            onClick={() => onAdjust(item, 1)}
          >
            <IconPlus size={14} />
          </Button>
        </div>
      </div>

      {entry &&
        item.optionGroups
          .filter((g) => g.kind === "unica" && g.options.length > 0)
          .map((g) => {
            const gIds = g.options.map((x) => x.id);
            return (
              <div key={g.id} className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-[var(--ink-muted)]">{g.name}:</span>
                {g.options.map((o) => {
                  const active = entry.selectedOptionIds.includes(o.id);
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onSelectSingleOption(item.id, gIds, o.id)}
                      className={`px-2 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        active
                          ? "bg-[var(--butter)] border-[var(--butter-deep)] text-[var(--ink)]"
                          : "bg-[var(--surface)] border-[var(--border-soft)] text-[var(--ink-muted)]"
                      }`}
                    >
                      {o.name}
                      {o.priceCents > 0 ? ` +${formatBRL(o.priceCents)}` : ""}
                    </button>
                  );
                })}
              </div>
            );
          })}
    </div>
  );
}
