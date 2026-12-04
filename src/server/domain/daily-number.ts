export function formatDailyNumber(n: number): string {
  if (!Number.isInteger(n) || n < 1) throw new Error("Número diário inválido.");
  return `#${String(n).padStart(3, "0")}`;
}

export function dayKey(date: Date, timeZone = "America/Sao_Paulo"): string {
  // en-CA gives YYYY-MM-DD
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  if (!y || !m || !d) throw new Error("Falha ao calcular data.");
  return `${y}-${m}-${d}`;
}
