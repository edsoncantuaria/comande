import { useState } from "react";
import { Link } from "react-router-dom";
import { Brand } from "../../components/Brand";
import { useReducedMotion } from "../../lib/motion";
import { IconArrowRight, IconPlus } from "../../ui/Icons";

const FAQ_ITEMS = [
  {
    q: "O cliente precisa instalar aplicativo?",
    a: "Não. O cardápio abre direto no navegador do celular assim que ele lê o QR da mesa.",
  },
  {
    q: "Funciona sem internet?",
    a: "Não. O cliente e a cozinha precisam de conexão para sincronizar os pedidos ao vivo. Se a conexão cair, a cozinha avisa e reconecta sozinha.",
  },
  {
    q: "O Comandê cobra ou recebe pagamento?",
    a: "Não. Ele organiza os pedidos da mesa até a cozinha. A conta continua sendo fechada no seu caixa ou maquininha.",
  },
  {
    q: "Dá para usar no balcão e na retirada?",
    a: "Sim. Você pode criar uma mesa chamada Balcão ou Retirada e colar o QR no caixa.",
  },
] as const;

function HangingSign({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  const [flipping, setFlipping] = useState(false);
  const reduced = useReducedMotion();

  function toggle() {
    if (!reduced) {
      setFlipping(false);
      requestAnimationFrame(() => setFlipping(true));
    }
    setOpen((prev) => !prev);
  }

  return (
    <button type="button" className="hanging-sign" aria-expanded={open} onClick={toggle}>
      <svg width="56" height="16" viewBox="0 0 56 16" fill="none" aria-hidden="true">
        <path d="M8 16L28 2L48 16" stroke="#0B6166" strokeWidth="2" />
        <circle cx="28" cy="3" r="2.5" fill="#06383B" />
      </svg>
      <span
        className={`hanging-sign__card ${flipping ? "is-flipping" : ""}`}
        onAnimationEnd={() => setFlipping(false)}
      >
        <span className="hanging-sign__row">
          <strong className="font-display text-base sm:text-lg text-[var(--ink)]">
            {question}
          </strong>
          <span className="px-3 py-1 rounded-full bg-[var(--butter)] text-[var(--ink)] text-xs font-extrabold shrink-0">
            {open ? "Voltar" : "Virar placa"}
          </span>
        </span>
        {open && <span className="block hanging-sign__answer">{answer}</span>}
      </span>
    </button>
  );
}

export function LandingPlansFaq() {
  return (
    <>
      {/* Planos */}
      <section id="planos" className="landing-section landing-section--alt" data-reveal="">
        <div className="wrap">
          <h2 className="section-title">Planos</h2>
          <p className="section-sub">
            O Comandê pode ser usado como projeto sob medida ou implantado para a sua operação. O
            valor depende do tamanho da casa e do que precisa ser adaptado — sem preço inventado
            aqui.
          </p>

          <div className="plans-grid">
            <article className="stall-card">
              <div className="stall-awning stall-awning--teal" aria-hidden="true" />
              <div className="p-6">
                <h3 className="font-display text-2xl mb-2">Piloto</h3>
                <p className="text-sm text-[var(--ink-muted)] mb-6">
                  Colocar para rodar em uma casa, com cardápio, mesas e cozinha ao vivo.
                </p>
                <a
                  href="https://edsondev.com.br"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn--teal"
                >
                  Falar com o Edson
                  <IconArrowRight size={16} />
                </a>
              </div>
            </article>

            {/* Destaque 2 da landing com contorno escuro + sombra chapada */}
            <article className="plate plate--accent overflow-hidden">
              <div className="stall-awning stall-awning--tangerine" aria-hidden="true" />
              <div className="p-7">
                <h3 className="font-display text-2xl mb-2">Sob medida</h3>
                <p className="text-sm text-[var(--ink-muted)] mb-6">
                  Ajustes de fluxo, identidade visual e implantação dedicada para a sua operação.
                </p>
                <a
                  href="https://edsondev.com.br"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn--primary"
                >
                  Pedir orçamento
                  <IconArrowRight size={16} />
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Perguntas frequentes — placas penduradas */}
      <section id="faq" className="landing-section" data-reveal="">
        <div className="wrap">
          <h2 className="section-title">Perguntas frequentes</h2>
          <div className="faq-grid mt-6">
            {FAQ_ITEMS.map((item) => (
              <HangingSign key={item.q} question={item.q} answer={item.a} />
            ))}
          </div>
        </div>
      </section>

      {/* CTA final */}
      <section className="pb-14" data-reveal="">
        <div className="wrap">
          <div className="landing-cta-box">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl text-white mb-1">
                Pronto para tirar o pedido do papel?
              </h2>
              <p className="text-sm text-[var(--teal-soft)]">
                Crie uma conta de teste ou fale comigo para implantar na sua casa.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/criar-conta" className="btn btn--primary">
                <IconPlus size={16} />
                Criar conta
              </Link>
              <a
                href="https://edsondev.com.br"
                target="_blank"
                rel="noreferrer"
                className="btn btn--butter"
              >
                Falar com o Edson
                <IconArrowRight size={16} />
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="tile-band" aria-hidden="true" />
      <footer className="landing-footer">
        <div className="wrap flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Brand size={28} showWordmark={false} />
            <span className="text-sm font-bold text-[var(--ink-muted)]">
              Comandê · feito para quem serve de verdade.
            </span>
          </div>
          <nav className="flex flex-wrap items-center gap-5 text-sm font-extrabold text-[var(--ink)]">
            <Link to="/entrar">Entrar</Link>
            <a href="https://edsondev.com.br" target="_blank" rel="noreferrer">
              Edson Cantuaria
            </a>
            <a href="https://github.com/edson-cantuaria/comande" target="_blank" rel="noreferrer">
              Licença (MIT)
            </a>
          </nav>
        </div>
      </footer>
    </>
  );
}
