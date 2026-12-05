import { describe, it, expect } from "vitest";
import {
  calculateOrderTotal,
  validateGroupSelections,
  PricingError,
} from "../src/server/domain/pricing.js";
import { assertTransition, canTransition } from "../src/server/domain/status.js";
import { formatDailyNumber, dayKey } from "../src/server/domain/daily-number.js";

describe("cálculo de total com opções", () => {
  it("calcula total com opções e quantidade", () => {
    const result = calculateOrderTotal([
      {
        name: "Pão com picanha",
        unitPriceCents: 2890,
        quantity: 2,
        selectedOptions: [
          {
            groupId: 1,
            groupName: "Pão",
            kind: "unica",
            minChoices: 1,
            maxChoices: 1,
            optionId: 2,
            optionName: "Pão de leite",
            priceCents: 200,
          },
          {
            groupId: 2,
            groupName: "Adicionais",
            kind: "multipla",
            minChoices: 0,
            maxChoices: 3,
            optionId: 10,
            optionName: "Queijo prato",
            priceCents: 400,
          },
          {
            groupId: 2,
            groupName: "Adicionais",
            kind: "multipla",
            minChoices: 0,
            maxChoices: 3,
            optionId: 11,
            optionName: "Bacon",
            priceCents: 500,
          },
        ],
      },
      {
        name: "Suco do dia",
        unitPriceCents: 900,
        quantity: 1,
        selectedOptions: [
          {
            groupId: 3,
            groupName: "Tamanho",
            kind: "unica",
            minChoices: 1,
            maxChoices: 1,
            optionId: 20,
            optionName: "500 ml",
            priceCents: 400,
          },
        ],
      },
    ]);

    // first line: (2890 + 200 + 400 + 500) * 2 = 3990 * 2 = 7980
    expect(result.items[0]!.lineTotalCents).toBe(7980);
    // second: (900 + 400) * 1 = 1300
    expect(result.items[1]!.lineTotalCents).toBe(1300);
    expect(result.totalCents).toBe(9280);
  });

  it("recusa pedido sem itens", () => {
    expect(() => calculateOrderTotal([])).toThrow(PricingError);
  });

  it("recusa quantidade inválida", () => {
    expect(() =>
      calculateOrderTotal([{ name: "X", unitPriceCents: 100, quantity: 0, selectedOptions: [] }]),
    ).toThrow(PricingError);
  });

  it("valida grupos obrigatórios e opções inválidas", () => {
    const groups = [
      {
        id: 1,
        name: "Tamanho",
        kind: "unica" as const,
        minChoices: 1,
        maxChoices: 1,
        optionIds: [10, 11],
      },
      {
        id: 2,
        name: "Adicionais",
        kind: "multipla" as const,
        minChoices: 0,
        maxChoices: 2,
        optionIds: [20, 21, 22],
      },
    ];
    expect(() => validateGroupSelections(groups, new Map([[1, [10]]]))).not.toThrow();
    expect(() => validateGroupSelections(groups, new Map())).toThrow(/Tamanho/);
    expect(() => validateGroupSelections(groups, new Map([[1, [10, 11]]]))).toThrow(/máximo/);
    expect(() => validateGroupSelections(groups, new Map([[1, [999]]]))).toThrow(/inválida/);
    expect(() =>
      validateGroupSelections(
        groups,
        new Map([
          [1, [10]],
          [99, [1]],
        ]),
      ),
    ).toThrow(/inválido/);
  });
});

describe("transições de status", () => {
  it("aceita transições válidas", () => {
    expect(canTransition("novo", "preparando")).toBe(true);
    expect(canTransition("preparando", "pronto")).toBe(true);
    expect(canTransition("pronto", "entregue")).toBe(true);
    expect(canTransition("novo", "cancelado")).toBe(true);
    expect(canTransition("preparando", "cancelado")).toBe(true);
    expect(canTransition("pronto", "cancelado")).toBe(true);
  });

  it("recusa transições inválidas", () => {
    expect(canTransition("novo", "pronto")).toBe(false);
    expect(canTransition("novo", "entregue")).toBe(false);
    expect(canTransition("pronto", "preparando")).toBe(false);
    expect(canTransition("entregue", "cancelado")).toBe(false);
    expect(canTransition("cancelado", "novo")).toBe(false);
    expect(() => assertTransition("novo", "entregue")).toThrow(/Não é possível/);
    expect(() => assertTransition("pronto", "pronto")).toThrow(/já está/);
  });
});

describe("numeração diária", () => {
  it("formata número diário", () => {
    expect(formatDailyNumber(1)).toBe("#001");
    expect(formatDailyNumber(23)).toBe("#023");
    expect(formatDailyNumber(123)).toBe("#123");
  });

  it("calcula chave do dia por fuso", () => {
    // 2026-01-01 02:30 UTC = 2025-12-31 23:30 in America/Sao_Paulo
    const d = new Date("2026-01-01T02:30:00Z");
    expect(dayKey(d, "America/Sao_Paulo")).toBe("2025-12-31");
    expect(dayKey(d, "UTC")).toBe("2026-01-01");
  });
});
