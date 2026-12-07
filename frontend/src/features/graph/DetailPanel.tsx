import type { GraphEdge, GraphNode, GraphResponse } from "../../api/types";
import { texts } from "../../texts/de";
import { formatDuration, formatNumber, formatPercent } from "../../utils/format";
import { neighbours, type Selection } from "./graphModel";

const t = texts.details;

interface Props {
  graph: GraphResponse;
  selection: Selection;
  onSelect: (selection: Selection) => void;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="detail-panel__row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function NodeDetails({ graph, node, onSelect }: { graph: GraphResponse; node: GraphNode; onSelect: Props["onSelect"] }) {
  const { incoming, outgoing } = neighbours(graph, node.id);
  if (node.type !== "activity") {
    const text = node.type === "start" ? t.casesStartHere : t.casesEndHere;
    return (
      <>
        <h3>{node.label}</h3>
        <p>{text(formatNumber(node.cases))}</p>
      </>
    );
  }
  const list = (items: typeof incoming, empty: string) =>
    items.length === 0 ? (
      <p className="muted">{empty}</p>
    ) : (
      <ul className="detail-panel__list">
        {items.map(({ edge, node: other }) => (
          <li key={edge.id}>
            <button type="button" className="button button--link" onClick={() => onSelect({ kind: "node", id: other.id })}>
              {other.label}
            </button>
            <span className="muted">{formatNumber(edge.frequency)}×</span>
          </li>
        ))}
      </ul>
    );
  return (
    <>
      <h3>{node.label}</h3>
      <dl>
        <Row label={t.frequency} value={`${formatNumber(node.frequency)}×`} />
        <Row label={t.cases} value={`${formatNumber(node.cases)} von ${formatNumber(graph.stats.cases)}`} />
        <Row label={t.caseShare} value={formatPercent(node.case_share)} />
      </dl>
      <h4>{t.predecessors}</h4>
      {list(incoming, t.none)}
      <h4>{t.successors}</h4>
      {list(outgoing, t.none)}
    </>
  );
}

function EdgeDetails({ graph, edge }: { graph: GraphResponse; edge: GraphEdge }) {
  const label = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? "";
  return (
    <>
      <h3>
        {label(edge.source)} → {label(edge.target)}
      </h3>
      <dl>
        <Row label={t.frequency} value={`${formatNumber(edge.frequency)}×`} />
        {edge.duration && (
          <>
            <Row label={t.mean} value={formatDuration(edge.duration.mean)} />
            <Row label={t.median} value={formatDuration(edge.duration.median)} />
            <Row label={t.min} value={formatDuration(edge.duration.min)} />
            <Row label={t.max} value={formatDuration(edge.duration.max)} />
          </>
        )}
      </dl>
      {!edge.duration && <p className="muted">{t.noDuration}</p>}
      {edge.duration && <p className="muted">{t.durationExplanation}</p>}
    </>
  );
}

/** Detailbereich zum ausgewählten Knoten bzw. zur ausgewählten Kante */
export function DetailPanel({ graph, selection, onSelect }: Props) {
  const node = selection?.kind === "node" ? graph.nodes.find((n) => n.id === selection.id) : undefined;
  const edge = selection?.kind === "edge" ? graph.edges.find((e) => e.id === selection.id) : undefined;
  return (
    <aside className="detail-panel" aria-label={t.heading}>
      <h2 className="detail-panel__heading">{t.heading}</h2>
      {node && <NodeDetails graph={graph} node={node} onSelect={onSelect} />}
      {edge && <EdgeDetails graph={graph} edge={edge} />}
      {!node && !edge && <p className="muted">{t.empty}</p>}
    </aside>
  );
}
