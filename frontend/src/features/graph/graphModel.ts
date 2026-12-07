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

export interface Highlight {
  nodes: Set<string>;
  edges: Set<string>;
  /** Übergänge der Variante, die im aktuellen Graphen nicht zu sehen sind (Regler, Projektion) */
  hiddenTransitions: number;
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
