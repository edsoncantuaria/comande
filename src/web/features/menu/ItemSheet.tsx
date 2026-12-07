import { useState } from "react";
import { formatBRL } from "../../lib/format";
import type { CartItem, MenuItem, OptionGroup } from "../../lib/menu-types";
import { Button } from "../../ui/Button";
import { Field, Input } from "../../ui/Field";
import { IconClose, IconMinus, IconPlus } from "../../ui/Icons";
import { PriceTag } from "../../ui/PriceTag";

export function ItemSheet({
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

  const selectedOptions = item.optionGroups.flatMap((g) =>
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
      .filter((x): x is NonNullable<typeof x> => x !== null),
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
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel" role="dialog" aria-modal="true" aria-label={item.name}>
        <div className="modal-header">
          <h2 className="font-display text-2xl m-0 text-[var(--ink)]">{item.name}</h2>
          <button type="button" className="btn btn--icon" onClick={onClose} aria-label="Fechar">
            <IconClose size={18} />
          </button>
        </div>

        {item.photoUrl && (
          <img
            src={item.photoUrl}
            alt=""
            className="w-full max-h-64 object-cover bg-[var(--bg-tile-alt)]"
          />
        )}

        <div className="modal-body grid gap-5">
          {item.description && <p className="text-[var(--ink-muted)]">{item.description}</p>}
          <div>
            <PriceTag cents={item.priceCents} variant="ribbon" />
          </div>

          {item.optionGroups.map((group) => (
            <fieldset key={group.id} className="border-0 p-0 m-0 grid gap-2">
              <legend className="font-display text-lg font-extrabold text-[var(--ink)]">
                {group.name}
              </legend>
              <p className="text-xs font-bold text-[var(--ink-muted)]">
                {group.kind === "unica"
                  ? "Escolha 1 opção"
                  : `Escolha de ${group.minChoices} a ${group.maxChoices}`}
              </p>
              <div className="grid gap-2">
                {group.options.map((opt) => {
                  const checked = (selected[group.id] ?? []).includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors ${
                        checked
                          ? "border-[var(--teal)] bg-[var(--surface-tint)]"
                          : "border-[var(--border-soft)] bg-[var(--surface)]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 font-bold text-sm">
                        <input
                          type={group.kind === "unica" ? "radio" : "checkbox"}
                          name={`g-${group.id}`}
                          checked={checked}
                          onChange={() => toggle(group, opt.id)}
                          className="w-5 h-5 accent-[var(--teal)]"
                        />
                        <span>{opt.name}</span>
                      </span>
                      <span className="text-xs font-extrabold text-[var(--ink-muted)] tabular-nums">
                        {opt.priceCents > 0 ? `+ ${formatBRL(opt.priceCents)}` : "Incluso"}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <Field id={`note-${item.id}`} label="Observação (opcional)">
            <Input
              id={`note-${item.id}`}
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: sem cebola"
            />
          </Field>

          {err && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
            >
              {err}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center rounded-full border-2 border-[var(--border-soft)] bg-[var(--bg-tile)]">
              <button
                type="button"
                className="btn btn--icon border-0 bg-transparent"
                aria-label="Diminuir quantidade"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
              >
                <IconMinus size={16} />
              </button>
              <span className="min-w-9 text-center font-extrabold tabular-nums">{qty}</span>
              <button
                type="button"
                className="btn btn--icon border-0 bg-transparent"
                aria-label="Aumentar quantidade"
                onClick={() => setQty((q) => Math.min(99, q + 1))}
              >
                <IconPlus size={16} />
              </button>
            </div>
            <Button className="flex-1" onClick={submit}>
              Adicionar · {formatBRL(lineTotal)}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
