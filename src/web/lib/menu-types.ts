export interface MenuOption {
  id: number;
  name: string;
  priceCents: number;
}

export interface OptionGroup {
  id: number;
  name: string;
  kind: "unica" | "multipla";
  minChoices: number;
  maxChoices: number;
  options: MenuOption[];
}

export interface MenuItem {
  id: number;
  name: string;
  description: string;
  priceCents: number;
  photoUrl: string | null;
  tags: string[];
  available: boolean;
  optionGroups: OptionGroup[];
}

export interface Category {
  id: number;
  name: string;
  items: MenuItem[];
}

export interface MenuPayload {
  establishment: {
    name: string;
    slug: string;
    city: string;
    whatsapp: string | null;
    isOpen: boolean;
    serviceFeePercent: number;
  };
  table: { name: string; code: string } | null;
  categories: Category[];
}

export interface CartItem {
  key: string;
  menuItemId: number;
  name: string;
  unitPriceCents: number;
  quantity: number;
  note: string;
  selectedOptionIds: number[];
  options: Array<{ groupName: string; optionName: string; priceCents: number }>;
  lineTotalCents: number;
}
