import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Brand, BrandMark } from "../components/Brand";
import { formatBRL } from "../lib/format";

type DemoStatus = "novo" | "preparando" | "pronto";

const DEMO_ITEMS = [
  { name: "Pão com picanha", detail: "Pão francês, queijo prato", price: 3290 },
  { name: "Suco do dia", detail: "500 ml", price: 1300 },
];

const REAL_NUMBERS = [
  { value: 8, suffix: "", label: "telas de operação (do QR à cozinha)" },
  { value: 73, suffix: "", label: "testes automatizados (domínio + API)" },
  { value: 21, suffix: "", label: "cenários ponta a ponta com acessibilidade" },
];

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

function useReveal() {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const items = Array.from(el.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (reduced) {
      items.forEach((i) => i.classList.add("is-revealed"));
      return;
    }
    el.classList.add("reveal-ready");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).classList.add("is-revealed");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    items.forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, []);
  return ref;
}

function Counter({ value, suffix }: { value: number; suffix: string }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setN(value);
      return;
    }
    let started = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || started) return;
        started = true;
        const duration = 900;
        const t0 = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - t0) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setN(Math.round(eased * value));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        io.disconnect();
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [value]);
  return (
    <span ref={ref} className="tabular-nums">
      {n}
      {suffix}
    </span>
  );
}

export function LandingPage() {
  const [status, setStatus] = useState<DemoStatus>("novo");
  const [cartQty, setCartQty] = useState(0);
  const total = DEMO_ITEMS.reduce((s, i) => s + i.price, 0);
  const reduced = usePrefersReducedMotion();
  const revealRef = useReveal();
  const [signatureOn, setSignatureOn] = useState(false);

  useEffect(() => {
    if (reduced) return;
    const t = window.setTimeout(() => setSignatureOn(true), 300);
    return () => window.clearTimeout(t);
  }, [reduced]);

  function addToCart() {
    setCartQty(2);
    setStatus("novo");
  }
  function sendOrder() {
    setStatus("novo");
  }
  function advance() {
    setStatus((s) => (s === "novo" ? "preparando" : s === "preparando" ? "pronto" : "novo"));
  }

  return (
    <div className="page landing-page" ref={revealRef} style={{ background: "var(--paper)" }}>
      <a className="skip-link" href="#conteudo">
        Ir para o conteúdo
      </a>
      <header style={{ padding: "20px 0", borderBottom: "1px solid var(--line)" }}>
        <div
          className="container-shell"
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 16,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <Link to="/" style={{ textDecoration: "none" }} aria-label="Comandê, início">
            <Brand />
          </Link>
          <nav
            aria-label="Principal"
            style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}
          >
            <a className="btn btn-ghost btn-sm" href="#como-funciona">
              Como funciona
            </a>
            <a className="btn btn-ghost btn-sm" href="#recursos">
              Recursos
            </a>
            <a className="btn btn-ghost btn-sm" href="#precos">
              Planos
            </a>
            <Link className="btn btn-secondary btn-sm" to="/entrar">
              Entrar
            </Link>
            <Link className="btn btn-primary btn-sm" to="/criar-conta">
              Criar conta
            </Link>
          </nav>
        </div>
      </header>

      <main id="conteudo" className="page-main">
        <section style={{ padding: "56px 0 32px" }}>
          <div
            className="container-shell"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: 36,
              alignItems: "center",
            }}
          >
            <div data-reveal className="reveal">
              <p
                style={{
                  color: "var(--terra-text)",
                  fontWeight: 700,
                  fontSize: 13,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginBottom: 14,
                }}
              >
                A comanda de papel, sem o papel
              </p>
              <h1
                className="font-display"
                style={{
                  fontSize: "clamp(42px, 7vw, 72px)",
                  lineHeight: 0.98,
                  color: "var(--ink)",
                  marginBottom: 18,
                  letterSpacing: "-0.02em",
                }}
              >
                O pedido sai da mesa e chega na cozinha.
              </h1>
              <p
                style={{
                  fontSize: 19,
                  lineHeight: 1.7,
                  color: "var(--ink-muted)",
                  maxWidth: 560,
                  marginBottom: 28,
                }}
              >
                O Comandê é o cardápio digital para lanchonetes, padarias e restaurantes pequenos. O
                cliente lê o QR, pede pelo celular e acompanha o status. A cozinha vê na hora.
              </p>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <Link className="btn btn-primary" to="/criar-conta">
                  Criar minha conta
                </Link>
                <a className="btn btn-secondary" href="#demo">
                  Ver o fluxo
                </a>
              </div>
              <p style={{ marginTop: 14, fontSize: 13, color: "var(--ink-muted)" }}>
                Sem app para instalar. Sem taxa por pedido. Feito para operação pequena.
              </p>
            </div>

            <div
              aria-label="Animação: o bilhete do pedido sai da mesa e entra na cozinha"
              role="img"
              className={signatureOn ? "signature signature-on" : "signature"}
              data-signature="ticket"
              data-animated={signatureOn ? "true" : "false"}
              style={{ position: "relative", minHeight: 360 }}
            >
              <div
                className="signature-ticket"
                style={{
                  position: "absolute",
                  left: 10,
                  top: 20,
                  width: "min(280px, 75%)",
                  background: "#fff",
                  border: "1px solid var(--line)",
                  borderRadius: 18,
                  boxShadow: "var(--shadow-float)",
                  padding: 20,
                  transform: "rotate(-4deg)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <span className="font-display" style={{ fontSize: 28 }}>
                    #023
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: "var(--ink-muted)",
                      fontWeight: 700,
                      letterSpacing: "0.05em",
                    }}
                  >
                    MESA 04
                  </span>
                </div>
                <div
                  style={{
                    borderTop: "1px dashed var(--line-strong)",
                    paddingTop: 12,
                    display: "grid",
                    gap: 8,
                    fontSize: 15,
                  }}
                >
                  <p>1x Pão com picanha</p>
                  <p>1x Suco do dia</p>
                </div>
                <div
                  style={{
                    borderTop: "1px dashed var(--line-strong)",
                    marginTop: 14,
                    paddingTop: 12,
                    display: "flex",
                    justifyContent: "space-between",
                    fontWeight: 700,
                  }}
                >
                  <span>Total</span>
                  <span className="tabular-nums">{formatBRL(4590)}</span>
                </div>
              </div>
              <div
                className="signature-kds"
                style={{
                  position: "absolute",
                  right: 0,
                  top: 0,
                  width: "min(300px, 80%)",
                  background: "#211C17",
                  color: "#F4EDE4",
                  borderRadius: 18,
                  boxShadow: "0 20px 48px rgba(31,23,19,.2)",
                  padding: 18,
                  transform: "rotate(2deg)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 14,
                  }}
                >
                  <span
                    style={{
                      fontSize: 12,
                      color: "#CFC3B6",
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                    }}
                  >
                    Cozinha
                  </span>
                  <span style={{ fontSize: 12, color: "#8FD0AE", fontWeight: 700 }}>Ao vivo</span>
                </div>
                <p style={{ fontSize: 42, fontWeight: 800, lineHeight: 1, marginBottom: 6 }}>
                  Mesa 04
                </p>
                <p style={{ color: "#CFC3B6", marginBottom: 14 }}>#023 · agora</p>
                <div style={{ display: "grid", gap: 8, fontSize: 18 }}>
                  <p>
                    <strong>1x</strong> Pão com picanha
                  </p>
                  <p>
                    <strong>1x</strong> Suco do dia
                  </p>
                </div>
                <div
                  className="signature-status"
                  style={{
                    marginTop: 16,
                    display: "inline-flex",
                    padding: "8px 14px",
                    borderRadius: 10,
                    background: "#B84B1A",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 14,
                  }}
                >
                  Novo
                </div>
              </div>
            </div>
          </div>
        </section>

        <section style={{ padding: "8px 0 24px" }}>
          <div className="container-shell">
            <div
              className="card"
              data-reveal
              style={{
                padding: 24,
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 18,
                background: "var(--paper-warm)",
              }}
            >
              {REAL_NUMBERS.map((n) => (
                <div key={n.label}>
                  <p
                    className="font-display"
                    style={{ fontSize: 40, color: "var(--ink)", lineHeight: 1 }}
                  >
                    <Counter value={n.value} suffix={n.suffix} />
                  </p>
                  <p style={{ color: "var(--ink-muted)", marginTop: 6, lineHeight: 1.5 }}>
                    {n.label}
                  </p>
                </div>
              ))}
            </div>
            <p style={{ marginTop: 10, fontSize: 12, color: "var(--ink-muted)" }}>
              Números medidos neste repositório (contagem de testes e telas).
            </p>
          </div>
        </section>

        <section id="demo" style={{ padding: "28px 0 24px" }}>
          <div className="container-shell">
            <p
              data-reveal
              style={{
                color: "var(--terra-text)",
                fontWeight: 700,
                fontSize: 13,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              Demonstração
            </p>
            <h2
              data-reveal
              className="font-display"
              style={{ fontSize: "clamp(32px, 5vw, 48px)", lineHeight: 1.1, marginBottom: 10 }}
            >
              Veja o pedido acontecer
            </h2>
            <p
              data-reveal
              style={{
                color: "var(--ink-muted)",
                fontSize: 17,
                lineHeight: 1.7,
                maxWidth: 640,
                marginBottom: 22,
              }}
            >
              Toque nos botões. O cliente monta o pedido e a cozinha recebe — aqui mesmo, sem dado
              inventado.
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: 20,
                alignItems: "stretch",
              }}
            >
              <div className="card" data-reveal style={{ padding: 20 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    alignItems: "center",
                    marginBottom: 16,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <BrandMark size={30} />
                    <div>
                      <p style={{ fontWeight: 700, color: "var(--ink)" }}>Cantina do Largo</p>
                      <p style={{ fontSize: 13, color: "var(--ink-muted)" }}>Mesa 04</p>
                    </div>
                  </div>
                  <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    Celular do cliente
                  </span>
                </div>
                <div style={{ display: "grid", gap: 10 }}>
                  {DEMO_ITEMS.map((item) => (
                    <div
                      key={item.name}
                      style={{
                        padding: 14,
                        border: "1px solid var(--line)",
                        borderRadius: 14,
                        background: "#fff",
                      }}
                    >
                      <p className="font-display" style={{ fontSize: 22, color: "var(--ink)" }}>
                        {item.name}
                      </p>
                      <p style={{ fontSize: 14, color: "var(--ink-muted)", marginTop: 4 }}>
                        {item.detail}
                      </p>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 10,
                          alignItems: "center",
                          marginTop: 10,
                        }}
                      >
                        <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                          {formatBRL(item.price)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button className="btn btn-secondary btn-sm" type="button" onClick={addToCart}>
                    Montar pedido
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
                    type="button"
                    onClick={sendOrder}
                    disabled={cartQty === 0}
                  >
                    Enviar pedido
                  </button>
                </div>
                {cartQty > 0 && (
                  <p style={{ marginTop: 12, fontSize: 14, color: "var(--ink-muted)" }}>
                    Pedido pronto para enviar: {cartQty} itens ·{" "}
                    <strong style={{ color: "var(--ink)" }}>{formatBRL(total)}</strong>
                  </p>
                )}
              </div>

              <div
                className="card"
                data-reveal
                style={{
                  padding: 20,
                  background: "#211C17",
                  borderColor: "rgba(244,237,228,.12)",
                  color: "#F4EDE4",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    alignItems: "center",
                    marginBottom: 16,
                  }}
                >
                  <p style={{ fontWeight: 700, fontSize: 18 }}>Cozinha</p>
                  <span style={{ fontSize: 12, color: "#8FD0AE", fontWeight: 700 }}>Ao vivo</span>
                </div>
                {cartQty === 0 ? (
                  <div
                    style={{
                      padding: 24,
                      border: "1px dashed rgba(244,237,228,.2)",
                      borderRadius: 14,
                      color: "#CFC3B6",
                    }}
                  >
                    Aguardando pedido da Mesa 04.
                  </div>
                ) : (
                  <div
                    style={{
                      background: "#2A2420",
                      border: "1px solid rgba(244,237,228,.12)",
                      borderRadius: 16,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        padding: 16,
                        borderBottom: "1px solid rgba(244,237,228,.12)",
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                      }}
                    >
                      <div>
                        <p style={{ fontSize: 44, lineHeight: 1, fontWeight: 800 }}>Mesa 04</p>
                        <p style={{ color: "#CFC3B6", marginTop: 8 }}>#023</p>
                      </div>
                      <span
                        style={{
                          alignSelf: "flex-start",
                          padding: "6px 10px",
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 800,
                          textTransform: "uppercase",
                          background:
                            status === "novo"
                              ? "rgba(217,93,36,.2)"
                              : status === "preparando"
                                ? "rgba(224,168,74,.2)"
                                : "rgba(107,191,147,.2)",
                          color:
                            status === "novo"
                              ? "#F1B08F"
                              : status === "preparando"
                                ? "#F2D9A6"
                                : "#A8DCC0",
                        }}
                      >
                        {status === "novo"
                          ? "Novo"
                          : status === "preparando"
                            ? "Preparando"
                            : "Pronto"}
                      </span>
                    </div>
                    <div style={{ padding: 16, display: "grid", gap: 10 }}>
                      {DEMO_ITEMS.map((item) => (
                        <p key={item.name} style={{ fontSize: 24 }}>
                          <strong>1x</strong> {item.name}
                        </p>
                      ))}
                    </div>
                    <div style={{ padding: 16, paddingTop: 0 }}>
                      <button className="btn btn-primary" type="button" onClick={advance}>
                        {status === "novo"
                          ? "Começar preparo"
                          : status === "preparando"
                            ? "Marcar pronto"
                            : "Voltar ao início"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section id="como-funciona" style={{ padding: "40px 0" }}>
          <div className="container-shell">
            <h2 data-reveal className="font-display" style={{ fontSize: 40, marginBottom: 20 }}>
              Como funciona
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 16,
              }}
            >
              {[
                [
                  "1. Monte o cardápio",
                  "Cadastre categorias, itens, preços, fotos e opções. Sem complicação.",
                ],
                [
                  "2. Cole o QR na mesa",
                  "Cada mesa tem um código próprio. O cliente aponta a câmera e abre o cardápio.",
                ],
                [
                  "3. Receba ao vivo",
                  "O pedido aparece no painel e na cozinha na hora. O cliente acompanha o status.",
                ],
              ].map(([title, text]) => (
                <div key={title} className="card" data-reveal style={{ padding: 22 }}>
                  <h3
                    style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: "var(--ink)" }}
                  >
                    {title}
                  </h3>
                  <p style={{ color: "var(--ink-muted)", lineHeight: 1.7 }}>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="recursos" style={{ padding: "16px 0 24px" }}>
          <div className="container-shell">
            <h2 data-reveal className="font-display" style={{ fontSize: 40, marginBottom: 20 }}>
              Feito para a operação real
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: 16,
              }}
            >
              {[
                [
                  "QR por mesa",
                  "Cada mesa tem um código secreto. O pedido só entra com o código certo.",
                ],
                [
                  "Cozinha ao vivo",
                  "A KDS mostra pedidos novos, em preparo e prontos, com urgência por tempo.",
                ],
                [
                  "Cardápio claro",
                  "Fotos opcionais, tags (vegano, sem glúten, picante) e opções com acréscimo.",
                ],
                [
                  "Relatório do dia",
                  "Pedidos, ticket médio, itens mais vendidos e exportação CSV.",
                ],
              ].map(([title, text]) => (
                <div key={title} className="card" data-reveal style={{ padding: 22 }}>
                  <h3
                    style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: "var(--ink)" }}
                  >
                    {title}
                  </h3>
                  <p style={{ color: "var(--ink-muted)", lineHeight: 1.7 }}>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="limites" style={{ padding: "16px 0 24px" }}>
          <div className="container-shell">
            <div
              className="card"
              data-reveal
              style={{ padding: 28, background: "var(--paper-warm)" }}
            >
              <p
                style={{
                  color: "var(--terra-text)",
                  fontWeight: 700,
                  fontSize: 13,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginBottom: 10,
                }}
              >
                Com clareza
              </p>
              <h2 className="font-display" style={{ fontSize: 40, marginBottom: 14 }}>
                O que o Comandê não faz
              </h2>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 10,
                }}
              >
                {[
                  "Não recebe pagamento.",
                  "Não faz delivery.",
                  "Não integra com iFood.",
                  "Não calcula imposto nem fiscal.",
                  "Não promete fila mágica: só organiza o pedido.",
                ].map((item) => (
                  <p
                    key={item}
                    style={{
                      padding: "12px 14px",
                      background: "#fff",
                      border: "1px solid var(--line)",
                      borderRadius: 10,
                      color: "var(--ink)",
                    }}
                  >
                    {item}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="precos" style={{ padding: "24px 0 24px" }}>
          <div className="container-shell">
            <h2 data-reveal className="font-display" style={{ fontSize: 40, marginBottom: 10 }}>
              Planos
            </h2>
            <p
              data-reveal
              style={{
                color: "var(--ink-muted)",
                lineHeight: 1.7,
                maxWidth: 680,
                marginBottom: 20,
              }}
            >
              O Comandê pode ser usado como projeto sob medida ou implantado para a sua operação. O
              valor depende do tamanho da casa e do que precisa ser adaptado — sem preço inventado
              aqui.
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: 16,
              }}
            >
              <div className="card" data-reveal style={{ padding: 24 }}>
                <p style={{ fontWeight: 700, fontSize: 18, color: "var(--ink)", marginBottom: 8 }}>
                  Piloto
                </p>
                <p style={{ color: "var(--ink-muted)", lineHeight: 1.7, marginBottom: 16 }}>
                  Colocar para rodar em uma casa, com cardápio, mesas e cozinha ao vivo.
                </p>
                <a
                  className="btn btn-secondary"
                  href="https://edsondev.com.br"
                  target="_blank"
                  rel="noreferrer"
                >
                  Falar com o Edson
                </a>
              </div>
              <div
                className="card"
                data-reveal
                style={{ padding: 24, borderColor: "rgba(184,75,26,.35)" }}
              >
                <p style={{ fontWeight: 700, fontSize: 18, color: "var(--ink)", marginBottom: 8 }}>
                  Sob medida
                </p>
                <p style={{ color: "var(--ink-muted)", lineHeight: 1.7, marginBottom: 16 }}>
                  Ajustes de fluxo, identidade visual e implantação para a sua operação.
                </p>
                <a
                  className="btn btn-primary"
                  href="https://edsondev.com.br"
                  target="_blank"
                  rel="noreferrer"
                >
                  Pedir orçamento
                </a>
              </div>
            </div>
          </div>
        </section>

        <section id="faq" style={{ padding: "16px 0 40px" }}>
          <div className="container-shell">
            <h2 data-reveal className="font-display" style={{ fontSize: 40, marginBottom: 20 }}>
              Perguntas frequentes
            </h2>
            <div style={{ display: "grid", gap: 12, maxWidth: 860 }}>
              {[
                [
                  "O cliente precisa instalar aplicativo?",
                  "Não. Ele aponta a câmera para o QR da mesa e abre o cardápio no navegador.",
                ],
                [
                  "Funciona sem internet?",
                  "O sistema precisa de conexão para enviar pedidos e atualizar a cozinha em tempo real. A interface é leve e funciona bem em rede comum.",
                ],
                [
                  "O Comandê cobra ou recebe pagamento?",
                  "Não. Ele organiza o pedido e o fluxo da casa. Pagamento e fiscal ficam por conta da sua operação.",
                ],
                [
                  "Dá para usar no balcão e na retirada?",
                  "Sim. Além da mesa por QR, o painel aceita pedidos de balcão e retirada.",
                ],
              ].map(([q, a]) => (
                <details key={q} className="card" data-reveal style={{ padding: "16px 20px" }}>
                  <summary style={{ cursor: "pointer", fontWeight: 700, color: "var(--ink)" }}>
                    {q}
                  </summary>
                  <p style={{ marginTop: 10, color: "var(--ink-muted)", lineHeight: 1.7 }}>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section style={{ padding: "0 0 56px" }}>
          <div className="container-shell">
            <div
              className="card"
              data-reveal
              style={{
                padding: 28,
                display: "flex",
                justifyContent: "space-between",
                gap: 16,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <div>
                <h2 className="font-display" style={{ fontSize: 34, marginBottom: 8 }}>
                  Pronto para tirar o pedido do papel?
                </h2>
                <p style={{ color: "var(--ink-muted)", lineHeight: 1.7 }}>
                  Crie uma conta de teste ou fale comigo para implantar na sua casa.
                </p>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link className="btn btn-primary" to="/criar-conta">
                  Criar conta
                </Link>
                <a
                  className="btn btn-secondary"
                  href="https://edsondev.com.br"
                  target="_blank"
                  rel="noreferrer"
                >
                  Falar com o Edson
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer style={{ padding: "24px 0 40px", borderTop: "1px solid var(--line)" }}>
        <div
          className="container-shell"
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 16,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <BrandMark size={28} />
            <span style={{ color: "var(--ink-muted)", fontSize: 14 }}>
              Comandê · feito para quem serve de verdade.
            </span>
          </div>
          <div style={{ display: "flex", gap: 14, fontSize: 14, flexWrap: "wrap" }}>
            <Link to="/entrar" style={{ color: "var(--ink-muted)" }}>
              Entrar
            </Link>
            <a
              href="https://edsondev.com.br"
              style={{ color: "var(--ink-muted)" }}
              target="_blank"
              rel="noreferrer"
            >
              Edson Cantuaria
            </a>
            <a
              href="https://github.com/edsoncantuaria/comande/blob/main/LICENSE"
              style={{ color: "var(--ink-muted)" }}
              target="_blank"
              rel="noreferrer"
            >
              Licença (MIT)
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
