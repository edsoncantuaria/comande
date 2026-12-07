import { useEffect, useId, useRef } from "react";
import { IconClose } from "../ui/Icons";

interface ModalProps {
  open: boolean;
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  onClose: () => void;
  tone?: "default" | "danger";
  role?: "dialog" | "alertdialog";
}

export function Modal({
  open,
  title,
  children,
  actions,
  onClose,
  tone = "default",
  role = "alertdialog",
}: ModalProps) {
  const titleId = useId();
  const bodyId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = panel.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      (focusables[0] ?? panel).focus();
    }, 0);

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key === "Tab") {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = Array.from(
          panel.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => !el.hasAttribute("disabled"));
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="modal-panel"
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
      >
        <div className="modal-header">
          <h2
            id={titleId}
            className="font-display text-xl m-0"
            style={tone === "danger" ? { color: "var(--guava-deep)" } : undefined}
          >
            {title}
          </h2>
          <button type="button" onClick={onClose} className="btn btn--icon" aria-label="Fechar">
            <IconClose size={18} />
          </button>
        </div>
        <div id={bodyId} className="modal-body">
          {children}
          {actions ? (
            <div className="flex flex-wrap justify-end gap-2.5 mt-6 pt-4 border-t border-dashed border-[var(--border-soft)]">
              {actions}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
