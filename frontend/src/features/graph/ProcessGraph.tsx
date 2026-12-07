import cytoscape, { type Core, type EventObject, type StylesheetJson } from "cytoscape";
import dagre from "cytoscape-dagre";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { GraphResponse } from "../../api/types";
import { formatDuration, formatNumber, formatPercent } from "../../utils/format";
import { GRAPH_COLORS, toEdgeData, toNodeData, type Highlight, type MetricSettings, type Selection } from "./graphModel";

cytoscape.use(dagre);

/** Leserichtung des Graphen: "TB" = oben nach unten (wie im Celonis Process Explorer), "LR" = links nach rechts */
const GRAPH_DIRECTION = "TB";
/** Kleinster Zoom beim Einpassen; darunter wird die Schrift unlesbar */
const MIN_READABLE_ZOOM = 0.75;
const PADDING = 30;

/**
 * Passt den Graphen in die Ansicht. Ist er dafür zu groß, bleibt die Schrift lesbar und die
 * Ansicht beginnt oben (beim Start); der Rest lässt sich durch Verschieben erreichen.
 */
function fitReadable(cy: Core) {
  if (cy.elements().empty()) return;
  cy.fit(undefined, PADDING);
  if (cy.zoom() >= MIN_READABLE_ZOOM) return;
  cy.zoom(MIN_READABLE_ZOOM);
  const box = cy.elements().boundingBox();
  const zoom = cy.zoom();
  cy.pan({
    x: cy.width() / 2 - ((box.x1 + box.x2) / 2) * zoom,
    y: PADDING - box.y1 * zoom,
  });
}

export interface ProcessGraphHandle {
  fit: () => void;
}

interface Props {
  graph: GraphResponse;
  settings: MetricSettings;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  /** Pfad einer Variante hervorheben; alle übrigen Elemente werden abgeblendet */
  highlight?: Highlight | null;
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
export function ProcessGraph({ graph, settings, selection, onSelect, highlight = null, ref }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const graphRef = useRef(graph);
  const onSelectRef = useRef(onSelect);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  graphRef.current = graph;
  onSelectRef.current = onSelect;

  useImperativeHandle(ref, () => ({ fit: () => cyRef.current && fitReadable(cyRef.current) }), []);

  // Cytoscape einmalig anlegen
  useEffect(() => {
    const cy = cytoscape({
      container: containerRef.current,
      style: STYLE,
      minZoom: 0.1,
      maxZoom: 3,
      wheelSensitivity: 0.3,
      boxSelectionEnabled: false,
    });
    cyRef.current = cy;

    const showHover = (event: EventObject) => {
      const target = event.target;
      const kind = target.isNode() ? "node" : "edge";
      const position = event.renderedPosition ?? target.renderedMidpoint?.();
      setHover({ x: position.x, y: position.y, lines: hoverLines(graphRef.current, kind, target.id()) });
    };
    cy.on("mouseover", "node, edge", showHover);
    cy.on("mousemove", "node, edge", showHover);
    cy.on("mouseout", "node, edge", () => setHover(null));
    cy.on("tap", (event) => {
      if (event.target === cy) onSelectRef.current(null);
      else onSelectRef.current({ kind: event.target.isNode() ? "node" : "edge", id: event.target.id() });
    });
    cy.on("pan zoom", () => setHover(null));

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, []);

  // Neuer Graph: Elemente ersetzen und neu anordnen
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().remove();
      cy.add([
        ...toNodeData(graph).map((data) => ({ group: "nodes" as const, data })),
        ...toEdgeData(graph, settings).map((data) => ({ group: "edges" as const, data })),
      ]);
    });
    cy.layout({
      name: "dagre",
      rankDir: GRAPH_DIRECTION,
      nodeSep: 50,
      rankSep: 70,
      edgeSep: 15,
      fit: false,
      stop: () => fitReadable(cy),
    } as cytoscape.LayoutOptions).run();
    // settings bewusst nicht als Abhängigkeit: ein Kennzahlwechsel braucht kein neues Layout
  }, [graph]);

  // Kennzahl gewechselt: nur Beschriftung und Darstellung der Kanten anpassen
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      for (const data of toEdgeData(graph, settings)) cy.getElementById(data.id).data(data);
    });
  }, [graph, settings]);

  // Auswahl von außen (z. B. Klick in der Detailansicht) übernehmen
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().unselect();
    if (selection) cy.getElementById(selection.id).select();
  }, [selection, graph]);

  // Variantenpfad hervorheben
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass("faded highlighted");
      if (!highlight) return;
      cy.nodes().forEach((node) => {
        node.addClass(highlight.nodes.has(node.id()) ? "highlighted" : "faded");
      });
      cy.edges().forEach((edge) => {
        edge.addClass(highlight.edges.has(edge.id()) ? "highlighted" : "faded");
      });
    });
  }, [highlight, graph]);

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
    </div>
  );
}
