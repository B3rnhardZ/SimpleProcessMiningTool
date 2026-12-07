import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { api } from "../../api/client";
import type { ConformanceResponse } from "../../api/types";
import { VARIANTS } from "../variants/testVariants";
import { ConformanceView } from "./ConformanceView";

vi.mock("../../api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../api/client")>();
  return { ...original, api: { conformance: vi.fn() } };
});

const mocked = vi.mocked(api);
const noDeviations = { missing: [], extra: [], repeated: [], swapped: [] };

const RESULT: ConformanceResponse = {
  reference: VARIANTS[0],
  total_cases: 10,
  conforming_cases: 6,
  mean_similarity: 0.9,
  comparisons: [
    { variant: VARIANTS[0], similarity: 1, is_reference: true, deviations: noDeviations, steps: [] },
    {
      variant: VARIANTS[1],
      similarity: 0.8,
      is_reference: false,
      deviations: { ...noDeviations, missing: ["Backen"] },
      steps: [
        { kind: "match", activity: "Bestellung" },
        { kind: "missing", activity: "Backen" },
        { kind: "match", activity: "Lieferung" },
      ],
    },
    {
      variant: VARIANTS[2],
      similarity: 0.86,
      is_reference: false,
      deviations: { ...noDeviations, repeated: ["Backen"] },
      steps: [
        { kind: "match", activity: "Bestellung" },
        { kind: "match", activity: "Backen" },
        { kind: "repeated", activity: "Backen" },
        { kind: "match", activity: "Lieferung" },
      ],
    },
  ],
};

beforeEach(() => {
  mocked.conformance.mockReset().mockResolvedValue(RESULT);
});

describe("ConformanceView", () => {
  it("zeigt Kennzahlen, Soll-Prozess und Abweichungen", async () => {
    render(<ConformanceView sessionId="s1" filters={[]} referenceId={null} onReferenceChange={vi.fn()} />);
    expect(await screen.findByText("Soll-Prozess")).toBeInTheDocument();
    expect(mocked.conformance).toHaveBeenCalledWith("s1", [], null, expect.anything());
    expect(screen.getByText("(60 %)")).toBeInTheDocument();
    expect(screen.getByText("90 %")).toBeInTheDocument();
    expect(screen.getByText("80 % Übereinstimmung")).toBeInTheDocument();
    expect(screen.getByText("Fehlt:")).toBeInTheDocument();
    expect(screen.getByText("Wiederholt:")).toBeInTheDocument();
    // Referenz selbst steht nicht in der Liste der Abweichungen
    expect(screen.getAllByText(/^Variante \d$/).map((e) => e.textContent)).toEqual(["Variante 2", "Variante 3"]);
  });

  it("zeigt den schrittweisen Vergleich auf Wunsch", async () => {
    render(<ConformanceView sessionId="s1" filters={[]} referenceId={null} onReferenceChange={vi.fn()} />);
    await screen.findByText("Soll-Prozess");
    fireEvent.click(screen.getAllByRole("button", { name: "Vergleich anzeigen" })[0]);
    expect(screen.getByTitle("Backen – Fehlt")).toBeInTheDocument();
  });

  it("meldet eine neue Referenzvariante", async () => {
    const onReferenceChange = vi.fn();
    render(<ConformanceView sessionId="s1" filters={[]} referenceId={null} onReferenceChange={onReferenceChange} />);
    await screen.findByText("Soll-Prozess");
    fireEvent.change(screen.getByLabelText("Referenzvariante (Soll-Prozess)"), { target: { value: "v2" } });
    expect(onReferenceChange).toHaveBeenCalledWith("v2");
  });

  it("fordert die Daten mit der gewählten Referenz an", async () => {
    render(<ConformanceView sessionId="s1" filters={[]} referenceId="v2" onReferenceChange={vi.fn()} />);
    await screen.findByText("Soll-Prozess");
    expect(mocked.conformance).toHaveBeenCalledWith("s1", [], "v2", expect.anything());
  });
});
