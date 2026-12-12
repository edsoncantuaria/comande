import { useState } from "react";
import { BrandMark } from "../../components/Brand";
import { Button } from "../../ui/Button";
import { IconArrowRight, IconPlus } from "../../ui/Icons";
import { PriceTag } from "../../ui/PriceTag";

type DemoStep = "idle" | "mounted" | "novo" | "preparando" | "pronto";

const STATUS_META: Record<
  Exclude<DemoStep, "idle" | "mounted">,
  { label: string; bg: string; color: string; nextLabel: string }
> = {
  novo: {
    label: "Recebido",
    bg: "var(--teal)",
    color: "var(--surface)",
    nextLabel: "Começar preparo",
  },
  preparando: {
    label: "Preparando",
    bg: "var(--butter)",
    color: "var(--ink)",
    nextLabel: "Marcar pronto",
  },
  pronto: {
    label: "Preparado",
    bg: "var(--tangerine)",
    color: "var(--ink-deep)",
    nextLabel: "Voltar ao início",
  },
};

export function LandingDemo() {
  const [step, setStep] = useState<DemoStep>("idle");
  const mounted = step !== "idle";
  const sent = step === "novo" || step === "preparando" || step === "pronto";

  function advanceKds() {
    if (step === "novo") setStep("preparando");
    else if (step === "preparando") setStep("pronto");
    else setStep("idle");
  }

  return (
    <section id="demo" className="landing-section" data-reveal="">
      <div className="wrap">
        <span className="pill-kicker pill-kicker--teal">Demonstração</span>
        <h2 className="section-title">Veja o pedido acontecer</h2>
        <p className="section-sub">
          Toque nos botões. O cliente monta o pedido e a cozinha recebe — aqui mesmo, sem dado
          inventado.
        </p>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Celular do cliente */}
          <div className="plate overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[var(--surface-tint)] border-b border-[var(--border-soft)]">
              <div className="flex items-center gap-2.5">
                <BrandMark size={30} />
                <div>
                  <p className="font-extrabold text-sm text-[var(--ink)]">Cantina do Largo</p>
                  <p className="text-xs text-[var(--ink-muted)]">Mesa 04</p>
                </div>
              </div>
              <span className="text-xs font-extrabold text-[var(--ink-muted)]">
                Celular do cliente
              </span>
            </div>

            <div className="p-5 grid gap-3">
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--bg-tile)]">
                <div>
                  <p className="font-display font-extrabold text-[var(--ink)]">Pão com picanha</p>
                  <p className="text-xs text-[var(--ink-muted)]">Pão francês, queijo prato</p>
                </div>
                <PriceTag cents={3290} className="text-lg" />
              </div>

              <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--bg-tile)]">
                <div>
                  <p className="font-display font-extrabold text-[var(--ink)]">Suco do dia</p>
                  <p className="text-xs text-[var(--ink-muted)]">500 ml</p>
                </div>
                <PriceTag cents={1300} className="text-lg" />
              </div>

              {mounted && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[var(--butter-soft)] text-sm font-extrabold text-[var(--ink)]"
                >
                  <span>2 itens prontos na sacola</span>
                  <PriceTag cents={4590} />
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-2">
                <Button variant="teal" size="sm" onClick={() => setStep("mounted")}>
                  <IconPlus size={16} />
                  Montar pedido
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!mounted}
                  onClick={() => setStep("novo")}
                >
                  Enviar pedido
                  <IconArrowRight size={16} />
                </Button>
              </div>
            </div>
          </div>

          {/* Tela da cozinha */}
          <div
            className="rounded-[24px_10px_12px_10px] overflow-hidden border border-[var(--night-border)]"
            style={{
              backgroundColor: "var(--night-bg)",
              backgroundImage: "var(--pattern-noite)",
              backgroundSize: "64px 64px",
              color: "var(--night-ink)",
            }}
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-[var(--night-surface)] border-b border-[var(--night-border)]">
              <span className="font-display font-extrabold text-base">Cozinha</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--night-ok)]">
                <span
                  style={{ width: 8, height: 8, borderRadius: "50%", background: "#46e0d0" }}
                  aria-hidden="true"
                />
                Ao vivo
              </span>
            </div>

            <div className="p-6 min-h-[230px] grid place-items-center" aria-live="polite">
              {!sent ? (
                <p className="text-sm font-bold text-[var(--night-muted)]">
                  Aguardando pedido da Mesa 04.
                </p>
              ) : (
                <div className="w-full max-w-sm rounded-2xl bg-[var(--night-surface)] border border-[var(--night-border)] p-4 order-enter">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <p className="font-display text-2xl font-black">Mesa 04</p>
                      <p className="text-xs text-[var(--night-muted)] is-popping">#023 · agora</p>
                    </div>
                    <span
                      className="px-3 py-1 rounded-full text-xs font-extrabold"
                      style={{
                        background: STATUS_META[step].bg,
                        color: STATUS_META[step].color,
                      }}
                    >
                      {STATUS_META[step].label}
                    </span>
                  </div>
                  <div className="grid gap-1 text-sm font-bold mb-4">
                    <span>
                      <strong className="text-[var(--butter)]">1x</strong> Pão com picanha
                    </span>
                    <span>
                      <strong className="text-[var(--butter)]">1x</strong> Suco do dia
                    </span>
                  </div>
                  <Button variant="butter" size="sm" fullWidth onClick={advanceKds}>
                    {STATUS_META[step].nextLabel}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
