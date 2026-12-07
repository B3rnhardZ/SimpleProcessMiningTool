import { describe, expect, it } from "vitest";
import type { ColumnInfo } from "../../api/types";
import { completeMapping, hasDuplicates, initialDraft, roleLabels } from "./mappingRules";

const col = (name: string): ColumnInfo => ({
  name,
  type: "text",
  empty_count: 0,
  distinct_count: 1,
  samples: [],
  datetime_formats: [],
});

describe("mappingRules", () => {
  it("übernimmt nur Vorschläge für vorhandene Spalten", () => {
    const draft = initialDraft(
      { case_id: "Fall", activity: "Weg", timestamp: "Zeit", sorting: null },
      [col("Fall"), col("Zeit")],
    );
    expect(draft).toEqual({ case_id: "Fall", activity: null, timestamp: "Zeit", sorting: null });
  });

  it("erkennt doppelt zugeordnete Spalten", () => {
    expect(hasDuplicates({ case_id: "A", activity: "A", timestamp: "B", sorting: null })).toBe(true);
    expect(hasDuplicates({ case_id: "A", activity: "B", timestamp: "C", sorting: null })).toBe(false);
  });

  it("liefert nur vollständige, eindeutige Zuordnungen", () => {
    expect(completeMapping({ case_id: "A", activity: null, timestamp: "C", sorting: null })).toBeNull();
    expect(completeMapping({ case_id: "A", activity: "B", timestamp: "C", sorting: "A" })).toBeNull();
    expect(completeMapping({ case_id: "A", activity: "B", timestamp: "C", sorting: "D" })).toEqual({
      case_id: "A",
      activity: "B",
      timestamp: "C",
      sorting: "D",
    });
  });

  it("beschriftet zugeordnete Spalten", () => {
    expect(roleLabels({ case_id: "A", activity: "B", timestamp: null, sorting: null })).toEqual({
      A: "Fall-ID",
      B: "Aktivität",
    });
  });
});
