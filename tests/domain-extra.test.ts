import { describe, expect, it } from "vitest";
import {
  calculateOrderTotal,
  validateGroupSelections,
  PricingError,
} from "../src/server/domain/pricing.js";
import { assertTransition, canTransition, ORDER_STATUSES } from "../src/server/domain/status.js";
import { dayKey, formatDailyNumber } from "../src/server/domain/daily-number.js";

describe("cálculo de total (domínio)", () => {
  it("calcula total com opção de escolha única e adicionais de múltipla escolha", () => {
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
            optionName: "Queijo",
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
    ]);
    expect(result.items[0]!.optionsPriceCents).toBe(1100);
    expect(result.items[0]!.lineTotalCents).toBe((2890 + 1100) * 2);
    expect(result.totalCents).toBe(7980);
  });

  it("rejeita item quando grupo de escolha única não tem exatamente uma opção", () => {
    expect(() =>
      calculateOrderTotal([
        {
          name: "X",
          unitPriceCents: 1000,
          quantity: 1,
          selectedOptions: [
            {
              groupId: 1,
              groupName: "Pão",
              kind: "unica",
              minChoices: 1,
              maxChoices: 1,
              optionId: 1,
              optionName: "A",
              priceCents: 0,
            },
            {
              groupId: 1,
              groupName: "Pão",
              kind: "unica",
              minChoices: 1,
              maxChoices: 1,
              optionId: 2,
              optionName: "B",
              priceCents: 0,
            },
          ],
        },
      ]),
    ).toThrow(PricingError);
  });

  it("rejeita quando múltipla escolha ultrapassa o máximo", () => {
    expect(() =>
      calculateOrderTotal([
        {
          name: "X",
          unitPriceCents: 1000,
          quantity: 1,
          selectedOptions: [
            {
              groupId: 2,
              groupName: "Adicionais",
              kind: "multipla",
              minChoices: 0,
              maxChoices: 1,
              optionId: 10,
              optionName: "A",
              priceCents: 0,
            },
            {
              groupId: 2,
              groupName: "Adicionais",
              kind: "multipla",
              minChoices: 0,
              maxChoices: 1,
              optionId: 11,
              optionName: "B",
              priceCents: 0,
            },
          ],
        },
      ]),
    ).toThrow(/máximo/);
  });

  it("rejeita quando múltipla escolha fica abaixo do mínimo", () => {
    expect(() =>
      calculateOrderTotal([
        {
          name: "X",
          unitPriceCents: 1000,
          quantity: 1,
          selectedOptions: [
            {
              groupId: 2,
              groupName: "Complementos",
              kind: "multipla",
              minChoices: 2,
              maxChoices: 3,
              optionId: 10,
              optionName: "A",
              priceCents: 0,
            },
          ],
        },
      ]),
    ).toThrow(/pelo menos/);
  });

  it("rejeita opção duplicada no mesmo grupo", () => {
    expect(() =>
      calculateOrderTotal([
        {
          name: "X",
          unitPriceCents: 1000,
          quantity: 1,
          selectedOptions: [
            {
              groupId: 2,
              groupName: "Adicionais",
              kind: "multipla",
              minChoices: 0,
              maxChoices: 3,
              optionId: 10,
              optionName: "A",
              priceCents: 100,
            },
            {
              groupId: 2,
              groupName: "Adicionais",
              kind: "multipla",
              minChoices: 0,
              maxChoices: 3,
              optionId: 10,
              optionName: "A",
              priceCents: 100,
            },
          ],
        },
      ]),
    ).toThrow(/duplicada/);
  });

  it("rejeita quantidade zero, negativa ou acima de 99", () => {
    expect(() =>
      calculateOrderTotal([{ name: "X", unitPriceCents: 100, quantity: 0, selectedOptions: [] }]),
    ).toThrow(PricingError);
    expect(() =>
      calculateOrderTotal([{ name: "X", unitPriceCents: 100, quantity: -1, selectedOptions: [] }]),
    ).toThrow(PricingError);
    expect(() =>
      calculateOrderTotal([{ name: "X", unitPriceCents: 100, quantity: 100, selectedOptions: [] }]),
    ).toThrow(PricingError);
  });

  it("rejeita preço unitário inválido", () => {
    expect(() =>
      calculateOrderTotal([{ name: "X", unitPriceCents: -1, quantity: 1, selectedOptions: [] }]),
    ).toThrow(PricingError);
    expect(() =>
      calculateOrderTotal([{ name: "X", unitPriceCents: 1.5, quantity: 1, selectedOptions: [] }]),
    ).toThrow(PricingError);
  });
});

describe("validação de grupos de opção (domínio)", () => {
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
      name: "Extras",
      kind: "multipla" as const,
      minChoices: 0,
      maxChoices: 2,
      optionIds: [20, 21, 22],
    },
  ];

  it("aceita seleção válida de única e múltipla", () => {
    expect(() =>
      validateGroupSelections(
        groups,
        new Map([
          [1, [10]],
          [2, [20, 21]],
        ]),
      ),
    ).not.toThrow();
  });

  it("rejeita grupo obrigatório ausente", () => {
    expect(() => validateGroupSelections(groups, new Map())).toThrow(/Tamanho/);
  });

  it("rejeita opção que não pertence ao grupo", () => {
    expect(() => validateGroupSelections(groups, new Map([[1, [999]]]))).toThrow(/inválida/);
  });

  it("rejeita grupo desconhecido enviado pelo cliente", () => {
    expect(() =>
      validateGroupSelections(
        groups,
        new Map([
          [1, [10]],
          [999, [1]],
        ]),
      ),
    ).toThrow(/inválido/);
  });

  it("rejeita duplicata dentro do grupo", () => {
    expect(() => validateGroupSelections(groups, new Map([[1, [10, 10]]]))).toThrow(
      /máximo|duplicada/,
    );
  });

  it("rejeita múltipla acima do máximo", () => {
    expect(() =>
      validateGroupSelections(
        groups,
        new Map([
          [1, [10]],
          [2, [20, 21, 22]],
        ]),
      ),
    ).toThrow(/máximo/);
  });

  it("rejeita múltipla abaixo do mínimo quando mínimo > 0", () => {
    const g = [
      {
        id: 3,
        name: "Molho",
        kind: "multipla" as const,
        minChoices: 2,
        maxChoices: 3,
        optionIds: [30, 31, 32],
      },
    ];
    expect(() => validateGroupSelections(g, new Map([[3, [30]]]))).toThrow(/pelo menos/);
  });
});

describe("transições de status (domínio)", () => {
  it("lista os status esperados", () => {
    expect(ORDER_STATUSES).toEqual(["novo", "preparando", "pronto", "entregue", "cancelado"]);
  });

  it("permite o fluxo normal novo -> preparando -> pronto -> entregue", () => {
    expect(canTransition("novo", "preparando")).toBe(true);
    expect(canTransition("preparando", "pronto")).toBe(true);
    expect(canTransition("pronto", "entregue")).toBe(true);
  });

  it("permite cancelar a partir de novo, preparando e pronto", () => {
    expect(canTransition("novo", "cancelado")).toBe(true);
    expect(canTransition("preparando", "cancelado")).toBe(true);
    expect(canTransition("pronto", "cancelado")).toBe(true);
  });

  it("rejeita pular etapas e voltar para trás", () => {
    expect(canTransition("novo", "pronto")).toBe(false);
    expect(canTransition("novo", "entregue")).toBe(false);
    expect(canTransition("preparando", "novo")).toBe(false);
    expect(canTransition("preparando", "entregue")).toBe(false);
    expect(canTransition("pronto", "novo")).toBe(false);
    expect(canTransition("pronto", "preparando")).toBe(false);
  });

  it("rejeita transição a partir de estados terminais", () => {
    for (const to of ORDER_STATUSES) {
      expect(canTransition("entregue", to)).toBe(false);
      expect(canTransition("cancelado", to)).toBe(false);
    }
  });

  it("rejeita transição para o mesmo status com mensagem clara", () => {
    expect(() => assertTransition("novo", "novo")).toThrow(/já está/);
  });

  it("rejeita transição inválida com mensagem clara", () => {
    expect(() => assertTransition("novo", "entregue")).toThrow(/Não é possível/);
  });
});

describe("numeração diária (domínio)", () => {
  it("formata com zeros à esquerda", () => {
    expect(formatDailyNumber(1)).toBe("#001");
    expect(formatDailyNumber(23)).toBe("#023");
    expect(formatDailyNumber(123)).toBe("#123");
  });

  it("rejeita número diário inválido", () => {
    expect(() => formatDailyNumber(0)).toThrow();
    expect(() => formatDailyNumber(-1)).toThrow();
    expect(() => formatDailyNumber(1.2)).toThrow();
  });

  it("vira o dia no fuso de São Paulo (relógio controlável)", () => {
    // 2026-01-01 02:30 UTC = 2025-12-31 23:30 em São Paulo (ainda dia anterior)
    const antesDaViradaSp = new Date("2026-01-01T02:30:00Z");
    expect(dayKey(antesDaViradaSp, "America/Sao_Paulo")).toBe("2025-12-31");
    expect(dayKey(antesDaViradaSp, "UTC")).toBe("2026-01-01");

    // 2026-01-01 03:00 UTC = 2026-01-01 00:00 em São Paulo (já virou)
    const depoisDaViradaSp = new Date("2026-01-01T03:00:00Z");
    expect(dayKey(depoisDaViradaSp, "America/Sao_Paulo")).toBe("2026-01-01");
  });
});
