import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { api } from "../../api/client";
import type { LogMetadata, LogSummary } from "../../api/types";
import { AnalysisView, DEFAULT_PARAMS, RECALC_DELAY_MS } from "./AnalysisView";
import type { Selection } from "./graphModel";
import { TEST_GRAPH } from "./testGraph";

vi.mock("../../api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../api/client")>();
  return { ...original, api: { graph: vi.fn(), metadata: vi.fn(), variants: vi.fn(), conformance: vi.fn() } };
});

// Cytoscape benötigt ein echtes Canvas; im Test genügt eine Attrappe mit Klick-Schaltflächen
vi.mock("./ProcessGraph", () => ({
  ProcessGraph: ({
    onSelect,
    settings,
    highlight,
  }: {
    onSelect: (s: Selection) => void;
    settings: { metric: string };
    highlight?: { edges: Set<string> } | null;
  }) => (
    <div data-testid="graph" data-metric={settings.metric} data-highlighted-edges={highlight ? [...highlight.edges].sort().join(",") : ""}>
      <button onClick={() => onSelect({ kind: "node", id: "a0" })}>Knoten wählen</button>
      <button onClick={() => onSelect({ kind: "edge", id: "e1" })}>Kante wählen</button>
    </div>
  ),
}));

// Der Varianten-Explorer hat eigene Tests; hier genügt ein Platzhalter
vi.mock("../variants/VariantExplorer", () => ({
  VariantExplorer: ({ filters, settings }: { filters: unknown[]; settings: { metric: string } }) => (
    <div data-testid="explorer" data-filters={JSON.stringify(filters)} data-metric={settings.metric} />
  ),
}));

const mocked = vi.mocked(api);

const SUMMARY: LogSummary = {
  cases: 10,
  events: 14,
  activities: 2,
  variants: 2,
  start: "2025-03-01T08:00:00",
  end: "2025-03-02T08:00:00",
  attributes: [],
};

export const METADATA: LogMetadata = {
  activities: [
    { value: "Bestellung", count: 10 },
    { value: "Backen", count: 4 },
  ],
  start_activities: [{ value: "Bestellung", count: 10 }],
  end_activities: [
    { value: "Bestellung", count: 6 },
    { value: "Backen", count: 4 },
  ],
  start: "2025-03-01T08:00:00",
  end: "2025-03-02T08:00:30",
  min_case_duration: 60,
  max_case_duration: 7200,
  variants: 2,
  attributes: [
    { name: "Kundentyp", level: "case", type: "text", values: [{ value: "Student", count: 6 }, { value: "Senior", count: 4 }], values_truncated: false, min: null, max: null },
    { name: "Umsatz", level: "case", type: "decimal", values: [], values_truncated: false, min: 10, max: 30 },
    { name: "Ressource", level: "event", type: "text", values: [{ value: "Anna", count: 8 }], values_truncated: false, min: null, max: null },
  ],
};

/** Rendert die Ansicht und öffnet den Reiter „Prozessgraph“ (Startansicht ist der Varianten-Explorer). */
async function renderView() {
  render(<AnalysisView sessionId="s1" summary={SUMMARY} onReset={vi.fn()} />);
  await act(async () => {
    await vi.runOnlyPendingTimersAsync();
  });
  fireEvent.click(screen.getByRole("tab", { name: "Prozessgraph" }));
}

beforeEach(() => {
  vi.useFakeTimers();
  mocked.graph.mockReset().mockResolvedValue(TEST_GRAPH);
  mocked.metadata.mockReset().mockResolvedValue(METADATA);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AnalysisView", () => {
  it("lädt den Graphen mit den Startwerten", async () => {
    await renderView();
    expect(mocked.graph).toHaveBeenCalledTimes(1);
    expect(mocked.graph).toHaveBeenCalledWith("s1", DEFAULT_PARAMS, [], expect.anything());
    expect(screen.getByTestId("graph")).toBeInTheDocument();
    expect(screen.getByText("2/2")).toBeInTheDocument();
  });

  it("berechnet nach Reglerbewegung verzögert neu (nur einmal)", async () => {
    await renderView();
    const slider = screen.getByRole("slider", { name: "Pfade" });
    fireEvent.change(slider, { target: { value: "60" } });
    fireEvent.change(slider, { target: { value: "80" } });
    expect(mocked.graph).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(RECALC_DELAY_MS);
    });
    expect(mocked.graph).toHaveBeenCalledTimes(2);
    expect(mocked.graph).toHaveBeenLastCalledWith(
      "s1",
      { activity_threshold: null, path_threshold: 0.8 },
      [],
      expect.anything(),
    );
    expect(screen.getByText("80 %")).toBeInTheDocument();
  });

  it("startet mit Variante 1 und stellt die Regler nach der Antwort des Servers", async () => {
    mocked.graph.mockResolvedValue({
      ...TEST_GRAPH,
      stats: { ...TEST_GRAPH.stats, activities_shown: 3, activities_total: 4, paths_shown: 1, paths_total: 4 },
    });
    await renderView();
    expect(DEFAULT_PARAMS).toEqual({ activity_threshold: null, path_threshold: null });
    expect(screen.getByRole("slider", { name: "Aktivitäten" })).toHaveValue("75");
    expect(screen.getByRole("slider", { name: "Pfade" })).toHaveValue("25");
    expect(screen.getByRole("button", { name: "Nur Variante 1" })).toBeDisabled();
  });

  it("kehrt mit „Nur Variante 1“ zur Startansicht zurück", async () => {
    await renderView();
    fireEvent.change(screen.getByRole("slider", { name: "Aktivitäten" }), { target: { value: "50" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RECALC_DELAY_MS);
    });
    expect(mocked.graph).toHaveBeenLastCalledWith(
      "s1",
      { activity_threshold: 0.5, path_threshold: null },
      [],
      expect.anything(),
    );

    const button = screen.getByRole("button", { name: "Nur Variante 1" });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RECALC_DELAY_MS);
    });
    expect(mocked.graph).toHaveBeenLastCalledWith("s1", DEFAULT_PARAMS, [], expect.anything());
    expect(button).toBeDisabled();
  });

  it("schaltet die Kennzahl ohne neue Berechnung um", async () => {
    await renderView();
    fireEvent.click(screen.getByRole("radio", { name: "Dauer" }));
    expect(screen.getByTestId("graph")).toHaveAttribute("data-metric", "duration");
    expect(screen.getByRole("combobox", { name: "Art der Dauer" })).toHaveValue("median");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RECALC_DELAY_MS * 2);
    });
    expect(mocked.graph).toHaveBeenCalledTimes(1);
  });

  it("zeigt Details zu Aktivität und Kante", async () => {
    await renderView();
    expect(screen.getByText(/Klicke auf eine Aktivität/)).toBeInTheDocument();

    fireEvent.click(screen.getByText("Knoten wählen"));
    expect(screen.getByRole("heading", { name: "Bestellung" })).toBeInTheDocument();
    expect(screen.getByText("10 von 10")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Backen" })).toBeInTheDocument();

    fireEvent.click(screen.getByText("Kante wählen"));
    expect(screen.getByRole("heading", { name: "Bestellung → Backen" })).toBeInTheDocument();
    expect(screen.getByText("5 Min.")).toBeInTheDocument();
    expect(screen.getByText("1 Std.")).toBeInTheDocument();
  });

  it("wechselt über die Nachfolger-Liste zur nächsten Aktivität", async () => {
    await renderView();
    fireEvent.click(screen.getByText("Knoten wählen"));
    fireEvent.click(screen.getByRole("button", { name: "Backen" }));
    expect(screen.getByRole("heading", { name: "Backen" })).toBeInTheDocument();
  });

  it("zeigt Fehler verständlich an", async () => {
    mocked.graph.mockReset().mockRejectedValue(new Error("Die Sitzung wurde nicht gefunden oder ist abgelaufen."));
    await renderView();
    expect(screen.getByRole("alert")).toHaveTextContent("abgelaufen");
  });
});

describe("AnalysisView – Filter", () => {
  async function openFilters() {
    await renderView();
    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
  }

  async function flush() {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RECALC_DELAY_MS);
    });
  }

  it("zeigt ohne Filter alle Fälle an", async () => {
    await renderView();
    expect(screen.getByText("Alle 10 Fälle")).toBeInTheDocument();
  });

  it("wendet einen Aktivitätsfilter an, zeigt ihn als Etikett und kann ihn entfernen", async () => {
    await openFilters();
    fireEvent.click(screen.getByText("Aktivitäten", { selector: "summary span" }));
    fireEvent.click(screen.getAllByLabelText("Backen")[0]); // Abschnitt „Aktivitäten“
    mocked.graph.mockResolvedValue({ ...TEST_GRAPH, stats: { ...TEST_GRAPH.stats, cases: 4 } });
    fireEvent.click(screen.getAllByRole("button", { name: "Filter anwenden" })[2]);
    await flush();

    const filter = { type: "activities", activities: ["Backen"], mode: "contains_any" };
    expect(mocked.graph).toHaveBeenLastCalledWith("s1", DEFAULT_PARAMS, [filter], expect.anything());
    expect(screen.getByText("Enthält: Backen")).toBeInTheDocument();
    expect(screen.getByText("4 von 10 Fällen (40 %)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filter (1)" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Filter entfernen: Enthält: Backen" }));
    await flush();
    expect(mocked.graph).toHaveBeenLastCalledWith("s1", DEFAULT_PARAMS, [], expect.anything());
  });

  it("rechnet die Falldauer in Sekunden um", async () => {
    await openFilters();
    fireEvent.change(screen.getByLabelText("Höchstens"), { target: { value: "1,5" } });
    fireEvent.change(screen.getByLabelText("Einheit"), { target: { value: "hours" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Filter anwenden" })[4]);
    await flush();
    expect(mocked.graph).toHaveBeenLastCalledWith(
      "s1",
      DEFAULT_PARAMS,
      [{ type: "case_duration", min_seconds: undefined, max_seconds: 5400 }],
      expect.anything(),
    );
    expect(screen.getByText("Falldauer ≤ 1,5 Std.")).toBeInTheDocument();
  });

  it("bietet bei Zahlenattributen einen Bereich an", async () => {
    await openFilters();
    fireEvent.change(screen.getByLabelText("Attribut"), { target: { value: "case:Umsatz" } });
    expect(screen.getByText("Die Werte liegen zwischen 10 und 30.")).toBeInTheDocument();
    const minInputs = screen.getAllByLabelText("Mindestens");
    fireEvent.change(minInputs[minInputs.length - 1], { target: { value: "20" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Filter anwenden" })[5]);
    await flush();
    expect(mocked.graph).toHaveBeenLastCalledWith(
      "s1",
      DEFAULT_PARAMS,
      [{ type: "attribute", attribute: "Umsatz", level: "case", min: 20, max: undefined }],
      expect.anything(),
    );
    expect(screen.getByText("Umsatz: ≥ 20")).toBeInTheDocument();
  });

  it("weist darauf hin, wenn kein Fall übrig bleibt", async () => {
    mocked.graph.mockResolvedValue({ nodes: [], edges: [], stats: { ...TEST_GRAPH.stats, cases: 0, events: 0 } });
    await renderView();
    expect(screen.getByText(/Kein Fall entspricht/)).toBeInTheDocument();
  });
});

describe("AnalysisView – Filterbereich", () => {
  it("zeigt jeden Abschnitt auch nach dem Anwenden eines Filters genau einmal", async () => {
    await renderView();
    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
    const titles = () => Array.from(document.querySelectorAll(".filter-section > summary > span:first-child")).map((e) => e.textContent);
    const expected = ["Zeitraum", "Varianten", "Aktivitäten", "Start- und Endaktivität", "Falldauer", "Attribute"];
    expect(titles()).toEqual(expected);
    fireEvent.click(screen.getAllByRole("button", { name: "Filter anwenden" })[1]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RECALC_DELAY_MS);
    });
    expect(titles()).toEqual(expected);
  });
});

describe("AnalysisView – Reiter", () => {
  it("beginnt mit dem Varianten-Explorer; Reihenfolge Explorer → Prozessgraph → Soll-/Ist-Vergleich", async () => {
    render(<AnalysisView sessionId="s1" summary={SUMMARY} onReset={vi.fn()} />);
    await act(async () => {
      await vi.runOnlyPendingTimersAsync();
    });
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Varianten-Explorer",
      "Prozessgraph",
      "Soll-/Ist-Vergleich",
    ]);
    expect(screen.getByRole("tab", { name: "Varianten-Explorer" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("explorer")).toBeInTheDocument();
    // Fallzahlen in der Filterleiste stehen auch im Explorer zur Verfügung
    expect(screen.getByText("Alle 10 Fälle")).toBeInTheDocument();
  });

  it("zeigt Häufigkeit/Dauer im Explorer in der Werkzeugleiste, getrennt vom Prozessgraphen", async () => {
    render(<AnalysisView sessionId="s1" summary={SUMMARY} onReset={vi.fn()} />);
    await act(async () => {
      await vi.runOnlyPendingTimersAsync();
    });
    expect(screen.getByRole("button", { name: "Ansicht zurücksetzen" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Dauer" }));
    expect(screen.getByTestId("explorer")).toHaveAttribute("data-metric", "duration");

    // Der Prozessgraph behält seine eigene Einstellung
    fireEvent.click(screen.getByRole("tab", { name: "Prozessgraph" }));
    expect(screen.getByRole("radio", { name: "Häufigkeit" })).toHaveAttribute("aria-checked", "true");

    // Zurück im Explorer ist die Einstellung erhalten
    fireEvent.click(screen.getByRole("tab", { name: "Varianten-Explorer" }));
    expect(screen.getByRole("radio", { name: "Dauer" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("explorer")).toHaveAttribute("data-metric", "duration");
  });

  it("gibt die allgemeinen Filter an den Explorer weiter", async () => {
    render(<AnalysisView sessionId="s1" summary={SUMMARY} onReset={vi.fn()} />);
    await act(async () => {
      await vi.runOnlyPendingTimersAsync();
    });
    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Filter anwenden" })[1]);
    expect(JSON.parse(screen.getByTestId("explorer").dataset.filters!)).toEqual([{ type: "variants", top_n: 2 }]);
  });

  it("übergibt die Filter auch an den Soll-/Ist-Vergleich", async () => {
    mocked.conformance.mockResolvedValue({ reference: null, comparisons: [], total_cases: 0, conforming_cases: 0, mean_similarity: 0 });
    await renderView();
    fireEvent.click(screen.getByRole("tab", { name: "Soll-/Ist-Vergleich" }));
    await act(async () => {
      await vi.runOnlyPendingTimersAsync();
    });
    expect(mocked.conformance).toHaveBeenCalledWith("s1", [], null, expect.anything());
    expect(screen.getByRole("heading", { name: /Soll-\/Ist-Vergleich/ })).toBeInTheDocument();
  });
});
