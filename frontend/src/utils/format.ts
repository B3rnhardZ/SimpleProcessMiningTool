const numberFormat = new Intl.NumberFormat("de-DE");
const oneDecimal = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
const percentFormat = new Intl.NumberFormat("de-DE", { style: "percent", maximumFractionDigits: 0 });
const dateTimeFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" });

export const formatNumber = (value: number) => numberFormat.format(value);
export const formatPercent = (ratio: number) => percentFormat.format(ratio);
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));

/** Dauer in Sekunden als gut lesbarer Text, z. B. „45 Sek.“, „3,5 Min.“, „2 Std.“, „1,5 Tage“. */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${oneDecimal.format(seconds)} Sek.`;
  const minutes = seconds / 60;
  if (minutes < 60) return `${oneDecimal.format(minutes)} Min.`;
  const hours = minutes / 60;
  if (hours < 24) return `${oneDecimal.format(hours)} Std.`;
  const days = hours / 24;
  const text = oneDecimal.format(days);
  return `${text} ${text === "1" ? "Tag" : "Tage"}`;
}
