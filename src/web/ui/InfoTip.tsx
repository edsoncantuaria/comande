import { useEffect, useId, useRef, useState } from "react";

interface InfoTipProps {
  label: string;
  text: string;
}

export function InfoTip({ label, text }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span ref={wrapRef} className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={() => setOpen((v) => !v)}
        className="w-6 h-6 rounded-full inline-grid place-items-center text-xs font-extrabold border border-[var(--teal)] text-[var(--teal-deep)] bg-[var(--surface-tint)] hover:bg-[var(--butter)] cursor-pointer"
      >
        i
      </button>
      {open && (
        <span
          id={tipId}
          role="tooltip"
          className="absolute left-0 top-full mt-2 z-30 w-64 max-w-[80vw] p-3 rounded-xl bg-[var(--ink)] text-white text-xs font-semibold leading-snug shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
}
