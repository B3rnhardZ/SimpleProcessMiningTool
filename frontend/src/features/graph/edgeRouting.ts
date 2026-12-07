/**
 * Feinjustierung der Kantenführung (Spezifikation F3): Kanten, die quer durch andere Knoten
 * laufen würden, und Rücksprünge werden seitlich ausgebogen.
 *
 * Gerechnet wird mit den Knotenpositionen nach dem Layout (Leserichtung oben → unten). Eine
 * ausgebogene Kante wird in Cytoscape als „unbundled-bezier“ mit zwei Kontrollpunkten gleicher
 * Ausbiegung gezeichnet; diese Form wird hier nachgebildet, um Überschneidungen zu prüfen.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface EdgeGeometry {
  source: Point;
  target: Point;
  /** Knoten, die die Kante nicht schneiden soll (ohne Quell- und Zielknoten) */
  obstacles: Box[];
  /** Es gibt auch die Gegenrichtung (Cytoscape biegt das Paar dann bereits auseinander) */
  hasReverse: boolean;
}

/** Lage der beiden Kontrollpunkte entlang der Kante */
export const BEND_WEIGHTS: [number, number] = [0.25, 0.75];
/** Mindestabstand zwischen Kante und fremdem Knoten */
export const CLEARANCE = 12;
/** Ausbiegung eines Rücksprungs, auch wenn nichts im Weg steht */
export const MIN_BACK_BEND = 45;
const STEP = 15;
const MAX_BEND = 900;
const SAMPLES = 24;

/** Ein Rücksprung führt zu einem weiter oben liegenden Knoten. */
export function isBackEdge(source: Point, target: Point): boolean {
  return target.y < source.y - 1;
}

/** Senkrechte zur Kante, wie Cytoscape sie für „control-point-distances“ verwendet */
function normal(source: Point, target: Point): Point {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: -dy / length, y: dx / length };
}

/** Punkte entlang der ausgebogenen Kante (zwei aneinandergesetzte quadratische Bézierkurven) */
export function bentCurve(source: Point, target: Point, bend: number): Point[] {
  const n = normal(source, target);
  const along = (w: number) => ({
    x: source.x + (target.x - source.x) * w + n.x * bend,
    y: source.y + (target.y - source.y) * w + n.y * bend,
  });
  const c1 = along(BEND_WEIGHTS[0]);
  const c2 = along(BEND_WEIGHTS[1]);
  const middle = { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 };
  const quad = (a: Point, c: Point, b: Point, t: number) => ({
    x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t ** 2 * b.x,
    y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t ** 2 * b.y,
  });
  const points: Point[] = [];
  for (let i = 0; i <= SAMPLES; i++) points.push(quad(source, c1, middle, i / SAMPLES));
  for (let i = 1; i <= SAMPLES; i++) points.push(quad(middle, c2, target, i / SAMPLES));
  return points;
}

function hits(points: Point[], boxes: Box[]): boolean {
  return boxes.some((b) =>
    points.some(
      (p) => p.x > b.x1 - CLEARANCE && p.x < b.x2 + CLEARANCE && p.y > b.y1 - CLEARANCE && p.y < b.y2 + CLEARANCE,
    ),
  );
}

/**
 * Ausbiegung der Kante (Abstand der Kontrollpunkte von der Geraden, mit Vorzeichen für die Seite)
 * oder `null`, wenn die normale Darstellung genügt.
 */
export function edgeBend({ source, target, obstacles, hasReverse }: EdgeGeometry): number | null {
  const back = isBackEdge(source, target);
  const blocked = hits(bentCurve(source, target, 0), obstacles);
  if (!blocked && (!back || hasReverse)) return null;

  // Vorzeichen, bei dem die Kante nach rechts ausbiegt; Rücksprünge laufen bevorzugt rechts vorbei
  const right = normal(source, target).x >= 0 ? 1 : -1;
  const sides = back ? [right, -right] : [-right, right];
  const start = back ? MIN_BACK_BEND : STEP;
  for (let bend = start; bend <= MAX_BEND; bend += STEP) {
    for (const side of sides) {
      if (!hits(bentCurve(source, target, side * bend), obstacles)) return side * bend;
    }
  }
  // Kein freier Weg gefunden: Rücksprung trotzdem als Bogen, sonst normale Darstellung
  return back ? right * MIN_BACK_BEND : null;
}
