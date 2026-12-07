import { useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import type { FilterSpec, GraphParams, GraphResponse, LogMetadata, LogSummary, VariantInfo } from "../../api/types";
import { InfoTooltip } from "../../components/InfoTooltip";
import { ErrorMessage } from "../../components/Notices";
import { ConformanceView } from "../conformance/ConformanceView";
import { FilterBar } from "../filters/FilterBar";
import { removeFilter, upsertFilter } from "../filters/filterModel";
import { FilterPanel } from "../filters/FilterPanel";
import "../filters/filters.css";
import { VariantsView } from "../variants/VariantsView";
import { texts } from "../../texts/de";
import { formatNumber } from "../../utils/format";
import { DetailPanel } from "./DetailPanel";
import { MetricToggle, ThresholdSliders } from "./GraphControls";
import { variantHighlight, type MetricSettings, type Selection } from "./graphModel";
import { ProcessGraph, type ProcessGraphHandle } from "./ProcessGraph";
import "./graph.css";

/** Startwerte: alle Aktivitäten, aber nur die häufigsten Pfade – sonst wird es schnell unübersichtlich */
export const DEFAULT_PARAMS: GraphParams = { activity_threshold: 1, path_threshold: 0.3 };
/** Wartezeit nach dem letzten Reglerzug, bevor neu berechnet wird */
export const RECALC_DELAY_MS = 250;

type Tab = "graph" | "variants" | "conformance";
const TABS: Tab[] = ["graph", "variants", "conformance"];

interface Props {
  sessionId: string;
  summary: LogSummary;
  onReset: () => void;
}

const t = texts.graph;
const errorText = (e: unknown) => (e instanceof ApiError ? e.message : String(e));

export function AnalysisView({ sessionId, summary, onReset }: Props) {
  const [tab, setTab] = useState<Tab>("graph");
  const [params, setParams] = useState<GraphParams>(DEFAULT_PARAMS);
  const [filters, setFilters] = useState<FilterSpec[]>([]);
  const [metadata, setMetadata] = useState<LogMetadata | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [settings, setSettings] = useState<MetricSettings>({ metric: "frequency", durationStat: "median" });
  const [selection, setSelection] = useState<Selection>(null);
  const [highlighted, setHighlighted] = useState<VariantInfo | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const graphRef = useRef<ProcessGraphHandle>(null);

  useEffect(() => {
    let active = true;
    api
      .metadata(sessionId)
      .then((result) => active && setMetadata(result))
      .catch((e) => active && setError(errorText(e)));
    return () => {
      active = false;
    };
  }, [sessionId]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const result = await api.graph(sessionId, params, filters, { signal: controller.signal });
        setGraph(result);
        setError(null);
        // Auswahl verwerfen, wenn das Element im neuen Graphen nicht mehr vorkommt
        setSelection((current) => {
          if (!current) return null;
          const list = current.kind === "node" ? result.nodes : result.edges;
          return list.some((item) => item.id === current.id) ? current : null;
        });
      } catch (e) {
        if (controller.signal.aborted) return;
        setError(errorText(e));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, graph ? RECALC_DELAY_MS : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // graph nur für die Verzögerung relevant, soll keine neue Anfrage auslösen
  }, [sessionId, params, filters]);

  const changeFilters = (update: (current: FilterSpec[]) => FilterSpec[]) => {
    setFilters(update);
    // Hervorgehobene Variante kann nach dem Filtern fehlen
    setHighlighted(null);
  };

  const highlight = useMemo(
    () => (graph && highlighted ? variantHighlight(graph, highlighted.activities) : null),
    [graph, highlighted],
  );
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
          <button type="button" className="button" onClick={onReset}>
            {texts.common.newFile}
          </button>
        </div>
      </div>

      <FilterBar
        filters={filters}
        stats={graph?.stats ?? null}
        onRemove={(key) => changeFilters((f) => removeFilter(f, key))}
        onClear={() => changeFilters(() => [])}
      />
      <ErrorMessage message={error} />

      <div className="analysis__body">
        {showFilters && metadata && (
          <FilterPanel
            metadata={metadata}
            filters={filters}
            onApply={(spec) => changeFilters((f) => upsertFilter(f, spec))}
            onRemove={(key) => changeFilters((f) => removeFilter(f, key))}
          />
        )}

        {tab === "graph" && (
          <>
            <div className="analysis__graph" role="tabpanel" id="panel-graph" aria-labelledby="tab-graph">
              {graph && (
                <ProcessGraph
                  ref={graphRef}
                  graph={graph}
                  settings={settings}
                  selection={selection}
                  onSelect={setSelection}
                  highlight={highlight}
                />
              )}
              {highlighted && highlight && (
                <div className="analysis__highlight" role="status">
                  <span>{texts.variants.highlighted(highlighted.rank, formatNumber(highlighted.cases))}</span>
                  {highlight.hiddenTransitions > 0 && <span className="muted">{texts.variants.hiddenTransitions}</span>}
                  <button type="button" className="button button--link" onClick={() => setHighlighted(null)}>
                    {texts.variants.clearHighlight}
                  </button>
                </div>
              )}
              {empty && <div className="analysis__empty">{texts.filters.noCases}</div>}
              {loading && <div className="analysis__loading">{t.calculating}</div>}
              <ThresholdSliders
                activityThreshold={params.activity_threshold}
                pathThreshold={params.path_threshold}
                onActivityChange={(v) => setParams((p) => ({ ...p, activity_threshold: v }))}
                onPathChange={(v) => setParams((p) => ({ ...p, path_threshold: v }))}
                stats={graph?.stats ?? null}
              />
              <p className="analysis__hint">{t.hint}</p>
            </div>
            {graph && <DetailPanel graph={graph} selection={selection} onSelect={setSelection} />}
          </>
        )}

        {tab === "variants" && (
          <div className="analysis__panel" role="tabpanel" id="panel-variants" aria-labelledby="tab-variants">
            <VariantsView
              sessionId={sessionId}
              filters={filters}
              onApplyFilter={(spec) => changeFilters((f) => upsertFilter(f, spec))}
              onShowInGraph={(variant) => {
                setHighlighted(variant);
                setSelection(null);
                setTab("graph");
              }}
            />
          </div>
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
