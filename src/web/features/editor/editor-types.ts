export type Tag = "vegetariano" | "vegano" | "sem_gluten" | "sem_lactose" | "picante";

export interface EditorOption {
  id: number;
  name: string;
  priceCents: number;
}

export interface EditorGroup {
  id: number;
  name: string;
  kind: "unica" | "multipla";
  minChoices: number;
  maxChoices: number;
  options: EditorOption[];
}

export interface EditorItem {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  priceCents: number;
  photoUrl: string | null;
  tags: Tag[];
  available: boolean;
  position: number;
  optionGroups: EditorGroup[];
}

export interface EditorCategory {
  id: number;
  name: string;
  position: number;
  items: EditorItem[];
}

export const ALL_TAGS: Array<{ value: Tag; label: string }> = [
  { value: "vegetariano", label: "Vegetariano" },
  { value: "vegano", label: "Vegano" },
  { value: "sem_gluten", label: "Sem glúten" },
  { value: "sem_lactose", label: "Sem lactose" },
  { value: "picante", label: "Picante" },
];
