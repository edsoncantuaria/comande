import { IconFlame, IconLeaf, IconWheatOff } from "./Icons";

const TAG_META: Record<string, { label: string; tone: "herb" | "butter" | "guava" | "teal" }> = {
  vegetariano: { label: "Vegetariano", tone: "herb" },
  vegano: { label: "Vegano", tone: "herb" },
  sem_gluten: { label: "Sem glúten", tone: "butter" },
  picante: { label: "Picante", tone: "guava" },
};

export function TagTile({ tag }: { tag: string }) {
  const meta = TAG_META[tag] ?? { label: tag, tone: "teal" as const };
  return (
    <span className={`tag-tile tag-tile--${meta.tone}`}>
      {(tag === "vegetariano" || tag === "vegano") && <IconLeaf size={13} />}
      {tag === "sem_gluten" && <IconWheatOff size={13} />}
      {tag === "picante" && <IconFlame size={13} />}
      <span>{meta.label}</span>
    </span>
  );
}

export function ConnectionPill({
  status,
  dark = false,
}: {
  status: "connecting" | "open" | "closed";
  dark?: boolean;
}) {
  const isOpen = status === "open";
  const label = isOpen ? "Ao vivo" : "Reconectando...";
  const bg = dark ? (isOpen ? "#051619" : "#3b131c") : isOpen ? "#06383b" : "#fde0e6";
  const color = dark ? (isOpen ? "#46e0d0" : "#ff7a92") : isOpen ? "#ffffff" : "#b02542";

  return (
    <span
      role="status"
      aria-live="polite"
      style={{ background: bg, color }}
      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-extrabold"
    >
      <span
        className={isOpen ? "pulse-dot" : ""}
        style={{
          width: 9,
          height: 9,
          borderRadius: "50%",
          background: isOpen ? "#46e0d0" : "#f05d78",
          display: "inline-block",
        }}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}
