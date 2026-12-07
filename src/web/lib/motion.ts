import { useEffect, useState } from "react";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

export function useReveal(selector = "[data-reveal]"): void {
  const reduced = useReducedMotion();

  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
    if (nodes.length === 0) return;

    if (reduced || typeof IntersectionObserver === "undefined") {
      nodes.forEach((el) => el.setAttribute("data-reveal", "visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-reveal", "visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -24px 0px" },
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [reduced, selector]);
}

export function useCountUp(target: number, durationMs = 520): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState<number>(() => (reduced ? target : 0));

  useEffect(() => {
    if (reduced || target <= 0) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs, reduced]);

  return value;
}

export function withViewTransition(update: () => void, reduced: boolean): void {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => unknown;
  };
  if (!reduced && typeof doc.startViewTransition === "function") {
    doc.startViewTransition(update);
  } else {
    update();
  }
}

export function flyPlateToBag(
  originEl: HTMLElement | null,
  targetEl: HTMLElement | null,
  reduced: boolean,
  onArrive: () => void,
): void {
  if (reduced || !originEl || !targetEl) {
    onArrive();
    return;
  }

  const start = originEl.getBoundingClientRect();
  const target = targetEl.getBoundingClientRect();
  if (target.width === 0 || target.height === 0) {
    onArrive();
    return;
  }

  const sx = start.left + start.width / 2 - 18;
  const sy = start.top + start.height / 2 - 18;
  const ex = target.left + target.width / 2 - 18;
  const ey = target.top + target.height / 2 - 18;

  const plate = document.createElement("div");
  plate.className = "flying-plate";
  plate.setAttribute("aria-hidden", "true");
  plate.innerHTML =
    '<svg viewBox="0 0 36 36" width="36" height="36" fill="none">' +
    '<circle cx="18" cy="18" r="15" fill="#FFD659" stroke="#06383B" stroke-width="2.5"/>' +
    '<circle cx="18" cy="18" r="9" fill="#FF7A1A" stroke="#06383B" stroke-width="2"/>' +
    '<circle cx="18" cy="18" r="3.5" fill="#FFFFFF"/></svg>';
  document.body.appendChild(plate);

  const duration = 400;
  const arcHeight = Math.min(120, Math.max(54, Math.abs(ey - sy) * 0.3 + 44));
  const t0 = performance.now();

  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / duration);
    const ease = 1 - Math.pow(1 - p, 2.2);
    const x = sx + (ex - sx) * ease;
    const y = sy + (ey - sy) * ease - Math.sin(p * Math.PI) * arcHeight;
    const scale = 1 - 0.35 * p;
    const rot = p * 180;
    plate.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotate(${rot}deg)`;
    plate.style.opacity = p > 0.85 ? String(1 - (p - 0.85) / 0.15) : "1";

    if (p < 1) {
      requestAnimationFrame(step);
    } else {
      plate.remove();
      onArrive();
    }
  };
  requestAnimationFrame(step);
}
