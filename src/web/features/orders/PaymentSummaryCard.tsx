import { formatBRL } from "../../lib/format";
import type { PaymentSummary } from "./order-types";

interface PaymentSummaryCardProps {
  summary: PaymentSummary;
}

export function PaymentSummaryCard({ summary }: PaymentSummaryCardProps) {
  const paidPct =
    summary.totalCents > 0
      ? Math.min(100, Math.round((summary.paidCents / summary.totalCents) * 100))
      : 100;

  return (
    <div className="p-4 rounded-2xl bg-[var(--bg-tile)] border border-[var(--border-soft)] grid gap-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-xs font-bold text-[var(--ink-muted)]">Total</p>
          <p className="font-display text-lg font-black tabular-nums">
            {formatBRL(summary.totalCents)}
          </p>
        </div>
        <div>
          <p className="text-xs font-bold text-[var(--ink-muted)]">Pago</p>
          <p className="font-display text-lg font-black tabular-nums text-[var(--teal-deep)]">
            {formatBRL(summary.paidCents)}
          </p>
        </div>
        <div>
          <p className="text-xs font-bold text-[var(--ink-muted)]">Resto</p>
          <p className="font-display text-lg font-black tabular-nums">
            {formatBRL(summary.remainingCents)}
          </p>
        </div>
      </div>
      <div
        role="progressbar"
        aria-valuenow={paidPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progresso do pagamento"
        className="h-2.5 rounded-full bg-[var(--bg-tile-alt)] overflow-hidden"
      >
        <div
          className="h-full rounded-full bg-[var(--teal)] transition-all duration-300"
          style={{ width: `${paidPct}%` }}
        />
      </div>
    </div>
  );
}
