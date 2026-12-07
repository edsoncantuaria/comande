import { IconBook, IconChart, IconClose, IconFlame, IconQr } from "../../ui/Icons";

const STALLS = [
  {
    num: "1",
    tag: "Cardápio",
    awning: "stall-awning--tangerine",
    title: "1. Monte o cardápio",
    text: "Cadastre categorias, itens, preços, fotos e opções. Sem complicação.",
  },
  {
    num: "2",
    tag: "Na mesa",
    awning: "stall-awning--teal",
    title: "2. Cole o QR na mesa",
    text: "Cada mesa tem um código próprio. O cliente aponta a câmera e abre o cardápio.",
  },
  {
    num: "3",
    tag: "Ao vivo",
    awning: "stall-awning--guava",
    title: "3. Receba ao vivo",
    text: "O pedido aparece no painel e na cozinha na hora. O cliente acompanha o status.",
  },
] as const;

const NOT_LIST = [
  { text: "Não recebe pagamento.", bg: "var(--butter)", ink: "var(--ink)" },
  { text: "Não faz delivery.", bg: "var(--surface)", ink: "var(--ink)" },
  { text: "Não integra com iFood.", bg: "var(--butter)", ink: "var(--ink)" },
  { text: "Não calcula imposto nem fiscal.", bg: "var(--surface)", ink: "var(--ink)" },
  {
    text: "Não promete fila mágica: só organiza o pedido.",
    bg: "var(--butter)",
    ink: "var(--ink)",
  },
] as const;

export function LandingSections() {
  return (
    <>
      {/* Como funciona — 3 barracas de feira */}
      <section id="como-funciona" className="landing-section landing-section--alt" data-reveal="">
        <div className="wrap">
          <h2 className="section-title">Como funciona</h2>
          <p className="section-sub">
            Três passos diretos do balcão para a cozinha, sem treinamento longo nem aparelho caro.
          </p>
          <div className="stalls-grid">
            {STALLS.map((s) => (
              <article key={s.num} className="stall-card">
                <div className={`stall-awning ${s.awning}`}>
                  <span className="stall-num">{s.num}</span>
                  <span className="stall-tag">{s.tag}</span>
                </div>
                <div className="stall-body">
                  <h3 className="font-display text-xl mb-2">{s.title}</h3>
                  <p className="text-sm text-[var(--ink-muted)]">{s.text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Feito para a operação real — composição assimétrica */}
      <section id="recursos" className="landing-section" data-reveal="">
        <div className="wrap">
          <h2 className="section-title">Feito para a operação real</h2>
          <p className="section-sub">
            Cada tela resolve uma dor do salão e da cozinha sem encher o balcão de botão inútil.
          </p>
          <div className="bento-ops">
            <article className="bento-ops__hero">
              <span className="inline-grid place-items-center w-12 h-12 rounded-2xl bg-[var(--butter)] text-[var(--ink)]">
                <IconFlame size={24} />
              </span>
              <div>
                <h3 className="font-display text-2xl text-white mb-2">Cozinha ao vivo</h3>
                <p className="text-sm text-[var(--teal-soft)]">
                  A KDS mostra pedidos novos, em preparo e prontos, com urgência por tempo, alerta
                  sonoro opcional e modo escuro feito para monitor de cozinha.
                </p>
              </div>
            </article>

            <div className="bento-ops__right">
              <article className="plate p-5 bg-[var(--butter-soft)] flex items-start gap-4">
                <span className="inline-grid place-items-center w-11 h-11 rounded-xl bg-[var(--teal)] text-white shrink-0">
                  <IconQr size={20} />
                </span>
                <div>
                  <h3 className="font-display text-xl mb-1">QR por mesa</h3>
                  <p className="text-sm text-[var(--ink-muted)]">
                    Cada mesa tem um código secreto. O pedido só entra com o código certo e a folha
                    de impressão sai pronta para o papel.
                  </p>
                </div>
              </article>

              <div className="bento-ops__subgrid">
                <article className="plate p-5">
                  <span className="inline-grid place-items-center w-11 h-11 rounded-xl bg-[var(--tangerine)] text-[var(--ink)] mb-3">
                    <IconBook size={20} />
                  </span>
                  <h3 className="font-display text-xl mb-1">Cardápio claro</h3>
                  <p className="text-sm text-[var(--ink-muted)]">
                    Fotos opcionais, tags (vegano, sem glúten, picante) e opções com acréscimo.
                  </p>
                </article>

                <article className="plate p-5 bg-[var(--guava-soft)]">
                  <span className="inline-grid place-items-center w-11 h-11 rounded-xl bg-[var(--guava)] text-white mb-3">
                    <IconChart size={20} />
                  </span>
                  <h3 className="font-display text-xl mb-1">Relatório do dia</h3>
                  <p className="text-sm text-[var(--ink-muted)]">
                    Pedidos, ticket médio, itens mais vendidos e exportação CSV.
                  </p>
                </article>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* O que o Comandê não faz */}
      <section className="landing-section landing-section--night" data-reveal="">
        <div className="wrap">
          <span className="pill-kicker pill-kicker--guava">Com clareza</span>
          <h2 className="section-title text-white">O que o Comandê não faz</h2>
          <p className="text-[var(--night-muted)] mb-6 max-w-2xl">
            Sem promessa vazia: limites claros para você saber exatamente onde ele entra na sua
            rotina.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {NOT_LIST.map((item) => (
              <div
                key={item.text}
                className="p-4 rounded-2xl flex items-start gap-2.5 font-extrabold text-sm"
                style={{ background: item.bg, color: item.ink }}
              >
                <span className="inline-grid place-items-center w-6 h-6 rounded-full bg-[var(--guava-deep)] text-white shrink-0 mt-0.5">
                  <IconClose size={13} />
                </span>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
