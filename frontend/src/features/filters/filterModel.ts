/** Hilfsfunktionen rund um Filter: Schlüssel, Beschriftungen, Umrechnungen. */
import type { FilterSpec } from "../../api/types";
import { texts } from "../../texts/de";
import { formatDuration, formatNumber } from "../../utils/format";

const t = texts.filters;

/**
 * Jeder Filtertyp kommt höchstens einmal vor – außer Attributfiltern, von denen es je Attribut
 * einen geben kann. Der Schlüssel bestimmt, welcher bestehende Filter ersetzt wird.
 */
export function filterKey(spec: FilterSpec): string {
  return spec.type === "attribute" ? `attribute:${spec.level}:${spec.attribute}` : spec.type;
}

/** Fügt einen Filter hinzu oder ersetzt den bestehenden mit gleichem Schlüssel (Position bleibt erhalten). */
export function upsertFilter(filters: FilterSpec[], spec: FilterSpec): FilterSpec[] {
  const key = filterKey(spec);
  const index = filters.findIndex((f) => filterKey(f) === key);
  if (index === -1) return [...filters, spec];
  return filters.map((f, i) => (i === index ? spec : f));
}

export function removeFilter(filters: FilterSpec[], key: string): FilterSpec[] {
  return filters.filter((f) => filterKey(f) !== key);
}

export function findFilter<T extends FilterSpec["type"]>(
  filters: FilterSpec[],
  type: T,
): Extract<FilterSpec, { type: T }> | undefined {
  return filters.find((f) => f.type === type) as Extract<FilterSpec, { type: T }> | undefined;
}

const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" });

function list(values: string[], limit = 2): string {
  const shown = values.slice(0, limit).join(", ");
  return values.length > limit ? `${shown} +${values.length - limit}` : shown;
}

/** Kurzbeschreibung für die Filter-Etiketten über dem Graphen */
export function describeFilter(spec: FilterSpec): string {
  switch (spec.type) {
    case "timeframe":
      return `${t.timeframe.modes[spec.mode]}: ${dateFormat.format(new Date(spec.start))} – ${dateFormat.format(new Date(spec.end))}`;
    case "variants":
      return spec.top_n !== undefined
        ? t.variants.chipTop(spec.top_n)
        : t.variants.chipSelected(spec.variant_ids?.length ?? 0);
    case "activities":
      return `${t.activities.chipModes[spec.mode]}: ${list(spec.activities)}`;
    case "endpoints": {
      const parts = [];
      if (spec.start_activities.length) parts.push(`${t.endpoints.start}: ${list(spec.start_activities)}`);
      if (spec.end_activities.length) parts.push(`${t.endpoints.end}: ${list(spec.end_activities)}`);
      return parts.join(" · ");
    }
    case "case_duration": {
      const { min_seconds: min, max_seconds: max } = spec;
      if (min !== undefined && max !== undefined) return `${t.duration.chip}: ${formatDuration(min)} – ${formatDuration(max)}`;
      if (min !== undefined) return `${t.duration.chip} ≥ ${formatDuration(min)}`;
      return `${t.duration.chip} ≤ ${formatDuration(max ?? 0)}`;
    }
    case "attribute": {
      const suffix = spec.scope === "events" ? ` (${t.attribute.eventsOnlyShort})` : "";
      if (spec.values) return `${spec.attribute}: ${list(spec.values)}${suffix}`;
      const range =
        spec.min !== undefined && spec.max !== undefined
          ? `${formatNumber(spec.min)} – ${formatNumber(spec.max)}`
          : spec.min !== undefined
            ? `≥ ${formatNumber(spec.min)}`
            : `≤ ${formatNumber(spec.max ?? 0)}`;
      return `${spec.attribute}: ${range}${suffix}`;
    }
  }
}

// --- Zeit ------------------------------------------------------------------

/** ISO-Zeitpunkt → Wert für <input type="datetime-local"> (Minutengenauigkeit) */
export function toLocalInput(iso: string): string {
  return iso.slice(0, 16);
}

/** Aufrunden auf die nächste volle Minute, damit das letzte Ereignis im Standardzeitraum enthalten ist */
export function toLocalInputCeil(iso: string): string {
  const date = new Date(iso);
  if (date.getSeconds() || date.getMilliseconds()) date.setMinutes(date.getMinutes() + 1, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export type DurationUnit = "minutes" | "hours" | "days";

export const UNIT_SECONDS: Record<DurationUnit, number> = { minutes: 60, hours: 3600, days: 86400 };

/** Passende Einheit für eine Dauer (für Vorbelegungen) */
export function bestUnit(seconds: number): DurationUnit {
  if (seconds >= 2 * 86400) return "days";
  if (seconds >= 2 * 3600) return "hours";
  return "minutes";
}

/** Eingabetext (deutsches Dezimalkomma erlaubt) → Zahl oder undefined */
export function parseNumberInput(value: string): number | undefined {
  const normalized = value.trim().replace(",", ".");
  if (normalized === "") return undefined;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : undefined;
}
