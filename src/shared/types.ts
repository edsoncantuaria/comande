export type OrderStatus = "novo" | "preparando" | "pronto" | "entregue" | "cancelado";
export type OrderOrigin = "mesa" | "balcao" | "retirada";
export type OptionKind = "unica" | "multipla";

export interface Establishment {
  id: number;
  name: string;
  slug: string;
  city: string;
  whatsapp: string | null;
  isOpen: boolean;
  serviceFeePercent: number;
  kdsAttentionMin: number;
  kdsLateMin: number;
  ownerUserId: number;
  createdAt: string;
}

export interface Category {
  id: number;
  establishmentId: number;
  name: string;
  position: number;
}

export type ItemTag = "vegetariano" | "vegano" | "sem_gluten" | "sem_lactose" | "picante";

export interface MenuItem {
  id: number;
  establishmentId: number;
  categoryId: number;
  name: string;
  description: string;
  priceCents: number;
  photoPath: string | null;
  tags: ItemTag[];
  available: boolean;
  position: number;
}

export interface OptionGroup {
  id: number;
  itemId: number;
  name: string;
  kind: OptionKind;
  minChoices: number;
  maxChoices: number;
  position: number;
  options: Option[];
}

export interface Option {
  id: number;
  groupId: number;
  name: string;
  priceCents: number;
  position: number;
}

export interface Table {
  id: number;
  establishmentId: number;
  name: string;
  code: string;
  active: boolean;
}

export interface OrderItemOptionSnapshot {
  groupName: string;
  optionName: string;
  priceCents: number;
}

export interface OrderItem {
  id: number;
  orderId: number;
  menuItemId: number | null;
  nameSnapshot: string;
  unitPriceCents: number;
  quantity: number;
  options: OrderItemOptionSnapshot[];
  optionsPriceCents: number;
  note: string | null;
  lineTotalCents: number;
}

export interface Order {
  id: number;
  establishmentId: number;
  tableId: number | null;
  origin: OrderOrigin;
  dailyNumber: number;
  status: OrderStatus;
  customerName: string | null;
  note: string | null;
  cancelReason: string | null;
  totalCents: number;
  publicToken: string;
  createdAt: string;
  updatedAt: string;
  preparingAt: string | null;
  readyAt: string | null;
  deliveredAt: string | null;
  canceledAt: string | null;
  items: OrderItem[];
  tableName?: string | null;
}

export interface PublicMenuPayload {
  establishment: {
    name: string;
    slug: string;
    city: string;
    whatsapp: string | null;
    isOpen: boolean;
    serviceFeePercent: number;
  };
  table: { name: string; code: string } | null;
  categories: Array<{
    id: number;
    name: string;
    items: Array<{
      id: number;
      name: string;
      description: string;
      priceCents: number;
      photoUrl: string | null;
      tags: ItemTag[];
      available: boolean;
      optionGroups: Array<{
        id: number;
        name: string;
        kind: OptionKind;
        minChoices: number;
        maxChoices: number;
        options: Array<{ id: number; name: string; priceCents: number }>;
      }>;
    }>;
  }>;
}
