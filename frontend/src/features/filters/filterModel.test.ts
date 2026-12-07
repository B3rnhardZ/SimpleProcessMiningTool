import { describe, expect, it } from "vitest";
import type { FilterSpec } from "../../api/types";
import {
  bestUnit,
  describeFilter,
  filterKey,
  parseNumberInput,
  removeFilter,
  toLocalInputCeil,
  upsertFilter,
} from "./filterModel";

const top5: FilterSpec = { type: "variants", top_n: 5 };
const student: FilterSpec = { type: "attribute", attribute: "Kundentyp", level: "case", values: ["Student"] };
const umsatz: FilterSpec = { type: "attribute", attribute: "Umsatz", level: "case", min: 20 };

describe("filterModel", () => {
  it("erlaubt je Typ einen Filter, Attributfilter je Attribut", () => {
    expect(filterKey(top5)).toBe("variants");
    expect(filterKey(student)).toBe("attribute:case:Kundentyp");
    let filters = upsertFilter([], top5);
    filters = upsertFilter(filters, student);
    filters = upsertFilter(filters, umsatz);
    expect(filters).toHaveLength(3);
    filters = upsertFilter(filters, { type: "variants", top_n: 3 });
    expect(filters).toEqual([{ type: "variants", top_n: 3 }, student, umsatz]);
    expect(removeFilter(filters, "attribute:case:Kundentyp")).toEqual([{ type: "variants", top_n: 3 }, umsatz]);
  });

  it.each<[FilterSpec, string]>([
    [top5, "Top 5 Varianten"],
    [{ type: "variants", top_n: 1 }, "Häufigste Variante"],
    [{ type: "variants", variant_ids: ["a", "b"] }, "2 ausgewählte Varianten"],
    [{ type: "activities", activities: ["A", "B", "C"], mode: "contains_none" }, "Enthält nicht: A, B +1"],
    [{ type: "endpoints", start_activities: ["A"], end_activities: ["Z"] }, "Beginnt mit: A · Endet mit: Z"],
    [{ type: "case_duration", min_seconds: 60, max_seconds: 7200 }, "Falldauer: 1 Min. – 2 Std."],
    [{ type: "case_duration", min_seconds: 86400 }, "Falldauer ≥ 1 Tag"],
    [student, "Kundentyp: Student"],
    [{ type: "attribute", attribute: "Umsatz", level: "case", min: 10.5, max: 20 }, "Umsatz: 10,5 – 20"],
    [{ type: "attribute", attribute: "Ressource", level: "event", values: ["Anna"], scope: "events" }, "Ressource: Anna (nur Ereignisse)"],
    [{ type: "timeframe", start: "2025-03-01T08:00", end: "2025-03-31T18:00", mode: "started" }, "Begonnen: 01.03.2025, 08:00 – 31.03.2025, 18:00"],
  ])("beschreibt %j als „%s“", (spec, text) => {
    expect(describeFilter(spec)).toBe(text);
  });

  it("rundet das Ende des Zeitraums auf volle Minuten auf", () => {
    expect(toLocalInputCeil("2025-03-01T08:00:30")).toBe("2025-03-01T08:01");
    expect(toLocalInputCeil("2025-03-01T08:00:00")).toBe("2025-03-01T08:00");
  });

  it("liest Zahlen mit Dezimalkomma", () => {
    expect(parseNumberInput("1,5")).toBe(1.5);
    expect(parseNumberInput(" 20 ")).toBe(20);
    expect(parseNumberInput("")).toBeUndefined();
    expect(parseNumberInput("abc")).toBeUndefined();
  });

  it("wählt eine passende Einheit", () => {
    expect(bestUnit(600)).toBe("minutes");
    expect(bestUnit(3 * 3600)).toBe("hours");
    expect(bestUnit(3 * 86400)).toBe("days");
  });
});
