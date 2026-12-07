import { describe, expect, it } from "vitest";
import { formatDuration } from "../../utils/format";
import { GRAPH_COLORS, mixColor, neighbours, toEdgeData, toNodeData } from "./graphModel";
import { TEST_GRAPH } from "./testGraph";

const FREQUENCY = { metric: "frequency", durationStat: "median" } as const;
const DURATION = { metric: "duration", durationStat: "median" } as const;

describe("graphModel", () => {
  it("mischt Farben linear", () => {
    expect(mixColor("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mixColor("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mixColor("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mixColor("#000000", "#ffffff", 2)).toBe("#ffffff");
  });

  it("färbt häufige Aktivitäten kräftiger und beschriftet sie mit der Häufigkeit", () => {
    const nodes = Object.fromEntries(toNodeData(TEST_GRAPH).map((n) => [n.id, n]));
    expect(nodes.a0.label).toBe("Bestellung\n10");
    expect(nodes.a0.color).toBe(GRAPH_COLORS.nodeHigh);
    expect(nodes.a0.textColor).toBe(GRAPH_COLORS.textLight);
    expect(nodes.a1.weight).toBeCloseTo(Math.sqrt(0.4));
    expect(nodes.start.color).toBe(GRAPH_COLORS.start);
  });

  it("skaliert Kanten nach Häufigkeit", () => {
    const edges = Object.fromEntries(toEdgeData(TEST_GRAPH, FREQUENCY).map((e) => [e.id, e]));
    expect(edges.e0.label).toBe("10");
    expect(edges.e0.width).toBe(8);
    expect(edges.e1.width).toBeCloseTo(1 + 7 * 0.4);
    expect(edges.e0.hasValue).toBe(true);
  });

  it("zeigt im Dauer-Modus die Dauer; Kanten ohne Dauer bleiben dünn und unbeschriftet", () => {
    const edges = Object.fromEntries(toEdgeData(TEST_GRAPH, DURATION).map((e) => [e.id, e]));
    expect(edges.e1.label).toBe("5 Min.");
    expect(edges.e1.color).toBe(GRAPH_COLORS.durationHigh);
    expect(edges.e0.label).toBe("");
    expect(edges.e0.width).toBe(1);
    expect(edges.e0.hasValue).toBe(false);
    const mean = toEdgeData(TEST_GRAPH, { metric: "duration", durationStat: "mean" });
    expect(mean.find((e) => e.id === "e1")!.label).toBe("10 Min.");
  });

  it("ermittelt Vorgänger und Nachfolger, häufigste zuerst", () => {
    const { incoming, outgoing } = neighbours(TEST_GRAPH, "a0");
    expect(incoming.map((n) => n.node.label)).toEqual(["Start"]);
    expect(outgoing.map((n) => n.node.label)).toEqual(["Ende", "Backen"]);
  });
});

describe("formatDuration", () => {
  it.each([
    [45, "45 Sek."],
    [90, "1,5 Min."],
    [7200, "2 Std."],
    [86400, "1 Tag"],
    [129600, "1,5 Tage"],
  ])("%s Sekunden → %s", (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});

describe("variantHighlight", () => {
  it("markiert den Pfad Start → Aktivitäten → Ende", async () => {
    const { variantHighlight } = await import("./graphModel");
    const h = variantHighlight(TEST_GRAPH, ["Bestellung", "Backen"]);
    expect([...h.nodes].sort()).toEqual(["a0", "a1", "end", "start"]);
    expect([...h.edges].sort()).toEqual(["e0", "e1", "e2"]);
    expect(h.hiddenTransitions).toBe(0);
  });

  it("zählt Übergänge, die im Graphen nicht vorhanden sind", async () => {
    const { variantHighlight } = await import("./graphModel");
    // Backen → Bestellung gibt es nicht; „Versand“ ist ausgeblendet
    const h = variantHighlight(TEST_GRAPH, ["Bestellung", "Backen", "Bestellung", "Versand"]);
    expect(h.hiddenTransitions).toBe(3);
    expect(h.edges.has("e0")).toBe(true);
  });
});

describe("Graphenvergleich (Varianten-Explorer)", () => {
  it("erkennt neue und entfernte Aktivitäten und Pfade", async () => {
    const { diffGraphs, graphSignature, variantSignature } = await import("./graphModel");
    const before = variantSignature(["Bestellung", "Backen"]);
    const after = graphSignature(TEST_GRAPH); // Start→Bestellung→Backen→Ende plus Bestellung→Ende
    const diff = diffGraphs(before, after);
    expect(diff.addedActivities).toEqual([]);
    expect(diff.addedPaths).toEqual([{ source: "Bestellung", target: "Ende" }]);
    expect(diff.removedPaths).toEqual([]);
    const back = diffGraphs(after, before);
    expect(back.removedPaths).toEqual([{ source: "Bestellung", target: "Ende" }]);
  });

  it("findet die neuen Elemente im Graphen", async () => {
    const { addedElements } = await import("./graphModel");
    const marked = addedElements(TEST_GRAPH, {
      addedActivities: ["Backen"],
      addedPaths: [{ source: "Bestellung", target: "Backen" }, { source: "Backen", target: "Ende" }],
      removedActivities: [],
      removedPaths: [],
    });
    expect([...marked.nodes]).toEqual(["a1"]);
    expect([...marked.edges].sort()).toEqual(["e1", "e2"]);
  });

  it("sagt voraus, was eine Variante hinzufügen würde", async () => {
    const { graphSignature, previewVariant } = await import("./graphModel");
    const current = graphSignature(TEST_GRAPH);
    expect(previewVariant(current, ["Bestellung"])).toEqual({ activities: 0, paths: 0 });
    // Start → Bestellung (vorhanden) → Versand (neu) → Ende (neu)
    expect(previewVariant(current, ["Bestellung", "Versand"])).toEqual({ activities: 1, paths: 2 });
  });

  it("verwechselt eine Aktivität namens „Start“ nicht mit dem Startpunkt", async () => {
    const { diffGraphs, variantSignature } = await import("./graphModel");
    const diff = diffGraphs(variantSignature(["A"]), variantSignature(["Start", "A"]));
    expect(diff.addedActivities).toEqual(["Start"]);
    expect(diff.addedPaths).toHaveLength(2);
  });
});
