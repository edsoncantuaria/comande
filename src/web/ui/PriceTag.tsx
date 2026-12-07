interface PriceTagProps {
  cents: number;
  variant?: "inline" | "ribbon";
  className?: string;
}

export function PriceTag({ cents, variant = "inline", className = "" }: PriceTagProps) {
  const formatted = (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  if (variant === "ribbon") {
    return (
      <span className={`price-ribbon tabular-nums ${className}`.trim()}>
        <span className="price-currency">R$</span>
        <span>{formatted}</span>
      </span>
    );
  }

  return (
    <span className={`price-tag tabular-nums ${className}`.trim()}>
      <span className="price-currency">R$</span>
      <span>{formatted}</span>
    </span>
  );
}
