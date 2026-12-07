import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { api } from "../../api/client";
import type { LogSummary } from "../../api/types";
import { AnalysisView, DEFAULT_PARAMS, RECALC_DELAY_MS } from "./AnalysisView";
import type { Selection } from "./graphModel";
import { TEST_GRAPH } from "./testGraph";

vi.mock("../../api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../api/client")>();
  return { ...original, api: { graph: vi.fn() } };
});

// Cytoscape benötigt ein echtes Canvas; im Test genügt eine Attrappe mit Klick-Schaltflächen
vi.mock("./ProcessGraph", () => ({
  ProcessGraph: ({ onSelect, settings }: { onSelect: (s: Selection) => void; settings: { metric: string } }) => (
    <div data-testid="graph" data-metric={settings.metric}>
      <button onClick={() => onSelect({ kind: "node", id: "a0" })}>Knoten wählen</button>
      <button onClick={() => onSelect({ kind: "edge", id: "e1" })}>Kante wählen</button>
    </div>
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

async function renderView() {
  render(<AnalysisView sessionId="s1" summary={SUMMARY} onReset={vi.fn()} />);
  await act(async () => {
    await vi.runOnlyPendingTimersAsync();
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  mocked.graph.mockReset().mockResolvedValue(TEST_GRAPH);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AnalysisView", () => {
  it("lädt den Graphen mit den Startwerten", async () => {
    await renderView();
    expect(mocked.graph).toHaveBeenCalledTimes(1);
    expect(mocked.graph).toHaveBeenCalledWith("s1", DEFAULT_PARAMS, expect.anything());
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
      { activity_threshold: 1, path_threshold: 0.8 },
      expect.anything(),
    );
    expect(screen.getByText("80 %")).toBeInTheDocument();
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
