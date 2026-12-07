import { Link } from "react-router-dom";
import { useCountUp, useReducedMotion } from "../../lib/motion";
import { IconArrowRight, IconCheck, IconPlus } from "../../ui/Icons";
import { PriceTag } from "../../ui/PriceTag";

const PROOF_ITEMS = [
  { target: 8, label: "telas de operação (do QR à cozinha)" },
  { target: 73, label: "testes automatizados (domínio + API)" },
  { target: 26, label: "cenários ponta a ponta com acessibilidade" },
] as const;

function ProofCounter({ target, label }: { target: number; label: string }) {
  const value = useCountUp(target);
  return (
    <div className="proof-card">
      <span className="proof-card__num tabular-nums">{value}</span>
      <span className="text-sm font-bold text-[var(--ink)]">{label}</span>
    </div>
  );
}

export function LandingHero() {
  const reduced = useReducedMotion();
  const animated = !reduced;

  return (
    <>
      <section className="landing-hero">
        <div className="wrap landing-hero__grid">
          <div>
            <span className="pill-kicker pill-kicker--butter">A comanda de papel, sem o papel</span>
            <h1 className="landing-hero__title">O pedido sai da mesa e chega na cozinha.</h1>
            <p className="landing-hero__lead">
              O Comandê é o cardápio digital para lanchonetes, padarias e restaurantes pequenos. O
              cliente lê o QR, pede pelo celular e acompanha o status. A cozinha vê na hora.
            </p>
            <div className="landing-hero__ctas">
              <Link to="/criar-conta" className="btn btn--primary btn--lg">
                <IconPlus size={18} />
                Criar minha conta
              </Link>
              <a href="#demo" className="btn btn--teal btn--lg">
                Ver o fluxo
                <IconArrowRight size={18} />
              </a>
            </div>
            <p className="landing-hero__note">
              <IconCheck size={16} />
              <span>Sem app para instalar. Sem taxa por pedido. Feito para operação pequena.</span>
            </p>
          </div>

          {/* Assinatura animada do hero: bilhete sai da mesa e chega na cozinha */}
          <div
            className={`hero-stage ${animated ? "signature-on" : ""}`}
            data-signature="ticket"
            data-animated={animated ? "true" : "false"}
          >
            <div className="hero-stage__head">
              <span>Balcão · Cantina do Largo</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#051619] text-[#46e0d0] text-xs font-extrabold">
                <span
                  className={animated ? "pulse-dot" : ""}
                  style={{ width: 7, height: 7, borderRadius: "50%", background: "#46e0d0" }}
                  aria-hidden="true"
                />
                Ao vivo
              </span>
            </div>

            <div className="hero-stage__body">
              <div className="hero-stage__arc" aria-hidden="true">
                <div className="hero-stage__arc-line" />
                <div className="hero-stage__arc-dot signature-dot" />
              </div>

              <div className="hero-stage__cols">
                <div className="hero-stage__ticket signature-ticket">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-display text-xl font-black text-[var(--ink)]">#023</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--butter)] text-xs font-extrabold text-[var(--ink)]">
                      Mesa 04
                    </span>
                  </div>
                  <div className="grid gap-1.5 text-sm font-bold text-[var(--ink)] pb-3 border-b border-dashed border-[var(--border-soft)]">
                    <span>1x Pão com picanha</span>
                    <span>1x Suco do dia</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-3">
                    <span className="text-xs font-extrabold text-[var(--ink-muted)]">Total</span>
                    <PriceTag cents={4590} className="text-lg" />
                  </div>
                </div>

                <div className="hero-stage__kds">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--night-muted)] mb-1">
                    <span className="font-bold">Cozinha</span>
                    <span className="text-[var(--night-ok)] font-extrabold">Ao vivo</span>
                  </div>
                  <p className="font-display text-xl font-black text-[var(--night-ink)]">Mesa 04</p>
                  <p className="text-xs text-[var(--night-muted)] mb-2">#023 · agora</p>
                  <div className="grid gap-1 text-xs font-bold mb-3">
                    <span>
                      <strong className="text-[var(--butter)]">1x</strong> Pão com picanha
                    </span>
                    <span>
                      <strong className="text-[var(--butter)]">1x</strong> Suco do dia
                    </span>
                  </div>
                  <span className="inline-block px-3 py-1 rounded-full bg-[var(--tangerine)] text-[var(--ink)] text-xs font-extrabold">
                    Novo
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="proof-band" aria-label="Números medidos do projeto">
        <div className="wrap">
          <div className="proof-grid">
            {PROOF_ITEMS.map((item) => (
              <ProofCounter key={item.label} target={item.target} label={item.label} />
            ))}
          </div>
          <p className="text-xs text-[var(--teal-soft)] mt-3">
            Números medidos neste repositório (contagem de testes e telas).
          </p>
        </div>
      </section>
      <div className="tile-band" aria-hidden="true" />
    </>
  );
}
