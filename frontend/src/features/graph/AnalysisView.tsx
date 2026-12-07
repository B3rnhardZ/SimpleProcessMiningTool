import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import type { FilterSpec, GraphParams, LogMetadata, LogSummary } from "../../api/types";
import { InfoTooltip } from "../../components/InfoTooltip";
import { ErrorMessage } from "../../components/Notices";
import { ConformanceView } from "../conformance/ConformanceView";
import { FilterBar } from "../filters/FilterBar";
import { removeFilter, upsertFilter } from "../filters/filterModel";
import { FilterPanel } from "../filters/FilterPanel";
import "../filters/filters.css";
import { VariantExplorer } from "../variants/VariantExplorer";
import { texts } from "../../texts/de";
import { formatNumber } from "../../utils/format";
import { DetailPanel } from "./DetailPanel";
import { MetricToggle, ThresholdSliders } from "./GraphControls";
import type { MetricSettings, Selection } from "./graphModel";
import { ProcessGraph, type ProcessGraphHandle } from "./ProcessGraph";
import { useGraph } from "./useGraph";
import "./graph.css";

export { RECALC_DELAY_MS } from "./useGraph";

/** Startansicht: genau die häufigste Variante; die Regler blenden weitere Aktivitäten und Pfade ein */
export const DEFAULT_PARAMS: GraphParams = { activity_threshold: null, path_threshold: null };

type Tab = "variants" | "graph" | "conformance";
/** Reihenfolge der Reiter; der erste ist die Startansicht */
const TABS: Tab[] = ["variants", "graph", "conformance"];

interface Props {
  sessionId: string;
  summary: LogSummary;
  onReset: () => void;
}

const t = texts.graph;

const DEFAULT_SETTINGS: MetricSettings = { metric: "frequency", durationStat: "median" };

export function AnalysisView({ sessionId, summary, onReset }: Props) {
  const [tab, setTab] = useState<Tab>(TABS[0]);
  const [params, setParams] = useState<GraphParams>(DEFAULT_PARAMS);
  const [filters, setFilters] = useState<FilterSpec[]>([]);
  const [metadata, setMetadata] = useState<LogMetadata | null>(null);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  // Häufigkeit/Dauer wird je Reiter getrennt gewählt
  const [settings, setSettings] = useState<MetricSettings>(DEFAULT_SETTINGS);
  const [explorerSettings, setExplorerSettings] = useState<MetricSettings>(DEFAULT_SETTINGS);
  const [explorerHasGraph, setExplorerHasGraph] = useState(false);
  const explorerGraphRef = useRef<ProcessGraphHandle>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const graphRef = useRef<ProcessGraphHandle>(null);
  // Graph des Reiters „Prozessgraph“; liefert auch die Fallzahlen für die Filterleiste
  const { graph, loading, error } = useGraph(sessionId, params, filters);

  useEffect(() => {
    let active = true;
    api
      .metadata(sessionId)
      .then((result) => active && setMetadata(result))
      .catch((e) => active && setMetadataError(e instanceof ApiError ? e.message : String(e)));
    return () => {
      active = false;
    };
  }, [sessionId]);

  // Auswahl verwerfen, wenn das Element im neuen Graphen nicht mehr vorkommt
  useEffect(() => {
    if (!graph) return;
    setSelection((current) => {
      if (!current) return null;
      const list = current.kind === "node" ? graph.nodes : graph.edges;
      return list.some((item) => item.id === current.id) ? current : null;
    });
  }, [graph]);

  const empty = graph !== null && graph.stats.cases === 0;

  return (
    <div className="analysis">
      <div className="analysis__toolbar">
        <div className="analysis__title">
          <div className="tabs" role="tablist" aria-label={texts.tabs.label}>
            {TABS.map((id) => (
              <span key={id} className="tabs__item">
                <button
                  type="button"
                  role="tab"
                  id={`tab-${id}`}
                  aria-selected={tab === id}
                  aria-controls={`panel-${id}`}
                  className={`tabs__tab${tab === id ? " tabs__tab--active" : ""}`}
                  onClick={() => setTab(id)}
                >
                  {texts.tabs[id]}
                </button>
                {id === "graph" && tab === "graph" && <InfoTooltip term={t.heading} text={texts.glossary.dfg} />}
              </span>
            ))}
          </div>
          <span className="muted">
            {formatNumber(summary.cases)} {texts.summary.cases} · {formatNumber(summary.events)} {texts.summary.events} ·{" "}
            {formatNumber(summary.variants)} {texts.summary.variants}
          </span>
        </div>
        <div className="analysis__actions">
          <button
            type="button"
            className={`button${showFilters ? " button--active" : ""}`}
            aria-expanded={showFilters}
            onClick={() => setShowFilters((v) => !v)}
            disabled={!metadata}
          >
            {texts.filters.toggle(filters.length)}
          </button>
          {tab === "graph" && (
            <>
              <MetricToggle settings={settings} onChange={setSettings} />
              <button type="button" className="button" onClick={() => graphRef.current?.fit()} disabled={!graph || empty}>
                {t.resetView}
              </button>
            </>
          )}
          {tab === "variants" && (
            <>
              <MetricToggle settings={explorerSettings} onChange={setExplorerSettings} />
              <button
                type="button"
                className="button"
                onClick={() => explorerGraphRef.current?.fit()}
                disabled={!explorerHasGraph}
              >
                {t.resetView}
              </button>
            </>
          )}
          <button type="button" className="button" onClick={onReset}>
            {texts.common.newFile}
          </button>
        </div>
      </div>

      <FilterBar
        filters={filters}
        stats={graph?.stats ?? null}
        onRemove={(key) => setFilters((f) => removeFilter(f, key))}
        onClear={() => setFilters([])}
      />
      <ErrorMessage message={error ?? metadataError} />

      <div className="analysis__body">
        {showFilters && metadata && (
          <FilterPanel
            metadata={metadata}
            filters={filters}
            onApply={(spec) => setFilters((f) => upsertFilter(f, spec))}
            onRemove={(key) => setFilters((f) => removeFilter(f, key))}
          />
        )}

        {tab === "variants" && (
          <div className="analysis__panel" role="tabpanel" id="panel-variants" aria-labelledby="tab-variants">
            <VariantExplorer
              sessionId={sessionId}
              filters={filters}
              settings={explorerSettings}
              graphRef={explorerGraphRef}
              onGraphShown={setExplorerHasGraph}
            />
          </div>
        )}

        {tab === "graph" && (
          <>
            <div className="analysis__graph" role="tabpanel" id="panel-graph" aria-labelledby="tab-graph">
              {graph && (
                <ProcessGraph ref={graphRef} graph={graph} settings={settings} selection={selection} onSelect={setSelection} />
              )}
              {empty && <div className="analysis__empty">{texts.filters.noCases}</div>}
              {loading && <div className="analysis__loading">{t.calculating}</div>}
              <ThresholdSliders
                activityThreshold={params.activity_threshold}
                pathThreshold={params.path_threshold}
                onActivityChange={(v) => setParams((p) => ({ ...p, activity_threshold: v }))}
                onPathChange={(v) => setParams((p) => ({ ...p, path_threshold: v }))}
                onTopVariant={() => setParams(DEFAULT_PARAMS)}
                stats={graph?.stats ?? null}
              />
              <p className="analysis__hint">{t.hint}</p>
            </div>
            {graph && <DetailPanel graph={graph} selection={selection} onSelect={setSelection} />}
          </>
        )}

        {tab === "conformance" && (
          <div className="analysis__panel" role="tabpanel" id="panel-conformance" aria-labelledby="tab-conformance">
            <ConformanceView
              sessionId={sessionId}
              filters={filters}
              referenceId={referenceId}
              onReferenceChange={setReferenceId}
            />
          </div>
        )}
      </div>
    </div>
  );
}
