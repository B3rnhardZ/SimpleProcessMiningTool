import type { ColumnInfo, EventMapping, SuggestedMapping } from "../../api/types";
import { texts } from "../../texts/de";

export type MappingDraft = SuggestedMapping;

export const REQUIRED_ROLES = ["case_id", "activity", "timestamp"] as const;

/** Übernimmt nur Vorschläge, deren Spalte es (noch) gibt. */
export function initialDraft(suggested: SuggestedMapping, columns: ColumnInfo[]): MappingDraft {
  const names = new Set(columns.map((c) => c.name));
  const keep = (value: string | null) => (value && names.has(value) ? value : null);
  return {
    case_id: keep(suggested.case_id),
    activity: keep(suggested.activity),
    timestamp: keep(suggested.timestamp),
    sorting: keep(suggested.sorting),
  };
}

export function hasDuplicates(draft: MappingDraft): boolean {
  const chosen = Object.values(draft).filter((v): v is string => v !== null);
  return new Set(chosen).size !== chosen.length;
}

/** Vollständige, gültige Zuordnung oder null. */
export function completeMapping(draft: MappingDraft): EventMapping | null {
  if (REQUIRED_ROLES.some((role) => !draft[role]) || hasDuplicates(draft)) return null;
  return {
    case_id: draft.case_id!,
    activity: draft.activity!,
    timestamp: draft.timestamp!,
    sorting: draft.sorting,
  };
}

/** Spaltenname → Rollenbezeichnung, für die Hervorhebung in der Vorschau. */
export function roleLabels(draft: MappingDraft): Record<string, string> {
  const labels: Record<string, string> = {};
  const names = {
    case_id: texts.mapping.caseId,
    activity: texts.mapping.activity,
    timestamp: texts.mapping.timestamp,
    sorting: "Sortierung",
  };
  for (const [role, column] of Object.entries(draft)) {
    if (column) labels[column] = names[role as keyof MappingDraft];
  }
  return labels;
}
