import { Modal } from "../../components/Modal";
import { formatBRL, formatDailyNumber } from "../../lib/format";
import { Button } from "../../ui/Button";
import { IconPrinter } from "../../ui/Icons";
import { formatDateBR, PAYMENT_METHOD_LABELS, type ReceiptData } from "./order-types";

interface ReceiptModalProps {
  receipt: ReceiptData | null;
  onClose: () => void;
}

function formatDateTimeBR(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function receiptStatusLabel(status: ReceiptData["status"]): string {
  if (status === "pago") return "Pago";
  if (status === "pendente") return "A vencer";
  return "Estornado";
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  function handlePrint() {
    document.body.classList.add("printing-receipt");
    const cleanup = () => {
      document.body.classList.remove("printing-receipt");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    window.setTimeout(cleanup, 1000);
  }

  return (
    <Modal
      open={Boolean(receipt)}
      title={receipt ? `Recibo ${receipt.receiptCode}` : "Recibo"}
      role="dialog"
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
          <Button variant="teal" onClick={handlePrint}>
            <IconPrinter size={16} />
            Imprimir
          </Button>
        </>
      }
    >
      {receipt && (
        <div className="receipt-print-area grid gap-4 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-dashed border-[var(--border-soft)]">
            <div>
              <p className="font-display text-xl font-extrabold text-[var(--ink)]">
                {receipt.establishment.name}
              </p>
              {receipt.establishment.city && (
                <p className="text-xs text-[var(--ink-muted)]">{receipt.establishment.city}</p>
              )}
            </div>
            <span
              className={`tag-tile ${
                receipt.status === "pago"
                  ? "tag-tile--teal"
                  : receipt.status === "pendente"
                    ? "tag-tile--butter"
                    : "tag-tile--guava"
              }`}
            >
              {receiptStatusLabel(receipt.status)}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
            <div>
              <dt className="text-xs font-bold text-[var(--ink-muted)]">Código</dt>
              <dd className="font-extrabold tabular-nums text-[var(--ink)]">
                {receipt.receiptCode}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[var(--ink-muted)]">Pedido</dt>
              <dd className="font-extrabold tabular-nums text-[var(--ink)]">
                {formatDailyNumber(receipt.order.dailyNumber)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[var(--ink-muted)]">Cliente / Mesa</dt>
              <dd className="font-bold text-[var(--ink)]">
                {receipt.order.tableName || receipt.order.customerName || "Balcão"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[var(--ink-muted)]">Método</dt>
              <dd className="font-bold text-[var(--ink)]">
                {PAYMENT_METHOD_LABELS[receipt.method]}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[var(--ink-muted)]">Valor</dt>
              <dd className="font-display text-lg font-black tabular-nums text-[var(--ink)]">
                {formatBRL(receipt.amountCents)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[var(--ink-muted)]">Data / hora</dt>
              <dd className="font-bold tabular-nums text-[var(--ink)]">
                {formatDateTimeBR(receipt.paidAt ?? receipt.createdAt)}
              </dd>
            </div>
            {receipt.installmentNumber !== null && receipt.installmentsTotal !== null && (
              <div>
                <dt className="text-xs font-bold text-[var(--ink-muted)]">Parcela</dt>
                <dd className="font-bold tabular-nums text-[var(--ink)]">
                  {receipt.installmentNumber}/{receipt.installmentsTotal}
                </dd>
              </div>
            )}
            {receipt.dueDate && (
              <div>
                <dt className="text-xs font-bold text-[var(--ink-muted)]">Vencimento</dt>
                <dd className="font-bold tabular-nums text-[var(--ink)]">
                  {formatDateBR(receipt.dueDate)}
                </dd>
              </div>
            )}
          </dl>

          <div className="p-3.5 rounded-xl bg-[var(--bg-tile)] border border-[var(--border-soft)] grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-[11px] font-bold text-[var(--ink-muted)]">Total</p>
              <p className="font-extrabold tabular-nums">{formatBRL(receipt.order.totalCents)}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold text-[var(--ink-muted)]">Pago</p>
              <p className="font-extrabold tabular-nums text-[var(--teal-deep)]">
                {formatBRL(receipt.order.paidCents)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold text-[var(--ink-muted)]">Resto</p>
              <p className="font-extrabold tabular-nums">
                {formatBRL(receipt.order.remainingCents)}
              </p>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
