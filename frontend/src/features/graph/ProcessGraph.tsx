import cytoscape, { type Core, type EventObject, type StylesheetJson } from "cytoscape";
import dagre from "cytoscape-dagre";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { GraphNode, GraphResponse } from "../../api/types";
import { texts } from "../../texts/de";
import { formatDuration, formatNumber, formatPercent } from "../../utils/format";
import { BEND_WEIGHTS, edgeBend, type Box } from "./edgeRouting";
import {
  GRAPH_COLORS,
  toEdgeData,
  toNodeData,
  type ElementSet,
  type Highlight,
  type MetricSettings,
  type Selection,
} from "./graphModel";
import { canZoomIn, canZoomOut, fitAll, MAX_ZOOM, MIN_ZOOM, stepZoom, type Viewport } from "./zoom";

cytoscape.use(dagre);

/** Leserichtung des Graphen: "TB" = oben nach unten (wie im Celonis Process Explorer), "LR" = links nach rechts */
const GRAPH_DIRECTION = "TB";
/** Kleinster Zoom beim Einpassen; darunter wird die Schrift unlesbar */
const MIN_READABLE_ZOOM = 0.75;
/** Größter Zoom beim Einpassen, damit kleine Graphen nicht riesig werden */
const MAX_FIT_ZOOM = 1.25;
const PADDING = 30;
const ANIMATION_MS = 450;
/** Dauer der Zoom-Animation bei + / − / Einpassen */
const ZOOM_ANIMATION_MS = 150;
/** Abstände im Layout: großzügig, damit Kanten zwischen den Knoten Platz finden (F3, Kantenführung) */
const LAYOUT_SPACING = { nodeSep: 70, rankSep: 90, edgeSep: 25 };
const ROUTING_STYLE = "curve-style control-point-distances control-point-weights edge-distances";

/** Normale Kantenführung wiederherstellen (vor einem neuen Layout) */
function resetRouting(cy: Core) {
  cy.edges().removeStyle(ROUTING_STYLE);
}

/**
 * Kanten, die durch fremde Knoten laufen würden, und Rücksprünge seitlich ausbiegen.
 * Läuft nach dem Layout, wenn alle Knoten an ihrem endgültigen Platz stehen.
 */
function applyRouting(cy: Core) {
  const boxes = new Map<string, Box>();
  cy.nodes().forEach((n) => {
    boxes.set(n.id(), n.boundingBox({ includeLabels: true, includeOverlays: false }));
  });
  cy.batch(() => {
    cy.edges().forEach((edge) => {
      const source = edge.source();
      const target = edge.target();
      if (source.same(target)) return; // Schleifen zeichnet Cytoscape selbst
      const obstacles = [...boxes].filter(([id]) => id !== source.id() && id !== target.id()).map(([, box]) => box);
      const bend = edgeBend({
        source: source.position(),
        target: target.position(),
        obstacles,
        hasReverse: target.edgesTo(source).nonempty(),
      });
      if (bend === null) return;
      edge.style({
        "curve-style": "unbundled-bezier",
        "edge-distances": "node-position",
        "control-point-distances": [bend, bend],
        "control-point-weights": BEND_WEIGHTS,
      });
    });
  });
}

/**
 * Passt den Graphen in die Ansicht. Ist er dafür zu groß, bleibt die Schrift lesbar und die
 * Ansicht beginnt oben (beim Start); der Rest lässt sich durch Verschieben erreichen.
 */
function fitReadable(cy: Core, animate = false) {
  if (cy.elements().empty()) return;
  const box = cy.elements().boundingBox();
  const width = cy.width();
  const height = cy.height();
  const fitZoom = Math.min((width - 2 * PADDING) / Math.max(box.w, 1), (height - 2 * PADDING) / Math.max(box.h, 1));
  const zoom = Math.min(MAX_FIT_ZOOM, Math.max(MIN_READABLE_ZOOM, fitZoom));
  const pan = {
    x: width / 2 - ((box.x1 + box.x2) / 2) * zoom,
    // passt der Graph nicht ganz hinein, beginnt die Ansicht oben
    y: fitZoom < MIN_READABLE_ZOOM ? PADDING - box.y1 * zoom : height / 2 - ((box.y1 + box.y2) / 2) * zoom,
  };
  if (animate) cy.animate({ zoom, pan }, { duration: ANIMATION_MS / 1.5 });
  else cy.viewport({ zoom, pan });
}

/**
 * Stabile Element-IDs aus den Aktivitätsnamen. Die IDs des Servers hängen von der Reihenfolge ab
 * und ändern sich zwischen zwei Graphen; für schrittweise Aktualisierung und Animation muss
 * dieselbe Aktivität aber dasselbe Element bleiben.
 */
function nodeKey(node: GraphNode): string {
  return node.type === "activity" ? `a:${node.label}` : node.type;
}

export interface ProcessGraphHandle {
  fit: () => void;
}

interface Props {
  graph: GraphResponse;
  settings: MetricSettings;
  selection?: Selection;
  onSelect?: (selection: Selection) => void;
  /** Pfad einer Variante hervorheben; alle übrigen Elemente werden abgeblendet */
  highlight?: Highlight | null;
  /** Neu hinzugekommene Elemente (grün markiert) */
  marked?: ElementSet | null;
  /** Änderungen als sichtbares Gleiten in die neue Anordnung darstellen */
  animate?: boolean;
  ref?: Ref<ProcessGraphHandle>;
}

interface HoverInfo {
  x: number;
  y: number;
  lines: string[];
}

const STYLE: StylesheetJson = [
  {
    selector: "node",
    style: {
      label: "data(label)",
      "text-wrap": "wrap",
      "text-valign": "center",
      "text-halign": "center",
      "font-family": "Segoe UI, system-ui, sans-serif",
      "font-size": 12,
      "line-height": 1.5,
      color: "data(textColor)",
      "background-color": "data(color)",
    },
  },
  {
    selector: 'node[type = "activity"]',
    style: {
      shape: "round-rectangle",
      width: "data(width)",
      height: 46,
      "text-max-width": "data(width)",
      "border-width": 1,
      "border-color": GRAPH_COLORS.nodeBorder,
    },
  },
  {
    selector: 'node[type = "start"], node[type = "end"]',
    style: {
      shape: "ellipse",
      width: "data(width)",
      height: "data(width)",
      "text-valign": "bottom",
      "text-margin-y": 6,
      color: GRAPH_COLORS.textDark,
    },
  },
  {
    selector: "edge",
    style: {
      "curve-style": "bezier",
      width: "data(width)",
      "line-color": "data(color)",
      "target-arrow-color": "data(color)",
      "target-arrow-shape": "triangle",
      "arrow-scale": 0.9,
      label: "data(label)",
      "font-size": 11,
      color: GRAPH_COLORS.textDark,
      "text-background-color": "#ffffff",
      "text-background-opacity": 0.85,
      "text-background-padding": "2px",
      "text-rotation": "none",
    },
  },
  { selector: "edge[!hasValue]", style: { "line-style": "dashed" } },
  { selector: "node.added", style: { "border-width": 4, "border-color": GRAPH_COLORS.added } },
  {
    selector: "edge.added",
    style: { "line-color": GRAPH_COLORS.added, "target-arrow-color": GRAPH_COLORS.added, width: 5, "z-index": 9 },
  },
  {
    selector: "node:selected",
    style: { "border-width": 3, "border-color": GRAPH_COLORS.selected },
  },
  {
    selector: "edge:selected",
    style: { "line-color": GRAPH_COLORS.selected, "target-arrow-color": GRAPH_COLORS.selected },
  },
  { selector: ".faded", style: { opacity: 0.15 } },
  {
    selector: "edge.highlighted",
    style: {
      "line-color": GRAPH_COLORS.selected,
      "target-arrow-color": GRAPH_COLORS.selected,
      width: 5,
      "z-index": 10,
    },
  },
  { selector: "node.highlighted", style: { "border-width": 3, "border-color": GRAPH_COLORS.selected } },
];

function hoverLines(graph: GraphResponse, kind: "node" | "edge", id: string): string[] {
  if (kind === "node") {
    const node = graph.nodes.find((n) => n.id === id);
    if (!node) return [];
    if (node.type !== "activity") return [`${node.label}: ${formatNumber(node.cases)} Fälle`];
    return [
      node.label,
      `${formatNumber(node.frequency)}× ausgeführt`,
      `in ${formatNumber(node.cases)} Fällen (${formatPercent(node.case_share)})`,
    ];
  }
  const edge = graph.edges.find((e) => e.id === id);
  if (!edge) return [];
  const label = (nodeId: string) => graph.nodes.find((n) => n.id === nodeId)?.label ?? "";
  const lines = [`${label(edge.source)} → ${label(edge.target)}`, `${formatNumber(edge.frequency)}× durchlaufen`];
  if (edge.duration) lines.push(`Dauer Ø ${formatDuration(edge.duration.mean)}, Median ${formatDuration(edge.duration.median)}`);
  return lines;
}

/** Interaktiver Prozessgraph (Zoomen, Verschieben, Hover, Auswahl). */
export function ProcessGraph({
  graph,
  settings,
  selection = null,
  onSelect,
  highlight = null,
  marked = null,
  animate = false,
  ref,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const graphRef = useRef(graph);
  const onSelectRef = useRef(onSelect);
  // Zuordnung Server-ID ↔ stabile Element-ID
  const idToKeyRef = useRef(new Map<string, string>());
  const keyToIdRef = useRef(new Map<string, string>());
  const [hover, setHover] = useState<HoverInfo | null>(null);
  // Aktueller Zoom, um + / − an den Grenzen zu sperren
  const [zoom, setZoom] = useState(1);
  graphRef.current = graph;
  onSelectRef.current = onSelect;

  useImperativeHandle(ref, () => ({ fit: () => cyRef.current && fitReadable(cyRef.current) }), []);

  // Cytoscape einmalig anlegen
  useEffect(() => {
    const cy = cytoscape({
      container: containerRef.current,
      style: STYLE,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      wheelSensitivity: 0.3,
      boxSelectionEnabled: false,
    });
    cyRef.current = cy;
    const originalId = (key: string) => keyToIdRef.current.get(key) ?? key;

    const showHover = (event: EventObject) => {
      const target = event.target;
      const kind = target.isNode() ? "node" : "edge";
      const position = event.renderedPosition ?? target.renderedMidpoint?.();
      setHover({ x: position.x, y: position.y, lines: hoverLines(graphRef.current, kind, originalId(target.id())) });
    };
    cy.on("mouseover", "node, edge", showHover);
    cy.on("mousemove", "node, edge", showHover);
    cy.on("mouseout", "node, edge", () => setHover(null));
    cy.on("tap", (event) => {
      if (!onSelectRef.current) return;
      if (event.target === cy) onSelectRef.current(null);
      else onSelectRef.current({ kind: event.target.isNode() ? "node" : "edge", id: originalId(event.target.id()) });
    });
    cy.on("pan zoom", () => setHover(null));
    cy.on("zoom", () => setZoom(cy.zoom()));

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, []);

  // Neuer Graph: Elemente schrittweise aktualisieren und neu anordnen
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const keyOfNode = new Map(graph.nodes.map((n) => [n.id, nodeKey(n)]));
    const keyOfEdge = new Map(graph.edges.map((e) => [e.id, `${keyOfNode.get(e.source)}→${keyOfNode.get(e.target)}`]));
    idToKeyRef.current = new Map([...keyOfNode, ...keyOfEdge]);
    keyToIdRef.current = new Map([...idToKeyRef.current].map(([id, key]) => [key, id]));

    const nodes = toNodeData(graph).map((d) => ({ ...d, id: keyOfNode.get(d.id)! }));
    const edges = toEdgeData(graph, settings).map((d) => ({
      ...d,
      id: keyOfEdge.get(d.id)!,
      source: keyOfNode.get(d.source)!,
      target: keyOfNode.get(d.target)!,
    }));
    const keys = new Set([...nodes, ...edges].map((d) => d.id));
    const hadElements = cy.elements().nonempty();

    cy.batch(() => {
      cy.elements().filter((el) => !keys.has(el.id())).remove();
      const center = hadElements ? cy.elements().boundingBox() : null;
      for (const data of nodes) {
        const existing = cy.getElementById(data.id);
        if (existing.nonempty()) {
          existing.data(data);
          continue;
        }
        // Neue Knoten erscheinen beim Vorgänger und gleiten von dort an ihren Platz
        const predecessor = edges.find((e) => e.target === data.id && cy.getElementById(e.source).nonempty());
        const position = predecessor
          ? { ...cy.getElementById(predecessor.source).position() }
          : center
            ? { x: (center.x1 + center.x2) / 2, y: (center.y1 + center.y2) / 2 }
            : { x: 0, y: 0 };
        cy.add({ group: "nodes", data, position });
      }
      for (const data of edges) {
        const existing = cy.getElementById(data.id);
        if (existing.nonempty()) existing.data(data);
        else cy.add({ group: "edges", data });
      }
    });

    const animated = animate && hadElements;
    resetRouting(cy);
    cy.layout({
      name: "dagre",
      rankDir: GRAPH_DIRECTION,
      ...LAYOUT_SPACING,
      fit: false,
      animate: animated,
      animationDuration: ANIMATION_MS,
      stop: () => {
        if (cy.destroyed()) return;
        applyRouting(cy);
        fitReadable(cy, animated);
      },
    } as cytoscape.LayoutOptions).run();
    // settings bewusst nicht als Abhängigkeit: ein Kennzahlwechsel braucht kein neues Layout
  }, [graph]);

  // Kennzahl gewechselt: nur Beschriftung und Darstellung der Kanten anpassen
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      for (const data of toEdgeData(graph, settings)) {
        const key = idToKeyRef.current.get(data.id);
        if (!key) continue;
        const { id: _id, source: _source, target: _target, ...visual } = data;
        cy.getElementById(key).data(visual);
      }
    });
  }, [graph, settings]);

  // Auswahl von außen (z. B. Klick in der Detailansicht) übernehmen
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().unselect();
    const key = selection ? idToKeyRef.current.get(selection.id) : undefined;
    if (key) cy.getElementById(key).select();
  }, [selection, graph]);

  // Variantenpfad hervorheben und neue Elemente markieren
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const toKeys = (ids: Set<string>) =>
      new Set([...ids].map((id) => idToKeyRef.current.get(id)).filter((k): k is string => k !== undefined));
    cy.batch(() => {
      cy.elements().removeClass("faded highlighted added");
      if (marked) {
        const keys = toKeys(new Set([...marked.nodes, ...marked.edges]));
        cy.elements().filter((el) => keys.has(el.id())).addClass("added");
      }
      if (highlight) {
        const keys = toKeys(new Set([...highlight.nodes, ...highlight.edges]));
        cy.elements().forEach((el) => {
          el.addClass(keys.has(el.id()) ? "highlighted" : "faded");
        });
      }
    });
  }, [highlight, marked, graph]);

  /** Ausschnitt kurz animiert ändern; eine noch laufende Animation springt vorher an ihr Ende */
  const moveTo = (cy: Core, viewport: Viewport) => {
    cy.stop(true, true);
    cy.animate(viewport, { duration: ZOOM_ANIMATION_MS });
  };
  const zoomBy = (direction: 1 | -1) => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.stop(true, true);
    const center = { x: cy.width() / 2, y: cy.height() / 2 };
    moveTo(cy, stepZoom({ zoom: cy.zoom(), pan: cy.pan() }, direction, center));
  };
  const fitWhole = () => {
    const cy = cyRef.current;
    if (!cy || cy.elements().empty()) return;
    moveTo(cy, fitAll(cy.elements().boundingBox(), cy.width(), cy.height(), PADDING, MAX_FIT_ZOOM));
  };

  return (
    <div className="process-graph">
      <div ref={containerRef} className="process-graph__canvas" data-testid="graph-canvas" />
      {hover && hover.lines.length > 0 && (
        <div className="process-graph__hover" style={{ left: hover.x + 14, top: hover.y + 14 }}>
          {hover.lines.map((line, i) => (
            <div key={i} className={i === 0 ? "process-graph__hover-title" : undefined}>
              {line}
            </div>
          ))}
        </div>
      )}
      <div className="zoom-controls" role="group" aria-label={texts.graph.zoom.label}>
        <button
          type="button"
          className="zoom-controls__button"
          aria-label={texts.graph.zoom.in}
          title={texts.graph.zoom.in}
          onClick={() => zoomBy(1)}
          disabled={!canZoomIn(zoom)}
        >
          +
        </button>
        <button
          type="button"
          className="zoom-controls__button"
          aria-label={texts.graph.zoom.out}
          title={texts.graph.zoom.out}
          onClick={() => zoomBy(-1)}
          disabled={!canZoomOut(zoom)}
        >
          −
        </button>
        <button
          type="button"
          className="zoom-controls__button"
          aria-label={texts.graph.zoom.fit}
          title={texts.graph.zoom.fit}
          onClick={fitWhole}
        >
          ⤢
        </button>
      </div>
    </div>
  );
}
