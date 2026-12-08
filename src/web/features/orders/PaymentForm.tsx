import { FormEvent, useMemo } from "react";
import { formatBRL } from "../../lib/format";
import { Button } from "../../ui/Button";
import { Field, Input } from "../../ui/Field";
import { InfoTip } from "../../ui/InfoTip";
import {
  formatDateBR,
  PAYMENT_METHOD_LABELS,
  previewInstallments,
  type PaymentMethod,
} from "./order-types";

export type PaymentMode = "integral" | "metade" | "valor" | "parcelado";

const MODES: Array<{ value: PaymentMode; label: string }> = [
  { value: "integral", label: "Integral" },
  { value: "metade", label: "Metade" },
  { value: "valor", label: "Valor livre" },
  { value: "parcelado", label: "Parcelado" },
];

const METHODS: PaymentMethod[] = ["pix", "dinheiro", "cartao_debito", "cartao_credito"];

interface PaymentFormProps {
  remainingCents: number;
  mode: PaymentMode;
  method: PaymentMethod;
  amountInput: string;
  installments: number;
  firstDueDate: string;
  submitting: boolean;
  onModeChange: (m: PaymentMode) => void;
  onMethodChange: (m: PaymentMethod) => void;
  onAmountChange: (v: string) => void;
  onInstallmentsChange: (n: number) => void;
  onFirstDueDateChange: (d: string) => void;
  onSubmit: (e: FormEvent) => void;
}

export function PaymentForm({
  remainingCents,
  mode,
  method,
  amountInput,
  installments,
  firstDueDate,
  submitting,
  onModeChange,
  onMethodChange,
  onAmountChange,
  onInstallmentsChange,
  onFirstDueDateChange,
  onSubmit,
}: PaymentFormProps) {
  const planPreview = useMemo(
    () =>
      mode === "parcelado" ? previewInstallments(remainingCents, installments, firstDueDate) : [],
    [mode, remainingCents, installments, firstDueDate],
  );

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div className="grid gap-2">
        <span className="field__label">Forma de cobrança</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              aria-pressed={mode === m.value}
              onClick={() => onModeChange(m.value)}
              className={`btn btn--sm ${mode === m.value ? "btn--butter" : "btn--ghost"}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-2">
        <span className="field__label">Método</span>
        <div className="grid grid-cols-2 gap-2">
          {METHODS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={method === m}
              onClick={() => onMethodChange(m)}
              className={`btn btn--sm ${method === m ? "btn--teal" : "btn--ghost"}`}
            >
              {PAYMENT_METHOD_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      {mode === "valor" && (
        <Field id="pay-amount" label="Valor a receber (R$)">
          <Input
            id="pay-amount"
            inputMode="decimal"
            value={amountInput}
            onChange={(e) => onAmountChange(e.target.value)}
            placeholder={(remainingCents / 100).toFixed(2).replace(".", ",")}
            required
          />
        </Field>
      )}

      {mode === "parcelado" && (
        <div className="grid gap-3 p-3.5 rounded-xl bg-[var(--surface-tint)] border border-[var(--border-soft)]">
          <div className="flex items-center gap-2">
            <span className="text-sm font-extrabold text-[var(--ink)]">Parcelamento</span>
            <InfoTip
              label="Como funciona o parcelamento"
              text="A 1ª parcela é registrada como paga na hora e as demais ficam a vencer."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field id="pay-installments" label="Parcelas (2–12)">
              <Input
                id="pay-installments"
                type="number"
                min={2}
                max={12}
                value={installments}
                onChange={(e) =>
                  onInstallmentsChange(Math.min(12, Math.max(2, Number(e.target.value) || 2)))
                }
              />
            </Field>
            <Field id="pay-due" label="1º vencimento">
              <Input
                id="pay-due"
                type="date"
                value={firstDueDate}
                onChange={(e) => onFirstDueDateChange(e.target.value)}
                required
              />
            </Field>
          </div>
          {planPreview.length > 0 && (
            <ul className="grid gap-1 text-xs font-bold text-[var(--ink)]">
              {planPreview.map((p) => (
                <li
                  key={p.number}
                  className="flex items-center justify-between py-1 border-b border-dashed border-[var(--border-soft)] last:border-b-0"
                >
                  <span>
                    Parcela {p.number}/{p.total} · {formatDateBR(p.dueDate)}
                    {p.number === 1 ? " (paga agora)" : ""}
                  </span>
                  <span className="tabular-nums">{formatBRL(p.amountCents)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Button type="submit" fullWidth loading={submitting}>
        Registrar pagamento
      </Button>
    </form>
  );
}
