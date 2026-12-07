/** Zoom-Berechnungen für die Buttons + / − / Einpassen (ohne Cytoscape, damit testbar) */

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 3;
/** Faktor je Klick auf + bzw. − */
export const ZOOM_STEP = 1.25;
/** Toleranz beim Vergleich mit den Grenzen (Rundungsfehler) */
const EPSILON = 1e-6;

export interface Point {
  x: number;
  y: number;
}

export interface Viewport {
  zoom: number;
  pan: Point;
}

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  w: number;
  h: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const canZoomIn = (zoom: number) => zoom < MAX_ZOOM - EPSILON;
export const canZoomOut = (zoom: number) => zoom > MIN_ZOOM + EPSILON;

/**
 * Neuer Ausschnitt nach einem Klick auf + (direction 1) oder − (direction -1).
 * Der Punkt `center` (Bildschirmkoordinaten, z. B. Mitte des Graphen) bleibt an seiner Stelle.
 */
export function stepZoom(viewport: Viewport, direction: 1 | -1, center: Point): Viewport {
  const zoom = clamp(viewport.zoom * ZOOM_STEP ** direction, MIN_ZOOM, MAX_ZOOM);
  // Graphkoordinate unter dem Mittelpunkt bleibt nach dem Zoomen unter dem Mittelpunkt
  const modelX = (center.x - viewport.pan.x) / viewport.zoom;
  const modelY = (center.y - viewport.pan.y) / viewport.zoom;
  return { zoom, pan: { x: center.x - modelX * zoom, y: center.y - modelY * zoom } };
}

/**
 * Ausschnitt, der den ganzen Graphen mit Rand zeigt. Kleine Graphen werden höchstens
 * bis `maxZoom` vergrößert, damit sie nicht riesig erscheinen.
 */
export function fitAll(box: BoundingBox, width: number, height: number, padding: number, maxZoom: number): Viewport {
  const fit = Math.min((width - 2 * padding) / Math.max(box.w, 1), (height - 2 * padding) / Math.max(box.h, 1));
  const zoom = clamp(fit, MIN_ZOOM, Math.min(maxZoom, MAX_ZOOM));
  return {
    zoom,
    pan: { x: width / 2 - ((box.x1 + box.x2) / 2) * zoom, y: height / 2 - ((box.y1 + box.y2) / 2) * zoom },
  };
}
