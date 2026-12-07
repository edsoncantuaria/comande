# Comandê — sistema visual ("Azulejo & Feira")

Conceito: **azulejo hidráulico, feira de bairro e balcão de padaria**, com tema escuro **"Azulejo da Noite"** dedicado à cozinha (KDS).

## Paleta

### Tema claro (Landing, Cardápio, Painel, Editor, Mesas, Relatórios, Auth)

- **Base azulejo branco-gelo:** `#F1F8F7` (`--bg-tile`) e `#E2F1EF` (`--bg-tile-alt`)
- **Superfície esmaltada:** `#FFFFFF` (`--surface`) com brilho interno sutil e sombra cerâmica leve (`--shadow-ceramic`)
- **Marca (turquesa profundo):** `#0B6166` (`--teal`) · profundo `#06383B` (`--teal-deep`) · suave `#CDE8E6` (`--teal-soft`)
- **Ação / CTA (laranja-tangerina):** `#FF7A1A` (`--tangerine`) · relevo `#B54700` (`--tangerine-deep`) com texto escuro `#072B2E` (contraste AA/AAA)
- **Apoios pontuais:**
  - Amarelo-manteiga: `#FFD659` (`--butter`) · relevo `#BA8B00` · suave `#FFF5D1`
  - Rosa-goiaba: `#F05D78` (`--guava`) · escuro/perigo `#B02542` (`--guava-deep`, usado com texto branco para contraste AA/AAA) · suave `#FDE0E6`
  - Verde-erva (selos vegetariano/vegano): `#166534` sobre `#DCFCE7`
- **Texto:** `#072B2E` (`--ink`) e `#2B595D` (`--ink-muted`)

### Tema escuro — "Azulejo da Noite" (Cozinha KDS)

- **Fundo petróleo:** `#071E22` (`--night-bg`) com padrão de azulejo noturno em baixo contraste (`/tiles/tile-noite.svg`)
- **Superfícies:** `#0D2D33` (`--night-surface`) · `#123B42` (`--night-surface-2`) · borda `#1E5962`
- **Texto:** `#F2FAF9` (`--night-ink`) · `#9DC8CC` (`--night-muted`)
- **Urgências (cor + ícone distinto + transição suave):**
  - No tempo: `#46E0D0` + relógio
  - Atenção: `#FFD659` + chama
  - Atrasado: `#FF7A92` + alerta

## Tipografia (self-hosted via npm, `font-display: swap`)

- **Títulos e preços:** `Fraunces Variable` (`@fontsource-variable/fraunces`, subsets `latin` + `latin-ext`, `SOFT: 100`, `WONK: 1`, pesos 800–900), com `R$` menor e elevado (`PriceTag`).
- **Corpo e interface:** `Nunito` (`@fontsource/nunito`, subsets `latin` + `latin-ext`, pesos 500, 600, 700, 800) com `tabular-nums` em preços, relógio e contadores.

## Componentes e padrões

- **Logo:** monograma `C` em arco de azulejo com ponto tangerina (`logo.svg`, `logo-dark.svg`, `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `og.png`).
- **Padrões SVG locais:** `/tiles/tile-estrela.svg` (faixas e separadores de categoria), `/tiles/tile-arco.svg` (fundo sutil do hero e auth), `/tiles/tile-noite.svg` (cozinha KDS).
- **Superfícies esmaltadas sem contorno repetitivo:** cartões de conteúdo usam `.plate` (sombra cerâmica suave, sem borda pesada). Contorno escuro (`2.5px`) + sombra chapada (`.plate--accent`) fica restrito a 1–2 destaques por tela (palco do balcão e plano "Sob medida" na landing, sacola no cardápio, caixa "Nova categoria" no editor, "Nova mesa" em mesas).
- **Botões com relevo 4px:** `.btn` afunda no `:active` (`translateY` + redução de sombra); terciário como sublinhado ondulado (`.btn--wavy`); spinner próprio no estado `loading`.
- **Barra de balcão (`RailNav`):** fixa à esquerda no desktop (`116px`) e na base no mobile (`< 900px`), presente no painel e em versão noturna no KDS.
- **Acessibilidade e movimento:** contraste WCAG AA (axe com `color-contrast` ativo em 360/768/1440/1920), foco visível com anel tangerina de 3px, alvos >= 44px, `aria-live` em mudanças de sacola e pedidos, e desligamento total de movimento com `prefers-reduced-motion: reduce`.
