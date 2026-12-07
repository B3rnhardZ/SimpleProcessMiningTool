import { describe, expect, it } from "vitest";
import { canZoomIn, canZoomOut, fitAll, MAX_ZOOM, MIN_ZOOM, stepZoom, ZOOM_STEP } from "./zoom";

const center = { x: 400, y: 300 };

describe("stepZoom", () => {
  it("vergrößert und verkleinert um den festen Faktor", () => {
    const start = { zoom: 1, pan: { x: 0, y: 0 } };
    expect(stepZoom(start, 1, center).zoom).toBeCloseTo(ZOOM_STEP);
    expect(stepZoom(start, -1, center).zoom).toBeCloseTo(1 / ZOOM_STEP);
  });

  it("hält den Punkt in der Mitte an seiner Stelle", () => {
    const start = { zoom: 0.8, pan: { x: 50, y: -20 } };
    const next = stepZoom(start, 1, center);
    const modelBefore = { x: (center.x - start.pan.x) / start.zoom, y: (center.y - start.pan.y) / start.zoom };
    expect(modelBefore.x * next.zoom + next.pan.x).toBeCloseTo(center.x);
    expect(modelBefore.y * next.zoom + next.pan.y).toBeCloseTo(center.y);
  });

  it("bleibt innerhalb der Grenzen", () => {
    expect(stepZoom({ zoom: 2.9, pan: { x: 0, y: 0 } }, 1, center).zoom).toBe(MAX_ZOOM);
    expect(stepZoom({ zoom: 0.11, pan: { x: 0, y: 0 } }, -1, center).zoom).toBe(MIN_ZOOM);
  });
});

describe("canZoomIn / canZoomOut", () => {
  it("sperrt den Button an der jeweiligen Grenze", () => {
    expect(canZoomIn(MAX_ZOOM)).toBe(false);
    expect(canZoomIn(1)).toBe(true);
    expect(canZoomOut(MIN_ZOOM)).toBe(false);
    expect(canZoomOut(1)).toBe(true);
  });
});

describe("fitAll", () => {
  it("zeigt einen großen Graphen vollständig und zentriert", () => {
    const box = { x1: 0, y1: 0, x2: 400, y2: 2000, w: 400, h: 2000 };
    const view = fitAll(box, 800, 600, 30, 1.25);
    expect(view.zoom).toBeCloseTo((600 - 60) / 2000);
    // Oberkante und Unterkante liegen innerhalb des Fensters (mit Rand)
    expect(box.y1 * view.zoom + view.pan.y).toBeCloseTo(30);
    expect(box.y2 * view.zoom + view.pan.y).toBeCloseTo(570);
    expect(((box.x1 + box.x2) / 2) * view.zoom + view.pan.x).toBeCloseTo(400);
  });

  it("vergrößert kleine Graphen höchstens bis maxZoom", () => {
    const box = { x1: 0, y1: 0, x2: 100, y2: 100, w: 100, h: 100 };
    expect(fitAll(box, 800, 600, 30, 1.25).zoom).toBe(1.25);
  });

  it("verkleinert nicht unter den kleinsten Zoom", () => {
    const box = { x1: 0, y1: 0, x2: 100, y2: 100000, w: 100, h: 100000 };
    expect(fitAll(box, 800, 600, 30, 1.25).zoom).toBe(MIN_ZOOM);
  });
});
