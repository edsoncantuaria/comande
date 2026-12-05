import type { OptionKind } from "../../shared/types.js";

export interface PricedOption {
  groupId: number;
  groupName: string;
  kind: OptionKind;
  minChoices: number;
  maxChoices: number;
  optionId: number;
  optionName: string;
  priceCents: number;
}

export interface PricedItemInput {
  name: string;
  unitPriceCents: number;
  quantity: number;
  selectedOptions: PricedOption[];
}

export interface PricedLine {
  name: string;
  unitPriceCents: number;
  quantity: number;
  optionsPriceCents: number;
  lineTotalCents: number;
  options: Array<{ groupName: string; optionName: string; priceCents: number }>;
}

export interface PricedOrder {
  items: PricedLine[];
  totalCents: number;
}

export function calculateLineTotal(input: PricedItemInput): PricedLine {
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 99) {
    throw new PricingError("Quantidade inválida.");
  }
  if (!Number.isInteger(input.unitPriceCents) || input.unitPriceCents < 0) {
    throw new PricingError("Preço inválido.");
  }

  // validate groups: group options with same groupId
  const byGroup = new Map<number, PricedOption[]>();
  for (const opt of input.selectedOptions) {
    if (!Number.isInteger(opt.priceCents) || opt.priceCents < 0) {
      throw new PricingError("Preço de opção inválido.");
    }
    const list = byGroup.get(opt.groupId) ?? [];
    list.push(opt);
    byGroup.set(opt.groupId, list);
  }

  for (const [, opts] of byGroup) {
    const first = opts[0];
    if (!first) continue;
    const count = opts.length;
    if (first.kind === "unica" && count !== 1) {
      // if min is 0 and none selected that is handled by missing group check at caller level;
      // but if present, unica must be exactly 1
      throw new PricingError(`Selecione uma opção em "${first.groupName}".`);
    }
    if (count < first.minChoices) {
      throw new PricingError(
        `Selecione pelo menos ${first.minChoices} opção(ões) em "${first.groupName}".`,
      );
    }
    if (count > first.maxChoices) {
      throw new PricingError(
        `Selecione no máximo ${first.maxChoices} opção(ões) em "${first.groupName}".`,
      );
    }
    // no duplicate option ids
    const ids = new Set(opts.map((o) => o.optionId));
    if (ids.size !== opts.length) {
      throw new PricingError(`Opção duplicada em "${first.groupName}".`);
    }
  }

  const optionsPriceCents = input.selectedOptions.reduce((sum, o) => sum + o.priceCents, 0);
  const lineTotalCents = (input.unitPriceCents + optionsPriceCents) * input.quantity;

  return {
    name: input.name,
    unitPriceCents: input.unitPriceCents,
    quantity: input.quantity,
    optionsPriceCents,
    lineTotalCents,
    options: input.selectedOptions.map((o) => ({
      groupName: o.groupName,
      optionName: o.optionName,
      priceCents: o.priceCents,
    })),
  };
}

export function calculateOrderTotal(items: PricedItemInput[]): PricedOrder {
  if (items.length === 0) {
    throw new PricingError("O pedido precisa ter ao menos um item.");
  }
  const lines = items.map(calculateLineTotal);
  const totalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
  return { items: lines, totalCents };
}

export class PricingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PricingError";
  }
}

export interface GroupDef {
  id: number;
  name: string;
  kind: OptionKind;
  minChoices: number;
  maxChoices: number;
  optionIds: number[];
}

export function validateGroupSelections(
  groups: GroupDef[],
  selectedByGroup: Map<number, number[]>,
): void {
  for (const group of groups) {
    const selected = selectedByGroup.get(group.id) ?? [];
    if (selected.length < group.minChoices) {
      if (group.minChoices === 1 && group.kind === "unica") {
        throw new PricingError(`Selecione uma opção em "${group.name}".`);
      }
      throw new PricingError(
        `Selecione pelo menos ${group.minChoices} opção(ões) em "${group.name}".`,
      );
    }
    if (selected.length > group.maxChoices) {
      throw new PricingError(
        `Selecione no máximo ${group.maxChoices} opção(ões) em "${group.name}".`,
      );
    }
    for (const optId of selected) {
      if (!group.optionIds.includes(optId)) {
        throw new PricingError(`Opção inválida em "${group.name}".`);
      }
    }
    const unique = new Set(selected);
    if (unique.size !== selected.length) {
      throw new PricingError(`Opção duplicada em "${group.name}".`);
    }
  }
  // no unknown groups
  for (const groupId of selectedByGroup.keys()) {
    if (!groups.some((g) => g.id === groupId)) {
      throw new PricingError("Grupo de opção inválido.");
    }
  }
}
