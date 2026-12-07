import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { IconAlert, IconCheck } from "../ui/Icons";

type ToastKind = "success" | "error" | "info";
interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}
interface ToastCtx {
  show: (message: string, kind?: ToastKind) => void;
}

const Ctx = createContext<ToastCtx | null>(null);
let seq = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((message: string, kind: ToastKind = "info") => {
    const id = seq++;
    setToasts((prev) => [...prev, { id, kind, message }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3800);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div role="region" aria-live="polite" aria-label="Notificações" className="toast-stack">
        {toasts.map((t) => {
          const cls =
            t.kind === "error"
              ? "toast toast--error"
              : t.kind === "success"
                ? "toast toast--ok"
                : "toast toast--info";
          return (
            <div key={t.id} className={cls} role="status">
              {t.kind === "error" ? <IconAlert size={18} /> : <IconCheck size={18} />}
              <span>{t.message}</span>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useToast fora do ToastProvider");
  return ctx;
}
