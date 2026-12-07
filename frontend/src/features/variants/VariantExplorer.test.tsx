import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { api } from "../../api/client";
import type { FilterSpec, GraphResponse } from "../../api/types";
import { RECALC_DELAY_MS } from "../graph/useGraph";
import { VARIANTS } from "./testVariants";
import { FULL_GRAPH, VariantExplorer } from "./VariantExplorer";

vi.mock("../../api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../api/client")>();
  return { ...original, api: { variants: vi.fn(), graph: vi.fn() } };
});

// Attrappe: zeigt, welche Elemente markiert bzw. hervorgehoben sind
vi.mock("../graph/ProcessGraph", () => ({
  ProcessGraph: ({
    graph,
    marked,
    highlight,
  }: {
    graph: GraphResponse;
    marked?: { nodes: Set<string>; edges: Set<string> } | null;
    highlight?: { edges: Set<string> } | null;
  }) => (
    <div
      data-testid="graph"
      data-nodes={graph.nodes.map((n) => n.label).join(",")}
      data-marked={marked ? [...marked.nodes, ...marked.edges].sort().join(",") : ""}
      data-highlighted={highlight ? [...highlight.edges].sort().join(",") : ""}
    />
  ),
}));

const mocked = vi.mocked(api);

/** Baut einen Graph-Antwort aus Aktivitätsfolgen (wie der Server es für die Auswahl täte). */
function graphFor(sequences: string[][]): GraphResponse {
  const labels = [...new Set(sequences.flat())];
  const id = (label: string) => (label === "Start" ? "start" : label === "Ende" ? "end" : `a${labels.indexOf(label)}`);
  const pairs = new Set<string>();
  for (const seq of sequences) {
    const full = ["Start", ...seq, "Ende"];
    for (let i = 0; i < full.length - 1; i++) pairs.add(`${full[i]}|${full[i + 1]}`);
  }
  return {
    nodes: [
      { id: "start", label: "Start", type: "start", frequency: 1, cases: 1, case_share: 1 },
      { id: "end", label: "Ende", type: "end", frequency: 1, cases: 1, case_share: 1 },
      ...labels.map((l) => ({ id: id(l), label: l, type: "activity" as const, frequency: 1, cases: 1, case_share: 1 })),
    ],
    edges: [...pairs].map((p, i) => {
      const [s, t] = p.split("|");
      return { id: `e${i}`, source: id(s), target: id(t), frequency: 1, duration: null };
    }),
    stats: { cases: 1, events: 1, activities_total: 1, activities_shown: 1, paths_total: 1, paths_shown: 1, cases_unfiltered: 10, events_unfiltered: 10 },
  };
}

/** Graph je nach angehakten Varianten im Variantenfilter */
function respondWithSelection() {
  mocked.graph.mockImplementation(async (_sid, _params, filters: FilterSpec[]) => {
    const selection = filters.find((f) => f.type === "variants" && f.variant_ids);
    const ids = selection && selection.type === "variants" ? selection.variant_ids ?? [] : [];
    return graphFor(VARIANTS.filter((v) => ids.includes(v.id)).map((v) => v.activities));
  });
}

async function renderExplorer(filters: FilterSpec[] = []) {
  const view = render(<VariantExplorer sessionId="s1" filters={filters} settings={SETTINGS} />);
  await flush();
  return view;
}

/** Wartet Liste, Auswahl und Graph ab (React plant Folgeanfragen erst nach jedem act()-Block ein). */
async function flush() {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RECALC_DELAY_MS + 10);
    });
  }
}

const SETTINGS = { metric: "frequency", durationStat: "median" } as const;

const lastFilters = () => mocked.graph.mock.lastCall?.[2];

beforeEach(() => {
  vi.useFakeTimers();
  mocked.variants.mockReset().mockResolvedValue({ variants: VARIANTS, total_cases: 10 });
  mocked.graph.mockReset();
  respondWithSelection();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("VariantExplorer", () => {
  it("hakt beim ersten Aufruf Variante 1 an und zeigt deren Graphen", async () => {
    await renderExplorer();
    expect(screen.getByLabelText("Variante 1 anhaken")).toBeChecked();
    expect(screen.getByLabelText("Variante 2 anhaken")).not.toBeChecked();
    expect(mocked.graph).toHaveBeenCalledWith("s1", FULL_GRAPH, [{ type: "variants", variant_ids: ["v1"] }], expect.anything());
    expect(screen.getByTestId("graph")).toHaveAttribute("data-nodes", "Start,Ende,Bestellung,Backen,Lieferung");
    expect(screen.getByText("Ausgewählt: 1 Variante · 6 Fälle (60 %)")).toBeInTheDocument();
    expect(screen.getByText("Die Top 3 Varianten decken 100 % der Fälle ab.")).toBeInTheDocument();
  });

  it("zeigt nach dem Anhaken, was neu hinzugekommen ist, und markiert es", async () => {
    await renderExplorer();
    fireEvent.click(screen.getByLabelText("Variante 2 anhaken"));
    await flush();
    expect(lastFilters()).toEqual([{ type: "variants", variant_ids: ["v1", "v2"] }]);
    // Variante 2: Bestellung → Lieferung ist neu
    expect(screen.getByText("Neu durch Variante 2: 1 Pfad (Bestellung → Lieferung)")).toBeInTheDocument();
    expect(screen.getByTestId("graph").dataset.marked).not.toBe("");
  });

  it("meldet, wenn eine Variante nichts Neues hinzufügt", async () => {
    await renderExplorer();
    fireEvent.click(screen.getByLabelText("Variante 3 anhaken"));
    await flush();
    // Variante 3 wiederholt nur „Backen“ – Backen → Backen ist aber ein neuer Pfad
    expect(screen.getByText("Neu durch Variante 3: 1 Pfad (Backen → Backen)")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Variante 2 anhaken"));
    await flush();
    fireEvent.click(screen.getByLabelText("Variante 2 anhaken"));
    await flush();
    expect(screen.getByText("Entfernt mit Variante 2: 1 Pfad (Bestellung → Lieferung)")).toBeInTheDocument();
    expect(screen.getByTestId("graph")).toHaveAttribute("data-marked", "");
  });

  it("fasst mehrere schnelle Klicks zu einer Anfrage zusammen", async () => {
    await renderExplorer();
    const calls = mocked.graph.mock.calls.length;
    fireEvent.click(screen.getByLabelText("Variante 2 anhaken"));
    fireEvent.click(screen.getByLabelText("Variante 3 anhaken"));
    await flush();
    expect(mocked.graph.mock.calls.length).toBe(calls + 1);
    expect(screen.getByText(/^Neu durch Varianten 2, 3:/)).toBeInTheDocument();
  });

  it("zeigt bei leerer Auswahl einen Hinweis statt eines Graphen", async () => {
    await renderExplorer();
    fireEvent.click(screen.getByLabelText("Variante 1 anhaken"));
    await flush();
    expect(screen.queryByTestId("graph")).not.toBeInTheDocument();
    expect(screen.getByText("Hake eine Variante an, um ihren Ablauf zu sehen.")).toBeInTheDocument();
  });

  it("hebt beim Darüberfahren den Pfad hervor und zeigt eine Vorschau", async () => {
    await renderExplorer();
    const row = screen.getByLabelText("Variante 2 anhaken").closest("li")!;
    fireEvent.mouseEnter(row);
    expect(screen.getByText("Würde hinzufügen: 1 Pfad")).toBeInTheDocument();
    expect(screen.getByTestId("graph").dataset.highlighted).not.toBe("");
    fireEvent.mouseLeave(row);
    expect(screen.queryByText(/Würde hinzufügen/)).not.toBeInTheDocument();
    expect(screen.getByTestId("graph")).toHaveAttribute("data-highlighted", "");
  });

  it("berücksichtigt allgemeine Filter, ohne dass die Auswahl ein allgemeiner Filter wird", async () => {
    const general: FilterSpec = { type: "case_duration", max_seconds: 3600 };
    await renderExplorer([general]);
    expect(mocked.variants).toHaveBeenCalledWith("s1", [general], expect.anything());
    expect(lastFilters()).toEqual([general, { type: "variants", variant_ids: ["v1"] }]);
  });

  it("hakt wieder die häufigste Variante an, wenn Filter alle angehakten Varianten entfernen", async () => {
    const view = await renderExplorer();
    mocked.variants.mockResolvedValue({ variants: [{ ...VARIANTS[1], rank: 1 }], total_cases: 3 });
    view.rerender(<VariantExplorer sessionId="s1" filters={[{ type: "case_duration", max_seconds: 1800 }]} settings={SETTINGS} />);
    await flush();
    expect(screen.getByLabelText("Variante 1 anhaken")).toBeChecked();
    expect(lastFilters()).toEqual([
      { type: "case_duration", max_seconds: 1800 },
      { type: "variants", variant_ids: ["v2"] },
    ]);
  });
});
