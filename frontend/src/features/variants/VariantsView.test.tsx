import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { api } from "../../api/client";
import { VARIANTS } from "./testVariants";
import { VariantsView } from "./VariantsView";

vi.mock("../../api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../api/client")>();
  return { ...original, api: { variants: vi.fn() } };
});

const mocked = vi.mocked(api);

beforeEach(() => {
  mocked.variants.mockReset().mockResolvedValue({ variants: VARIANTS, total_cases: 10 });
});

describe("VariantsView", () => {
  it("listet Varianten mit Anteil, kumuliertem Anteil und Aktivitätsfolge", async () => {
    render(<VariantsView sessionId="s1" filters={[]} onApplyFilter={vi.fn()} onShowInGraph={vi.fn()} />);
    expect(await screen.findByText("Variante 1")).toBeInTheDocument();
    expect(screen.getByText("3 Varianten in 10 Fällen.")).toBeInTheDocument();
    expect(screen.getByText("Die Top 3 Varianten decken 100 % der Fälle ab.")).toBeInTheDocument();
    expect(screen.getByText("60 %")).toBeInTheDocument();
    expect(screen.getByText("kumuliert 90 %")).toBeInTheDocument();
    expect(screen.getByText("Durchlaufzeit (Median): 50 Min.")).toBeInTheDocument();
    expect(screen.getAllByText("Backen")).toHaveLength(3);
    expect(mocked.variants).toHaveBeenCalledWith("s1", [], expect.anything());
  });

  it("übernimmt ausgewählte Varianten als Filter", async () => {
    const onApplyFilter = vi.fn();
    render(<VariantsView sessionId="s1" filters={[]} onApplyFilter={onApplyFilter} onShowInGraph={vi.fn()} />);
    await screen.findByText("Variante 1");
    const apply = screen.getByRole("button", { name: /Varianten auswählen/ });
    expect(apply).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Variante 1 auswählen"));
    fireEvent.click(screen.getByLabelText("Variante 3 auswählen"));
    fireEvent.click(screen.getByRole("button", { name: "Als Filter übernehmen (2)" }));
    expect(onApplyFilter).toHaveBeenCalledWith({ type: "variants", variant_ids: ["v1", "v3"] });
  });

  it("meldet die gewählte Variante zum Hervorheben im Graphen", async () => {
    const onShowInGraph = vi.fn();
    render(<VariantsView sessionId="s1" filters={[]} onApplyFilter={vi.fn()} onShowInGraph={onShowInGraph} />);
    await screen.findByText("Variante 1");
    fireEvent.click(screen.getAllByRole("button", { name: "Im Graphen zeigen" })[1]);
    expect(onShowInGraph).toHaveBeenCalledWith(VARIANTS[1]);
  });
});
