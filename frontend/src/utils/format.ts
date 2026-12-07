const numberFormat = new Intl.NumberFormat("de-DE");
const percentFormat = new Intl.NumberFormat("de-DE", { style: "percent", maximumFractionDigits: 0 });
const dateTimeFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" });

export const formatNumber = (value: number) => numberFormat.format(value);
export const formatPercent = (ratio: number) => percentFormat.format(ratio);
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));
