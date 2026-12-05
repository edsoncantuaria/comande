interface BrandProps {
  tone?: "dark" | "light";
  size?: number;
  showWordmark?: boolean;
}

export function BrandMark({
  tone = "dark",
  size = 40,
}: {
  tone?: "dark" | "light";
  size?: number;
}) {
  const ink = tone === "dark" ? "#1F1713" : "#F4EDE4";
  const paper = tone === "dark" ? "#FAF6F0" : "#211C17";
  const terra = "#D95D24";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M14 10H42L52 20V54H14V10Z" fill={paper} stroke={ink} strokeWidth="2.2" />
      <path d="M42 10V20H52" fill={terra} fillOpacity="0.18" stroke={ink} strokeWidth="2.2" />
      <path d="M14 28H8" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M14 36H10" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M14 44H8" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M26 40C21.5817 40 18 36.4183 18 32C18 27.5817 21.5817 24 26 24C28.5 24 30.7 25.1 32.2 26.8"
        stroke={terra}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M29 33L33 37L42 27"
        stroke={ink}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Brand({ tone = "dark", size = 40, showWordmark = true }: BrandProps) {
  const color = tone === "dark" ? "var(--ink)" : "#F4EDE4";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        textDecoration: "none",
        color,
      }}
    >
      <BrandMark tone={tone} size={size} />
      {showWordmark && (
        <span
          style={{
            fontFamily: "var(--font-display)",
            fontSize: Math.max(22, size * 0.62),
            lineHeight: 1,
            fontWeight: 600,
            letterSpacing: "-0.01em",
          }}
        >
          Comandê
        </span>
      )}
    </span>
  );
}
