/**
 * Reine Funktionen, die die Graph-Antwort des Backends für die Darstellung aufbereiten.
 * Bewusst ohne Cytoscape-Abhängigkeit, damit sie einfach testbar sind.
 */
import type { GraphEdge, GraphNode, GraphResponse } from "../../api/types";
import { formatDuration, formatNumber } from "../../utils/format";

export type Metric = "frequency" | "duration";
export type DurationStat = "mean" | "median";

export interface MetricSettings {
  metric: Metric;
  durationStat: DurationStat;
}

export type Selection = { kind: "node" | "edge"; id: string } | null;

/** Farben des Graphen; entsprechen den Design-Tokens in styles/tokens.css. */
export const GRAPH_COLORS = {
  nodeLow: "#e6eefd",
  nodeHigh: "#2563eb",
  nodeBorder: "#9db6ea",
  textDark: "#1f2633",
  textLight: "#ffffff",
  edgeLow: "#a7b1c2",
  edgeHigh: "#2563eb",
  durationHigh: "#dc2626",
  start: "#16a34a",
  end: "#1c2434",
  selected: "#ea8a0c",
  added: "#16a34a",
} as const;

export interface NodeData {
  id: string;
  label: string;
  type: GraphNode["type"];
  /** Häufigkeit relativ zur häufigsten Aktivität, 0–1 */
  weight: number;
  color: string;
  textColor: string;
  width: number;
}

export interface EdgeData {
  id: string;
  source: string;
  target: string;
  label: string;
  /** Wert der gewählten Kennzahl relativ zum Maximum, 0–1 */
  weight: number;
  width: number;
  color: string;
  /** Start-/Endkanten haben keine Dauer */
  hasValue: boolean;
}

/** Lineare Interpolation zwischen zwei Hex-Farben */
export function mixColor(from: string, to: string, ratio: number): string {
  const t = Math.min(1, Math.max(0, ratio));
  const a = parseInt(from.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const channel = (shift: number) => {
    const x = (a >> shift) & 0xff;
    const y = (b >> shift) & 0xff;
    return Math.round(x + (y - x) * t);
  };
  return `#${[16, 8, 0].map((s) => channel(s).toString(16).padStart(2, "0")).join("")}`;
}

export function edgeValue(edge: GraphEdge, settings: MetricSettings): number | null {
  if (settings.metric === "frequency") return edge.frequency;
  return edge.duration ? edge.duration[settings.durationStat] : null;
}

export function edgeLabel(edge: GraphEdge, settings: MetricSettings): string {
  const value = edgeValue(edge, settings);
  if (value === null) return "";
  return settings.metric === "frequency" ? formatNumber(value) : formatDuration(value);
}

export function toNodeData(graph: GraphResponse): NodeData[] {
  const activities = graph.nodes.filter((n) => n.type === "activity");
  const max = Math.max(1, ...activities.map((n) => n.frequency));
  return graph.nodes.map((node) => {
    if (node.type !== "activity") {
      return {
        id: node.id,
        label: node.label,
        type: node.type,
        weight: 1,
        color: node.type === "start" ? GRAPH_COLORS.start : GRAPH_COLORS.end,
        textColor: GRAPH_COLORS.textDark,
        width: 26,
      };
    }
    // Wurzel-Skala, damit auch seltene Aktivitäten sichtbar eingefärbt sind
    const weight = Math.sqrt(node.frequency / max);
    return {
      id: node.id,
      label: `${node.label}\n${formatNumber(node.frequency)}`,
      type: node.type,
      weight,
      color: mixColor(GRAPH_COLORS.nodeLow, GRAPH_COLORS.nodeHigh, weight),
      textColor: weight > 0.6 ? GRAPH_COLORS.textLight : GRAPH_COLORS.textDark,
      width: Math.min(240, Math.max(130, node.label.length * 7 + 28)),
    };
  });
}

export function toEdgeData(graph: GraphResponse, settings: MetricSettings): EdgeData[] {
  const values = graph.edges.map((e) => edgeValue(e, settings));
  const max = Math.max(1e-9, ...values.map((v) => v ?? 0));
  const highColor = settings.metric === "frequency" ? GRAPH_COLORS.edgeHigh : GRAPH_COLORS.durationHigh;
  return graph.edges.map((edge, i) => {
    const value = values[i];
    const weight = value === null ? 0 : value / max;
    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: edgeLabel(edge, settings),
      weight,
      width: value === null ? 1 : 1 + 7 * weight,
      color: mixColor(GRAPH_COLORS.edgeLow, highColor, weight),
      hasValue: value !== null,
    };
  });
}

/** Menge von Knoten- und Kanten-IDs eines Graphen */
export interface ElementSet {
  nodes: Set<string>;
  edges: Set<string>;
}

export interface Highlight extends ElementSet {
  /** Übergänge der Variante, die im aktuellen Graphen nicht zu sehen sind (Regler, Projektion) */
  hiddenTransitions: number;
}

// --- Vergleich zweier Graphen (Varianten-Explorer) ----------------------------

/** Platzhalter für Start und Ende in Pfad-Schlüsseln (können nicht mit Aktivitätsnamen kollidieren) */
const START = "\u0000start";
const END = "\u0000end";

/** Inhalt eines Graphen, unabhängig von den (wechselnden) Server-IDs */
export interface GraphSignature {
  activities: Set<string>;
  /** „Quelle\u0001Ziel“ */
  paths: Set<string>;
}

const pathKey = (source: string, target: string) => `${source}\u0001${target}`;

function nodeName(node: { type: string; label: string }): string {
  if (node.type === "start") return START;
  if (node.type === "end") return END;
  return node.label;
}

export function graphSignature(graph: GraphResponse): GraphSignature {
  const name = new Map(graph.nodes.map((n) => [n.id, nodeName(n)]));
  return {
    activities: new Set(graph.nodes.filter((n) => n.type === "activity").map((n) => n.label)),
    paths: new Set(graph.edges.map((e) => pathKey(name.get(e.source)!, name.get(e.target)!))),
  };
}

/** Aktivitäten und Pfade einer einzelnen Variante (Start → … → Ende) */
export function variantSignature(activities: string[]): GraphSignature {
  const sequence = [START, ...activities, END];
  const paths = new Set<string>();
  for (let i = 0; i < sequence.length - 1; i++) paths.add(pathKey(sequence[i], sequence[i + 1]));
  return { activities: new Set(activities), paths };
}

export interface Path {
  source: string;
  target: string;
}

export interface GraphDiff {
  addedActivities: string[];
  addedPaths: Path[];
  removedActivities: string[];
  removedPaths: Path[];
}

const displayName = (name: string) => (name === START ? "Start" : name === END ? "Ende" : name);

function toPath(key: string): Path {
  const [source, target] = key.split("\u0001");
  return { source: displayName(source), target: displayName(target) };
}

/** Was ist im neuen Graphen hinzugekommen bzw. weggefallen? */
export function diffGraphs(before: GraphSignature, after: GraphSignature): GraphDiff {
  const minus = (a: Set<string>, b: Set<string>) => [...a].filter((x) => !b.has(x));
  return {
    addedActivities: minus(after.activities, before.activities),
    addedPaths: minus(after.paths, before.paths).map(toPath),
    removedActivities: minus(before.activities, after.activities),
    removedPaths: minus(before.paths, after.paths).map(toPath),
  };
}

/** IDs der Elemente des Graphen, die laut Vergleich neu sind (für die grüne Markierung) */
export function addedElements(graph: GraphResponse, diff: GraphDiff): ElementSet {
  const activities = new Set(diff.addedActivities);
  const paths = new Set(diff.addedPaths.map((p) => `${p.source}\u0001${p.target}`));
  const label = new Map(graph.nodes.map((n) => [n.id, n.label]));
  return {
    nodes: new Set(graph.nodes.filter((n) => n.type === "activity" && activities.has(n.label)).map((n) => n.id)),
    edges: new Set(
      graph.edges.filter((e) => paths.has(`${label.get(e.source)}\u0001${label.get(e.target)}`)).map((e) => e.id),
    ),
  };
}

/** Wie viele Aktivitäten und Pfade würde eine Variante dem Graphen hinzufügen? */
export function previewVariant(current: GraphSignature, activities: string[]): { activities: number; paths: number } {
  const diff = diffGraphs(current, variantSignature(activities));
  return { activities: diff.addedActivities.length, paths: diff.addedPaths.length };
}

/** Knoten und Kanten, die den Pfad einer Variante im Graphen bilden (Start → … → Ende). */
export function variantHighlight(graph: GraphResponse, activities: string[]): Highlight {
  const idByLabel = new Map(graph.nodes.filter((n) => n.type === "activity").map((n) => [n.label, n.id]));
  const start = graph.nodes.find((n) => n.type === "start")?.id;
  const end = graph.nodes.find((n) => n.type === "end")?.id;
  const edgeByPair = new Map(graph.edges.map((e) => [`${e.source}→${e.target}`, e.id]));

  const path = [start, ...activities.map((a) => idByLabel.get(a)), end];
  const nodes = new Set(path.filter((id): id is string => id !== undefined));
  const edges = new Set<string>();
  let hidden = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const edge = path[i] && path[i + 1] ? edgeByPair.get(`${path[i]}→${path[i + 1]}`) : undefined;
    if (edge) edges.add(edge);
    else hidden += 1;
  }
  return { nodes, edges, hiddenTransitions: hidden };
}

/** Vorgänger und Nachfolger eines Knotens mit Häufigkeiten, häufigste zuerst. */
export function neighbours(graph: GraphResponse, nodeId: string) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const sort = (edges: GraphEdge[]) => [...edges].sort((a, b) => b.frequency - a.frequency);
  return {
    incoming: sort(graph.edges.filter((e) => e.target === nodeId)).map((e) => ({ edge: e, node: byId.get(e.source)! })),
    outgoing: sort(graph.edges.filter((e) => e.source === nodeId)).map((e) => ({ edge: e, node: byId.get(e.target)! })),
  };
}
