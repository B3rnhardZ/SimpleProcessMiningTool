import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import type { GraphParams, GraphResponse, LogSummary } from "../../api/types";
import { InfoTooltip } from "../../components/InfoTooltip";
import { ErrorMessage } from "../../components/Notices";
import { texts } from "../../texts/de";
import { formatNumber } from "../../utils/format";
import { DetailPanel } from "./DetailPanel";
import { MetricToggle, ThresholdSliders } from "./GraphControls";
import type { MetricSettings, Selection } from "./graphModel";
import { ProcessGraph, type ProcessGraphHandle } from "./ProcessGraph";
import "./graph.css";

/** Startwerte: alle Aktivitäten, aber nur die häufigsten Pfade – sonst wird es schnell unübersichtlich */
export const DEFAULT_PARAMS: GraphParams = { activity_threshold: 1, path_threshold: 0.3 };
/** Wartezeit nach dem letzten Reglerzug, bevor neu berechnet wird */
export const RECALC_DELAY_MS = 250;

interface Props {
  sessionId: string;
  summary: LogSummary;
  onReset: () => void;
}

const t = texts.graph;

export function AnalysisView({ sessionId, summary, onReset }: Props) {
  const [params, setParams] = useState<GraphParams>(DEFAULT_PARAMS);
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [settings, setSettings] = useState<MetricSettings>({ metric: "frequency", durationStat: "median" });
  const [selection, setSelection] = useState<Selection>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const graphRef = useRef<ProcessGraphHandle>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const result = await api.graph(sessionId, params, { signal: controller.signal });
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
        setError(e instanceof ApiError ? e.message : String(e));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, graph ? RECALC_DELAY_MS : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // graph nur für die Verzögerung relevant, soll keine neue Anfrage auslösen
  }, [sessionId, params]);

  return (
    <div className="analysis">
      <div className="analysis__toolbar">
        <div className="analysis__title">
          <h1>
            {t.heading}
            <InfoTooltip term={t.heading} text={texts.glossary.dfg} />
          </h1>
          <span className="muted">
            {formatNumber(summary.cases)} {texts.summary.cases} · {formatNumber(summary.events)} {texts.summary.events} ·{" "}
            {formatNumber(summary.variants)} {texts.summary.variants}
          </span>
        </div>
        <div className="analysis__actions">
          <MetricToggle settings={settings} onChange={setSettings} />
          <button type="button" className="button" onClick={() => graphRef.current?.fit()} disabled={!graph}>
            {t.resetView}
          </button>
          <button type="button" className="button" onClick={onReset}>
            {texts.common.newFile}
          </button>
        </div>
      </div>

      <ErrorMessage message={error} />

      <div className="analysis__body">
        <div className="analysis__graph">
          {graph && (
            <ProcessGraph ref={graphRef} graph={graph} settings={settings} selection={selection} onSelect={setSelection} />
          )}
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
      </div>
    </div>
  );
}
