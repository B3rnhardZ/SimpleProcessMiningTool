import { describe, expect, it } from "vitest";
import { bentCurve, CLEARANCE, edgeBend, isBackEdge, MIN_BACK_BEND, type Box, type Point } from "./edgeRouting";

/** Knoten (120 × 46) um einen Mittelpunkt */
const box = (x: number, y: number): Box => ({ x1: x - 60, y1: y - 23, x2: x + 60, y2: y + 23 });

const clear = (points: Point[], boxes: Box[]) =>
  points.every((p) =>
    boxes.every((b) => p.x <= b.x1 - CLEARANCE || p.x >= b.x2 + CLEARANCE || p.y <= b.y1 - CLEARANCE || p.y >= b.y2 + CLEARANCE),
  );

describe("edgeRouting", () => {
  it("lässt Kanten ohne Hindernis unverändert", () => {
    expect(edgeBend({ source: { x: 0, y: 0 }, target: { x: 0, y: 140 }, obstacles: [box(300, 70)], hasReverse: false })).toBeNull();
  });

  it("biegt eine Kante, die durch einen Knoten liefe, um diesen herum", () => {
    const source = { x: 0, y: 0 };
    const target = { x: 0, y: 280 };
    const obstacles = [box(0, 140)];
    const bend = edgeBend({ source, target, obstacles, hasReverse: false });
    expect(bend).not.toBeNull();
    expect(clear(bentCurve(source, target, bend!), obstacles)).toBe(true);
  });

  it("führt Rücksprünge als Bogen rechts vorbei, auch ohne Hindernis", () => {
    const source = { x: 0, y: 140 };
    const target = { x: 0, y: 0 };
    expect(isBackEdge(source, target)).toBe(true);
    const bend = edgeBend({ source, target, obstacles: [], hasReverse: false })!;
    expect(Math.abs(bend)).toBeGreaterThanOrEqual(MIN_BACK_BEND);
    const middle = bentCurve(source, target, bend)[24];
    expect(middle.x).toBeGreaterThan(0);
  });

  it("überlässt Hin- und Rückweg zwischen Nachbarn der normalen Darstellung", () => {
    expect(edgeBend({ source: { x: 0, y: 140 }, target: { x: 0, y: 0 }, obstacles: [], hasReverse: true })).toBeNull();
  });

  it("führt einen langen Rücksprung an mehreren Knoten vorbei", () => {
    const source = { x: 0, y: 420 };
    const target = { x: 0, y: 0 };
    const obstacles = [box(0, 140), box(0, 280), box(-150, 280)];
    const bend = edgeBend({ source, target, obstacles, hasReverse: true })!;
    expect(clear(bentCurve(source, target, bend), obstacles)).toBe(true);
    expect(bentCurve(source, target, bend)[24].x).toBeGreaterThan(0);
  });
});
