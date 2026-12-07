import { useToast } from "../../components/Toast";
import { api, ApiError } from "../../lib/api";
import { Button } from "../../ui/Button";
import { Field, Input, Select } from "../../ui/Field";
import { IconPlus } from "../../ui/Icons";
import type { EditorGroup, EditorOption } from "./editor-types";

interface OptionGroupsEditorProps {
  itemId: number;
  groups: EditorGroup[];
  setGroups: React.Dispatch<React.SetStateAction<EditorGroup[]>>;
  onSaved: () => Promise<void>;
}

export function OptionGroupsEditor({
  itemId,
  groups,
  setGroups,
  onSaved,
}: OptionGroupsEditorProps) {
  const { show } = useToast();

  async function addGroup() {
    try {
      await api(`/api/items/${itemId}/option-groups`, {
        method: "POST",
        body: JSON.stringify({ name: "Novo grupo", kind: "unica", minChoices: 1, maxChoices: 1 }),
      });
      await onSaved();
    } catch (err) {
      show(err instanceof ApiError ? err.message : "Erro ao criar grupo.", "error");
    }
  }

  async function saveGroup(g: EditorGroup) {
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

  async function saveOption(option: EditorOption) {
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

  function updateGroup(id: number, patch: Partial<EditorGroup>) {
    setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }

  function updateOption(groupId: number, optionId: number, patch: Partial<EditorOption>) {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, options: g.options.map((o) => (o.id === optionId ? { ...o, ...patch } : o)) }
          : g,
      ),
    );
  }

  return (
    <div className="pt-4 mt-2 border-t border-dashed border-[var(--border-soft)] grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg m-0">Grupos de opções</h3>
        <Button variant="teal" size="sm" onClick={() => void addGroup()}>
          <IconPlus size={15} />
          Novo grupo
        </Button>
      </div>

      {groups.map((g) => (
        <div
          key={g.id}
          className="p-4 rounded-2xl bg-[var(--bg-tile)] border border-[var(--border-soft)] grid gap-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id={`g-name-${g.id}`} label="Nome do grupo">
              <Input
                id={`g-name-${g.id}`}
                value={g.name}
                onChange={(e) => updateGroup(g.id, { name: e.target.value })}
              />
            </Field>
            <Field id={`g-kind-${g.id}`} label="Tipo">
              <Select
                id={`g-kind-${g.id}`}
                value={g.kind}
                onChange={(e) =>
                  updateGroup(g.id, { kind: e.target.value as "unica" | "multipla" })
                }
              >
                <option value="unica">Escolha única</option>
                <option value="multipla">Múltipla escolha</option>
              </Select>
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="butter" size="sm" onClick={() => void saveGroup(g)}>
              Salvar grupo
            </Button>
            <Button variant="teal" size="sm" onClick={() => void addOption(g.id)}>
              Adicionar opção
            </Button>
            <Button variant="wavy-danger" size="sm" onClick={() => void deleteGroup(g.id)}>
              Remover grupo
            </Button>
          </div>
          <div className="grid gap-2">
            {g.options.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center gap-2">
                <Input
                  aria-label="Nome da opção"
                  className="flex-1 min-w-[140px]"
                  value={o.name}
                  onChange={(e) => updateOption(g.id, o.id, { name: e.target.value })}
                />
                <Input
                  aria-label="Acréscimo em centavos"
                  type="number"
                  className="w-28"
                  value={o.priceCents}
                  onChange={(e) =>
                    updateOption(g.id, o.id, { priceCents: Number(e.target.value) || 0 })
                  }
                />
                <Button variant="ghost" size="sm" onClick={() => void saveOption(o)}>
                  Salvar
                </Button>
                <Button variant="wavy-danger" size="sm" onClick={() => void deleteOption(o.id)}>
                  Remover
                </Button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
