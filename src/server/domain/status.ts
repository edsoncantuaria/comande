import type { OrderStatus } from "../../shared/types.js";

export const ORDER_STATUSES: OrderStatus[] = [
  "novo",
  "preparando",
  "pronto",
  "entregue",
  "cancelado",
];

const ALLOWED: Record<OrderStatus, OrderStatus[]> = {
  novo: ["preparando", "cancelado"],
  preparando: ["pronto", "cancelado"],
  pronto: ["entregue", "cancelado"],
  entregue: [],
  cancelado: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED[from].includes(to);
}

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (from === to) {
    throw new StatusTransitionError(`O pedido já está no estado "${labelStatus(to)}".`);
  }
  if (!canTransition(from, to)) {
    throw new StatusTransitionError(
      `Não é possível mudar de "${labelStatus(from)}" para "${labelStatus(to)}".`,
    );
  }
}

export function labelStatus(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    novo: "Novo",
    preparando: "Preparando",
    pronto: "Pronto",
    entregue: "Entregue",
    cancelado: "Cancelado",
  };
  return labels[status];
}

export function timestampFieldForStatus(
  status: OrderStatus,
): "preparing_at" | "ready_at" | "delivered_at" | "canceled_at" | null {
  switch (status) {
    case "preparando":
      return "preparing_at";
    case "pronto":
      return "ready_at";
    case "entregue":
      return "delivered_at";
    case "cancelado":
      return "canceled_at";
    default:
      return null;
  }
}

export class StatusTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StatusTransitionError";
  }
}
