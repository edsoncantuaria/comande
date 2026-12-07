import { FormEvent, useState } from "react";
import { useToast } from "../../components/Toast";
import { api, apiForm, ApiError } from "../../lib/api";
import { Button } from "../../ui/Button";
import { Field, Input, Select, Textarea } from "../../ui/Field";
import { IconClose } from "../../ui/Icons";
import {
  ALL_TAGS,
  type EditorCategory,
  type EditorGroup,
  type EditorItem,
  type Tag,
} from "./editor-types";
import { OptionGroupsEditor } from "./OptionGroupsEditor";

function parsePrice(v: string): number {
  const clean = v.replace(/[^\d,.]/g, "").replace(".", ",");
  const parts = clean.split(",");
  const normalized =
    parts.length > 1 ? `${parts.slice(0, -1).join("")}.${parts[parts.length - 1]}` : parts[0];
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) return NaN;
  return Math.round(n * 100);
}

export function ItemEditorModal({
  item,
  categories,
  onClose,
  onSaved,
}: {
  item: EditorItem;
  categories: EditorCategory[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { show } = useToast();
  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(item.description);
  const [price, setPrice] = useState((item.priceCents / 100).toFixed(2).replace(".", ","));
  const [categoryId, setCategoryId] = useState(item.categoryId);
  const [available, setAvailable] = useState(item.available);
  const [tags, setTags] = useState<Tag[]>(item.tags);
  const [saving, setSaving] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [groups, setGroups] = useState<EditorGroup[]>(item.optionGroups);

  async function save(e: FormEvent) {
    e.preventDefault();
    const priceCents = parsePrice(price);
    if (!Number.isFinite(priceCents)) {
      show("Preço inválido.", "error");
      return;
    }
    setSaving(true);
    try {
      await api(`/api/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, description, priceCents, categoryId, available, tags }),
      });
      if (photoFile) {
        const form = new FormData();
        form.append("file", photoFile);
        await apiForm(`/api/items/${item.id}/photo`, form);
      }
      await onSaved();
      show("Item salvo.", "success");
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao salvar.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function removePhoto() {
    try {
      await api(`/api/items/${item.id}/photo`, { method: "DELETE" });
      await onSaved();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao remover foto.", "error");
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel max-w-3xl"
        role="dialog"
        aria-modal="true"
        aria-label={`Editar ${item.name}`}
      >
        <div className="modal-header">
          <div>
            <h2 className="font-display text-2xl m-0">Editar item</h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Detalhes, foto, disponibilidade e opções.
            </p>
          </div>
          <button type="button" className="btn btn--icon" onClick={onClose} aria-label="Fechar">
            <IconClose size={18} />
          </button>
        </div>

        <div className="modal-body">
          <form onSubmit={save} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="itemName" label="Nome">
                <Input
                  id="itemName"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={90}
                />
              </Field>
              <Field id="itemPrice" label="Preço (R$)">
                <Input
                  id="itemPrice"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                  inputMode="decimal"
                />
              </Field>
            </div>

            <Field id="itemDesc" label="Descrição">
              <Textarea
                id="itemDesc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={280}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="itemCat" label="Categoria">
                <Select
                  id="itemCat"
                  value={categoryId}
                  onChange={(e) => setCategoryId(Number(e.target.value))}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field id="itemPhoto" label="Foto (JPG, PNG ou WebP, até 1 MB)">
                <Input
                  id="itemPhoto"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                />
                {item.photoUrl && (
                  <div className="flex items-center gap-3 mt-2">
                    <img src={item.photoUrl} alt="" className="w-16 h-16 rounded-xl object-cover" />
                    <Button variant="wavy-danger" size="sm" onClick={() => void removePhoto()}>
                      Remover foto
                    </Button>
                  </div>
                )}
              </Field>
            </div>

            <div>
              <p className="field__label mb-2">Selos</p>
              <div className="flex flex-wrap gap-3">
                {ALL_TAGS.map((t) => (
                  <label key={t.value} className="check-row text-sm">
                    <input
                      type="checkbox"
                      checked={tags.includes(t.value)}
                      onChange={(e) =>
                        setTags((prev) =>
                          e.target.checked ? [...prev, t.value] : prev.filter((x) => x !== t.value),
                        )
                      }
                    />
                    <span>{t.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <label className="check-row text-sm">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
              />
              <span>Disponível no cardápio</span>
            </label>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" loading={saving}>
                {saving ? "Salvando…" : "Salvar item"}
              </Button>
            </div>
          </form>

          <OptionGroupsEditor
            itemId={item.id}
            groups={groups}
            setGroups={setGroups}
            onSaved={onSaved}
          />
        </div>
      </div>
    </div>
  );
}
