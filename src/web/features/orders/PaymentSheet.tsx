import { FormEvent, useCallback, useEffect, useState } from "react";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { api, ApiError } from "../../lib/api";
import { formatBRL, formatDailyNumber, todayKey } from "../../lib/format";
import { Button } from "../../ui/Button";
import {
  parseBRLToCents,
  type Order,
  type OrderPayment,
  type PaymentMethod,
  type PaymentSummary,
  type ReceiptData,
} from "./order-types";
import { PaymentForm, type PaymentMode } from "./PaymentForm";
import { PaymentList } from "./PaymentList";
import { PaymentSummaryCard } from "./PaymentSummaryCard";
import { ReceiptModal } from "./ReceiptModal";

interface PaymentSheetProps {
  order: Order | null;
  onClose: () => void;
  onUpdated: (order?: Order) => void;
}

export function PaymentSheet({ order, onClose, onUpdated }: PaymentSheetProps) {
  const { show } = useToast();
  const [payments, setPayments] = useState<OrderPayment[]>([]);
  const [summary, setSummary] = useState<PaymentSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyPaymentId, setBusyPaymentId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<PaymentMode>("integral");
  const [method, setMethod] = useState<PaymentMethod>("pix");
  const [amountInput, setAmountInput] = useState("");
  const [installments, setInstallments] = useState(2);
  const [firstDueDate, setFirstDueDate] = useState(() => todayKey());

  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [reverseTarget, setReverseTarget] = useState<OrderPayment | null>(null);

  const loadPayments = useCallback(async (orderId: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ payments: OrderPayment[]; paymentSummary: PaymentSummary }>(
        `/api/orders/${orderId}/payments`,
      );
      setPayments(data.payments);
      setSummary(data.paymentSummary);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar pagamentos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!order) return;
    setMode("integral");
    setMethod("pix");
    setAmountInput("");
    setInstallments(2);
    setFirstDueDate(todayKey());
    setReceipt(null);
    setReverseTarget(null);
    setSummary(
      order.paymentSummary ?? {
        totalCents: order.totalCents,
        paidCents: 0,
        remainingCents: order.totalCents,
        status: "pendente",
      },
    );
    setPayments(order.payments ?? []);
    void loadPayments(order.id);
  }, [order, loadPayments]);

  const effectiveSummary = summary ?? {
    totalCents: order?.totalCents ?? 0,
    paidCents: 0,
    remainingCents: order?.totalCents ?? 0,
    status: "pendente" as const,
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!order) return;
    setError(null);
    const payload: Record<string, unknown> = { method, mode };
    if (mode === "valor") {
      const cents = parseBRLToCents(amountInput);
      if (cents <= 0) {
        setError("Informe um valor maior que zero.");
        return;
      }
      payload.amountCents = cents;
    } else if (mode === "parcelado") {
      payload.installments = installments;
      payload.firstDueDate = firstDueDate;
    }
    setSubmitting(true);
    try {
      const res = await api<{
        payments: OrderPayment[];
        paymentSummary: PaymentSummary;
        order?: Order;
      }>(`/api/orders/${order.id}/payments`, { method: "POST", body: JSON.stringify(payload) });
      setPayments(res.payments);
      setSummary(res.paymentSummary);
      setAmountInput("");
      show("Pagamento registrado.", "success");
      onUpdated(res.order);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível registrar o pagamento.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSettle(payment: OrderPayment) {
    if (!order) return;
    setBusyPaymentId(payment.id);
    setError(null);
    try {
      const res = await api<{
        payments: OrderPayment[];
        paymentSummary: PaymentSummary;
        order?: Order;
      }>(`/api/orders/${order.id}/payments/${payment.id}/baixar`, { method: "POST", body: "{}" });
      setPayments(res.payments);
      setSummary(res.paymentSummary);
      show("Baixa registrada.", "success");
      onUpdated(res.order);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível dar baixa.");
    } finally {
      setBusyPaymentId(null);
    }
  }

  async function confirmReverse() {
    if (!order || !reverseTarget) return;
    setBusyPaymentId(reverseTarget.id);
    setError(null);
    try {
      const res = await api<{
        payments: OrderPayment[];
        paymentSummary: PaymentSummary;
        order?: Order;
      }>(`/api/orders/${order.id}/payments/${reverseTarget.id}/estornar`, {
        method: "POST",
        body: "{}",
      });
      setPayments(res.payments);
      setSummary(res.paymentSummary);
      setReverseTarget(null);
      show("Pagamento estornado.", "success");
      onUpdated(res.order);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível estornar.");
    } finally {
      setBusyPaymentId(null);
    }
  }

  async function openReceipt(payment: OrderPayment) {
    if (!order) return;
    setError(null);
    try {
      const res = await api<{ receipt: ReceiptData }>(
        `/api/orders/${order.id}/payments/${payment.id}/recibo`,
      );
      setReceipt(res.receipt);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível abrir o recibo.");
    }
  }

  const title = order
    ? `Receber · ${formatDailyNumber(order.dailyNumber)}${order.tableName ? ` · ${order.tableName}` : ""}`
    : "Receber pagamento";

  return (
    <>
      <Modal open={Boolean(order)} title={title} role="dialog" onClose={onClose}>
        {order && (
          <div className="grid gap-5">
            <PaymentSummaryCard summary={effectiveSummary} />

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[var(--guava-soft)] text-[var(--guava-deep)] font-bold text-sm"
              >
                {error}
              </div>
            )}

            {effectiveSummary.remainingCents > 0 && order.status !== "cancelado" && (
              <PaymentForm
                remainingCents={effectiveSummary.remainingCents}
                mode={mode}
                method={method}
                amountInput={amountInput}
                installments={installments}
                firstDueDate={firstDueDate}
                submitting={submitting}
                onModeChange={setMode}
                onMethodChange={setMethod}
                onAmountChange={setAmountInput}
                onInstallmentsChange={setInstallments}
                onFirstDueDateChange={setFirstDueDate}
                onSubmit={(e) => void handleSubmit(e)}
              />
            )}

            <PaymentList
              payments={payments}
              loading={loading}
              busyPaymentId={busyPaymentId}
              onSettle={(p) => void handleSettle(p)}
              onReceipt={(p) => void openReceipt(p)}
              onReverse={setReverseTarget}
            />
          </div>
        )}
      </Modal>

      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />

      <Modal
        open={Boolean(reverseTarget)}
        title="Estornar pagamento"
        tone="danger"
        onClose={() => setReverseTarget(null)}
        actions={
          <>
            <Button variant="ghost" onClick={() => setReverseTarget(null)}>
              Voltar
            </Button>
            <Button
              variant="danger"
              loading={busyPaymentId === reverseTarget?.id}
              onClick={() => void confirmReverse()}
            >
              Confirmar estorno
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--ink-muted)]">
          O registro <strong className="text-[var(--ink)]">{reverseTarget?.receiptCode}</strong> (
          {reverseTarget ? formatBRL(reverseTarget.amountCents) : ""}) será marcado como estornado e
          o valor voltará para o saldo a receber do pedido.
        </p>
      </Modal>
    </>
  );
}
