export type OrderStatus = "novo" | "preparando" | "pronto" | "entregue" | "cancelado";

export interface OrderItem {
  id?: number;
  name: string;
  quantity: number;
  unitPriceCents?: number;
  optionsPriceCents?: number;
  lineTotalCents?: number;
  note: string | null;
  options: Array<{ groupName: string; optionName: string; priceCents: number }>;
}

export interface Order {
  id: number;
  dailyNumber: number;
  status: OrderStatus;
  origin: string;
  customerName: string | null;
  note: string | null;
  totalCents: number;
  createdAt: string;
  preparingAt?: string | null;
  readyAt?: string | null;
  deliveredAt?: string | null;
  canceledAt?: string | null;
  cancelReason?: string | null;
  tableName: string | null;
  publicToken?: string;
  items: OrderItem[];
}

export const ORDER_COLUMNS: Array<{ status: OrderStatus; title: string }> = [
  { status: "novo", title: "Novos" },
  { status: "preparando", title: "Preparando" },
  { status: "pronto", title: "Prontos" },
];
