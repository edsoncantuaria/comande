import { FormEvent, useEffect, useMemo, useState } from "react";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { api, ApiError } from "../../lib/api";
import { formatBRL } from "../../lib/format";
import { Button } from "../../ui/Button";
import { Field, Input } from "../../ui/Field";
import type { EditorCategory, EditorItem } from "../editor/editor-types";
import { CounterItemCard, type CounterCartEntry } from "./CounterItemCard";
import type { Order } from "./order-types";

interface CounterOrderSheetProps {
  open: boolean;
  onClose: () => void;
  onCreated: (order: Order) => void;
}

function defaultOptionsFor(item: EditorItem): number[] {
  return item.optionGroups.flatMap((g) =>
    g.minChoices > 0 ? g.options.slice(0, g.minChoices).map((o) => o.id) : [],
  );
}

function entryUnitCents(entry: CounterCartEntry): number {
  const set = new Set(entry.selectedOptionIds);
  const opts = entry.item.optionGroups
    .flatMap((g) => g.options)
    .filter((o) => set.has(o.id))
    .reduce((s, o) => s + o.priceCents, 0);
  return entry.item.priceCents + opts;
}

export function CounterOrderSheet({ open, onClose, onCreated }: CounterOrderSheetProps) {
  const { show } = useToast();
  const [categories, setCategories] = useState<EditorCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [origin, setOrigin] = useState<"balcao" | "retirada">("balcao");
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Record<number, CounterCartEntry>>({});

  useEffect(() => {
    if (!open) return;
    setOrigin("balcao");
    setCustomerName("");
    setNote("");
    setQuery("");
    setCart({});
    setError(null);
    setLoading(true);
    void api<{ categories: EditorCategory[] }>("/api/menu")
      .then((d) => setCategories(d.categories))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Não foi possível carregar o cardápio."),
      )
      .finally(() => setLoading(false));
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories
      .map((c) => ({
        ...c,
        items: c.items.filter(
          (i) => i.name.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
        ),
      }))
      .filter((c) => c.items.length > 0);
  }, [categories, query]);

  const entries = useMemo(() => Object.values(cart), [cart]);
  const previewTotal = useMemo(
    () => entries.reduce((sum, e) => sum + entryUnitCents(e) * e.quantity, 0),
    [entries],
  );

  function adjustQty(item: EditorItem, delta: 1 | -1) {
    if (!item.available) return;
    setCart((prev) => {
      const cur = prev[item.id];
      if (!cur) {
        if (delta < 0) return prev;
        return {
          ...prev,
          [item.id]: { item, quantity: 1, selectedOptionIds: defaultOptionsFor(item) },
        };
      }
      const next = cur.quantity + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }
      return { ...prev, [item.id]: { ...cur, quantity: Math.min(99, next) } };
    });
  }

  function setSingleOption(itemId: number, groupOptionIds: number[], chosenId: number) {
    setCart((prev) => {
      const entry = prev[itemId];
      if (!entry) return prev;
      const gSet = new Set(groupOptionIds);
      const next = entry.selectedOptionIds.filter((id) => !gSet.has(id));
      next.push(chosenId);
      return { ...prev, [itemId]: { ...entry, selectedOptionIds: next } };
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (entries.length === 0) {
      setError("Adicione pelo menos um item ao pedido.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await api<{ order: Order }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          origin,
          customerName: customerName.trim(),
          note: note.trim(),
          items: entries.map((entry) => ({
            menuItemId: entry.item.id,
            quantity: entry.quantity,
            selectedOptionIds: entry.selectedOptionIds,
          })),
        }),
      });
      show("Pedido criado.", "success");
      onCreated(res.order);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível criar o pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} title="Novo pedido" role="dialog" onClose={onClose}>
      <form onSubmit={handleSubmit} className="grid gap-4">
        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {(["balcao", "retirada"] as const).map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={origin === o}
              onClick={() => setOrigin(o)}
              className={`btn btn--sm ${origin === o ? "btn--butter" : "btn--ghost"}`}
            >
              {o === "balcao" ? "Balcão" : "Retirada"}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <Field id="counter-customer" label="Cliente (opcional)">
            <Input
              id="counter-customer"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Ex.: Carlos"
              maxLength={80}
            />
          </Field>
          <Field id="counter-search" label="Buscar no cardápio">
            <Input
              id="counter-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Digite o nome do item"
            />
          </Field>
        </div>

        <div className="max-h-60 overflow-y-auto grid gap-3 pr-1">
          {loading ? (
            <p className="text-sm text-[var(--ink-muted)]">Carregando cardápio…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">Nenhum item encontrado.</p>
          ) : (
            filtered.map((cat) => (
              <div key={cat.id} className="grid gap-1.5">
                <p className="text-xs font-extrabold text-[var(--teal-deep)] uppercase">
                  {cat.name}
                </p>
                {cat.items.map((item) => (
                  <CounterItemCard
                    key={item.id}
                    item={item}
                    entry={cart[item.id]}
                    onAdjust={adjustQty}
                    onSelectSingleOption={setSingleOption}
                  />
                ))}
              </div>
            ))
          )}
        </div>

        <Field id="counter-note" label="Observação (opcional)">
          <Input
            id="counter-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex.: sem cebola, para viagem"
            maxLength={280}
          />
        </Field>

        <div className="flex items-center justify-between pt-3 border-t border-dashed border-[var(--border-soft)]">
          <div>
            <p className="text-xs font-bold text-[var(--ink-muted)]">Prévia do total</p>
            <p className="font-display text-xl font-black tabular-nums text-[var(--ink)]">
              {formatBRL(previewTotal)}
            </p>
          </div>
          <Button type="submit" loading={submitting} disabled={entries.length === 0}>
            Lançar pedido
          </Button>
        </div>
      </form>
    </Modal>
  );
}
