import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { InfoTooltip, placeBubble } from "./InfoTooltip";

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect;

describe("InfoTooltip", () => {
  it("zeigt die Blase bei Hover und verbirgt sie danach", () => {
    render(<InfoTooltip term="Filter" text="Erklärung" />);
    const bubble = screen.getByRole("tooltip", { hidden: true });
    expect(bubble).not.toBeVisible();
    fireEvent.mouseEnter(screen.getByRole("button").parentElement!);
    expect(bubble).toBeVisible();
    fireEvent.mouseLeave(screen.getByRole("button").parentElement!);
    expect(bubble).not.toBeVisible();
  });

  it("zeigt die Blase bei Tastaturfokus und schließt sie mit Escape", () => {
    render(<InfoTooltip term="Filter" text="Erklärung" />);
    const button = screen.getByRole("button", { name: "Was bedeutet Filter?" });
    const bubble = screen.getByRole("tooltip", { hidden: true });
    fireEvent.focus(button);
    expect(bubble).toBeVisible();
    expect(button).toHaveAccessibleDescription("Erklärung");
    fireEvent.keyDown(button, { key: "Escape" });
    expect(bubble).not.toBeVisible();
  });

  it("rendert die Blase außerhalb von Containern mit Scrollbereich", () => {
    const { container } = render(
      <div style={{ overflow: "auto" }}>
        <InfoTooltip term="Filter" text="Erklärung" />
      </div>,
    );
    expect(container).not.toContainElement(screen.getByRole("tooltip", { hidden: true }));
  });
});

describe("placeBubble", () => {
  const bubble = { width: 200, height: 60 };

  it("setzt die Blase mittig über das Symbol", () => {
    expect(placeBubble(rect(500, 300, 16, 16), bubble, 1200)).toEqual({ top: 300 - 6 - 60, left: 508 - 100 });
  });

  it("klappt nach unten, wenn oben zu wenig Platz ist", () => {
    expect(placeBubble(rect(500, 20, 16, 16), bubble, 1200).top).toBe(36 + 6);
  });

  it("hält Abstand zum linken und rechten Fensterrand", () => {
    expect(placeBubble(rect(10, 300, 16, 16), bubble, 1200).left).toBe(8);
    expect(placeBubble(rect(1180, 300, 16, 16), bubble, 1200).left).toBe(1200 - 8 - 200);
  });
});
