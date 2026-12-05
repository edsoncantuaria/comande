import { FormEvent, useCallback, useEffect, useState } from "react";
import { api, apiForm, ApiError } from "../lib/api";
import { formatBRL } from "../lib/format";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";

type Tag = "vegetariano" | "vegano" | "sem_gluten" | "sem_lactose" | "picante";
interface Option {
  id: number;
  name: string;
  priceCents: number;
}
interface Group {
  id: number;
  name: string;
  kind: "unica" | "multipla";
  minChoices: number;
  maxChoices: number;
  options: Option[];
}
interface Item {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  priceCents: number;
  photoUrl: string | null;
  tags: Tag[];
  available: boolean;
  position: number;
  optionGroups: Group[];
}
interface Category {
  id: number;
  name: string;
  position: number;
  items: Item[];
}

const ALL_TAGS: Array<{ value: Tag; label: string }> = [
  { value: "vegetariano", label: "Vegetariano" },
  { value: "vegano", label: "Vegano" },
  { value: "sem_gluten", label: "Sem glúten" },
  { value: "sem_lactose", label: "Sem lactose" },
  { value: "picante", label: "Picante" },
];

export function MenuEditorPage() {
  const { show } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newCat, setNewCat] = useState("");
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [deleteItem, setDeleteItem] = useState<Item | null>(null);
  const [deleteCategory, setDeleteCategory] = useState<Category | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ categories: Category[] }>("/api/menu");
      setCategories(data.categories);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar o cardápio.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function addCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCat.trim()) return;
    try {
      await api("/api/categories", {
        method: "POST",
        body: JSON.stringify({ name: newCat.trim() }),
      });
      setNewCat("");
      await load();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao criar categoria.", "error");
    }
  }

  async function moveCategory(cat: Category, dir: -1 | 1) {
    const ids = categories.map((c) => c.id);
    const idx = ids.indexOf(cat.id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= ids.length) return;
    [ids[idx], ids[swap]] = [ids[swap]!, ids[idx]!];
    await api("/api/categories/reorder", {
      method: "POST",
      body: JSON.stringify({ orderedIds: ids }),
    });
    await load();
  }

  async function moveItem(cat: Category, item: Item, dir: -1 | 1) {
    const ids = cat.items.map((i) => i.id);
    const idx = ids.indexOf(item.id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= ids.length) return;
    [ids[idx], ids[swap]] = [ids[swap]!, ids[idx]!];
    await api(`/api/categories/${cat.id}/items/reorder`, {
      method: "POST",
      body: JSON.stringify({ orderedIds: ids }),
    });
    await load();
  }

  async function createItem(categoryId: number) {
    try {
      await api(`/api/categories/${categoryId}/items`, {
        method: "POST",
        body: JSON.stringify({
          categoryId,
          name: "Novo item",
          description: "",
          priceCents: 0,
          tags: [],
          available: true,
        }),
      });
      await load();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao criar item.", "error");
    }
  }

  async function toggleAvailable(item: Item) {
    try {
      await api(`/api/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ available: !item.available }),
      });
      await load();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao atualizar.", "error");
    }
  }

  async function confirmDeleteItem() {
    if (!deleteItem) return;
    try {
      await api(`/api/items/${deleteItem.id}`, { method: "DELETE" });
      setDeleteItem(null);
      await load();
      show("Item removido.", "success");
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao remover.", "error");
    }
  }

  async function confirmDeleteCategory() {
    if (!deleteCategory) return;
    try {
      await api(`/api/categories/${deleteCategory.id}`, { method: "DELETE" });
      setDeleteCategory(null);
      await load();
      show("Categoria removida.", "success");
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao remover.", "error");
    }
  }

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <p
          style={{
            color: "var(--terra-text)",
            fontWeight: 700,
            fontSize: 13,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            marginBottom: 6,
          }}
        >
          Cardápio
        </p>
        <h1 className="font-display" style={{ fontSize: 40, lineHeight: 1.1, color: "var(--ink)" }}>
          Editor do cardápio
        </h1>
        <p style={{ color: "var(--ink-muted)", marginTop: 8 }}>
          Organize categorias, itens, opções e fotos. O que você esconder some do cliente.
        </p>
      </div>

      {error && (
        <div className="notice notice-error" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="card" style={{ padding: 18, marginBottom: 18 }}>
        <form
          onSubmit={addCategory}
          style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap" }}
        >
          <div className="field" style={{ flex: "1 1 220px" }}>
            <label className="field-label" htmlFor="newCat">
              Nova categoria
            </label>
            <input
              className="input"
              id="newCat"
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              placeholder="Ex.: Bebidas"
              maxLength={60}
            />
          </div>
          <button className="btn btn-primary" type="submit">
            Adicionar categoria
          </button>
        </form>
      </div>

      {loading ? (
        <p style={{ color: "var(--ink-muted)" }}>Carregando cardápio…</p>
      ) : (
        <div style={{ display: "grid", gap: 18 }}>
          {categories.map((cat, catIdx) => (
            <section key={cat.id} className="card" style={{ padding: 20 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  alignItems: "flex-start",
                  flexWrap: "wrap",
                  marginBottom: 14,
                }}
              >
                <div>
                  <h2 className="font-display" style={{ fontSize: 30, color: "var(--ink)" }}>
                    {cat.name}
                  </h2>
                  <p style={{ color: "var(--ink-muted)", fontSize: 14 }}>
                    {cat.items.length} {cat.items.length === 1 ? "item" : "itens"}
                  </p>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    className="btn btn-ghost btn-sm"
                    aria-label={`Subir categoria ${cat.name}`}
                    onClick={() => void moveCategory(cat, -1)}
                    disabled={catIdx === 0}
                  >
                    Subir
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    aria-label={`Descer categoria ${cat.name}`}
                    onClick={() => void moveCategory(cat, 1)}
                    disabled={catIdx === categories.length - 1}
                  >
                    Descer
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => void createItem(cat.id)}
                  >
                    Adicionar item
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ color: "var(--danger)" }}
                    onClick={() => setDeleteCategory(cat)}
                  >
                    Remover
                  </button>
                </div>
              </div>

              <div style={{ display: "grid", gap: 10 }}>
                {cat.items.map((item, itemIdx) => (
                  <div
                    key={item.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(0,1fr) auto",
                      gap: 12,
                      alignItems: "center",
                      padding: "14px 0",
                      borderTop: "1px solid var(--line)",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}
                      >
                        <p style={{ fontWeight: 700, color: "var(--ink)" }}>{item.name}</p>
                        {!item.available && <span className="stamp stamp-entregue">Escondido</span>}
                        {item.tags.map((t) => (
                          <span
                            key={t}
                            className="tag-pill tag-pill-green"
                            style={{ textTransform: "none" }}
                          >
                            {ALL_TAGS.find((x) => x.value === t)?.label ?? t}
                          </span>
                        ))}
                      </div>
                      <p
                        style={{
                          color: "var(--ink-muted)",
                          fontSize: 14,
                          marginTop: 4,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {item.description || "Sem descrição."}
                      </p>
                      <p
                        style={{
                          marginTop: 6,
                          fontWeight: 700,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {formatBRL(item.priceCents)}
                      </p>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        justifyContent: "flex-end",
                      }}
                    >
                      <button
                        className="btn btn-ghost btn-sm"
                        aria-label={`Subir ${item.name}`}
                        onClick={() => void moveItem(cat, item, -1)}
                        disabled={itemIdx === 0}
                      >
                        ↑
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        aria-label={`Descer ${item.name}`}
                        onClick={() => void moveItem(cat, item, 1)}
                        disabled={itemIdx === cat.items.length - 1}
                      >
                        ↓
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => void toggleAvailable(item)}
                      >
                        {item.available ? "Esconder" : "Mostrar"}
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => setEditingItem(item)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ color: "var(--danger)" }}
                        onClick={() => setDeleteItem(item)}
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                ))}
                {cat.items.length === 0 && (
                  <p
                    style={{
                      color: "var(--ink-muted)",
                      fontSize: 14,
                      paddingTop: 10,
                      borderTop: "1px solid var(--line)",
                    }}
                  >
                    Nenhum item nesta categoria.
                  </p>
                )}
              </div>
            </section>
          ))}
          {categories.length === 0 && (
            <div className="card" style={{ padding: 20, color: "var(--ink-muted)" }}>
              Nenhuma categoria ainda.
            </div>
          )}
        </div>
      )}

      {editingItem && (
        <ItemEditor
          item={editingItem}
          categories={categories}
          onClose={() => setEditingItem(null)}
          onSaved={async () => {
            setEditingItem(null);
            await load();
          }}
        />
      )}

      <Modal
        open={!!deleteItem}
        title="Remover item"
        tone="danger"
        onClose={() => setDeleteItem(null)}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setDeleteItem(null)}>
              Voltar
            </button>
            <button
              className="btn btn-primary"
              style={{ background: "var(--danger)" }}
              onClick={() => void confirmDeleteItem()}
            >
              Remover
            </button>
          </>
        }
      >
        <p>
          O item <strong>{deleteItem?.name}</strong> será removido do cardápio.
        </p>
      </Modal>

      <Modal
        open={!!deleteCategory}
        title="Remover categoria"
        tone="danger"
        onClose={() => setDeleteCategory(null)}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setDeleteCategory(null)}>
              Voltar
            </button>
            <button
              className="btn btn-primary"
              style={{ background: "var(--danger)" }}
              onClick={() => void confirmDeleteCategory()}
            >
              Remover
            </button>
          </>
        }
      >
        <p>
          A categoria <strong>{deleteCategory?.name}</strong> e os itens dela serão removidos.
        </p>
      </Modal>
    </div>
  );
}

function ItemEditor({
  item,
  categories,
  onClose,
  onSaved,
}: {
  item: Item;
  categories: Category[];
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
  const [groups, setGroups] = useState<Group[]>(item.optionGroups);

  function parsePrice(v: string): number {
    const clean = v.replace(/[^\d,.,]/g, "").replace(".", ",");
    const parts = clean.split(",");
    const normalized =
      parts.length > 1 ? `${parts.slice(0, -1).join("")}.${parts[parts.length - 1]}` : parts[0];
    const n = Number(normalized);
    if (!Number.isFinite(n) || n < 0) return NaN;
    return Math.round(n * 100);
  }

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

  async function addGroup() {
    try {
      await api(`/api/items/${item.id}/option-groups`, {
        method: "POST",
        body: JSON.stringify({ name: "Novo grupo", kind: "unica", minChoices: 1, maxChoices: 1 }),
      });
      await onSaved();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao criar grupo.", "error");
    }
  }

  async function saveGroup(g: Group) {
    try {
      await api(`/api/option-groups/${g.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: g.name,
          kind: g.kind,
          minChoices: g.minChoices,
          maxChoices: g.maxChoices,
        }),
      });
      show("Grupo salvo.", "success");
      await onSaved();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao salvar grupo.", "error");
    }
  }

  async function deleteGroup(id: number) {
    try {
      await api(`/api/option-groups/${id}`, { method: "DELETE" });
      await onSaved();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao remover grupo.", "error");
    }
  }

  async function addOption(groupId: number) {
    try {
      await api(`/api/option-groups/${groupId}/options`, {
        method: "POST",
        body: JSON.stringify({ name: "Nova opção", priceCents: 0 }),
      });
      await onSaved();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao criar opção.", "error");
    }
  }

  async function saveOption(option: Option) {
    try {
      await api(`/api/options/${option.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: option.name, priceCents: option.priceCents }),
      });
      show("Opção salva.", "success");
      await onSaved();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao salvar opção.", "error");
    }
  }
  async function deleteOption(id: number) {
    try {
      await api(`/api/options/${id}`, { method: "DELETE" });
      await onSaved();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao remover opção.", "error");
    }
  }

  function updateGroup(id: number, patch: Partial<Group>) {
    setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }
  function updateOption(groupId: number, optionId: number, patch: Partial<Option>) {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, options: g.options.map((o) => (o.id === optionId ? { ...o, ...patch } : o)) }
          : g,
      ),
    );
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-label={`Editar ${item.name}`}
        style={{ width: "min(860px, 100%)", maxHeight: "92vh", overflow: "auto" }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            alignItems: "flex-start",
            marginBottom: 18,
          }}
        >
          <div>
            <h2 className="modal-title">Editar item</h2>
            <p className="modal-body">Detalhes, foto, disponibilidade e opções.</p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            Fechar
          </button>
        </div>

        <form onSubmit={save} style={{ display: "grid", gap: 14 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 14,
            }}
          >
            <div className="field">
              <label className="field-label" htmlFor="itemName">
                Nome
              </label>
              <input
                className="input"
                id="itemName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={90}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="itemPrice">
                Preço (R$)
              </label>
              <input
                className="input"
                id="itemPrice"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                inputMode="decimal"
              />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="itemDesc">
              Descrição
            </label>
            <textarea
              className="input"
              id="itemDesc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={280}
            />
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 14,
            }}
          >
            <div className="field">
              <label className="field-label" htmlFor="itemCat">
                Categoria
              </label>
              <select
                className="input"
                id="itemCat"
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="itemPhoto">
                Foto (JPG, PNG ou WebP, até 1 MB)
              </label>
              <input
                className="input"
                id="itemPhoto"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              />
              {item.photoUrl && (
                <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8 }}>
                  <img
                    src={item.photoUrl}
                    alt=""
                    style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 10 }}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void removePhoto()}
                  >
                    Remover foto
                  </button>
                </div>
              )}
            </div>
          </div>

          <div>
            <p className="field-label" style={{ marginBottom: 8 }}>
              Selos
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {ALL_TAGS.map((t) => (
                <label
                  key={t.value}
                  style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 14 }}
                >
                  <input
                    type="checkbox"
                    checked={tags.includes(t.value)}
                    onChange={(e) =>
                      setTags((prev) =>
                        e.target.checked ? [...prev, t.value] : prev.filter((x) => x !== t.value),
                      )
                    }
                    style={{ accentColor: "var(--terra)" }}
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </div>

          <label
            style={{
              display: "inline-flex",
              gap: 10,
              alignItems: "center",
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
              style={{ accentColor: "var(--terra)" }}
            />
            Disponível no cardápio
          </label>

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Salvando…" : "Salvar item"}
            </button>
          </div>
        </form>

        <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "24px 0" }} />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            alignItems: "center",
            marginBottom: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h3 style={{ fontSize: 20, fontWeight: 700, color: "var(--ink)" }}>Grupos de opções</h3>
            <p style={{ color: "var(--ink-muted)", fontSize: 14 }}>
              Ex.: tamanho, adicionais, ponto.
            </p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => void addGroup()}>
            Adicionar grupo
          </button>
        </div>
        <div style={{ display: "grid", gap: 14 }}>
          {groups.map((g) => (
            <div
              key={g.id}
              style={{
                border: "1px solid var(--line)",
                borderRadius: 12,
                padding: 14,
                background: "var(--paper-warm)",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: 10,
                }}
              >
                <div className="field">
                  <label className="field-label">Nome</label>
                  <input
                    className="input"
                    value={g.name}
                    onChange={(e) => updateGroup(g.id, { name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label className="field-label">Tipo</label>
                  <select
                    className="input"
                    value={g.kind}
                    onChange={(e) =>
                      updateGroup(g.id, {
                        kind: e.target.value as "unica" | "multipla",
                        maxChoices: e.target.value === "unica" ? 1 : Math.max(1, g.maxChoices),
                      })
                    }
                  >
                    <option value="unica">Escolha única</option>
                    <option value="multipla">Múltipla</option>
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Mínimo</label>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    value={g.minChoices}
                    onChange={(e) => updateGroup(g.id, { minChoices: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label className="field-label">Máximo</label>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={g.maxChoices}
                    onChange={(e) => updateGroup(g.id, { maxChoices: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                <button className="btn btn-secondary btn-sm" onClick={() => void saveGroup(g)}>
                  Salvar grupo
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => void addOption(g.id)}>
                  Adicionar opção
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ color: "var(--danger)" }}
                  onClick={() => void deleteGroup(g.id)}
                >
                  Remover grupo
                </button>
              </div>
              <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
                {g.options.map((o) => (
                  <div
                    key={o.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 140px auto auto",
                      gap: 8,
                      alignItems: "end",
                    }}
                  >
                    <div className="field">
                      <label className="field-label">Opção</label>
                      <input
                        className="input"
                        value={o.name}
                        onChange={(e) => updateOption(g.id, o.id, { name: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label className="field-label">Acréscimo (centavos)</label>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        value={o.priceCents}
                        onChange={(e) =>
                          updateOption(g.id, o.id, { priceCents: Number(e.target.value) })
                        }
                      />
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={() => void saveOption(o)}>
                      Salvar
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ color: "var(--danger)" }}
                      onClick={() => void deleteOption(o.id)}
                    >
                      Remover
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {groups.length === 0 && (
            <p style={{ color: "var(--ink-muted)", fontSize: 14 }}>Nenhum grupo de opções.</p>
          )}
        </div>
      </div>
    </div>
  );
}
