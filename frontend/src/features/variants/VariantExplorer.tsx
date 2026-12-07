import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../api/client";
import type { FilterSpec, GraphParams, VariantInfo } from "../../api/types";
import { ActivityChip, ActivitySequence } from "../../components/ActivityChip";
import { InfoTooltip } from "../../components/InfoTooltip";
import { ErrorMessage } from "../../components/Notices";
import { texts } from "../../texts/de";
import { formatDuration, formatNumber, formatPercent } from "../../utils/format";
import { useRemote } from "../../utils/useRemote";
import { MetricToggle } from "../graph/GraphControls";
import {
  addedElements,
  diffGraphs,
  graphSignature,
  previewVariant,
  variantHighlight,
  type GraphDiff,
  type GraphSignature,
  type MetricSettings,
  type Path,
} from "../graph/graphModel";
import { ProcessGraph, type ProcessGraphHandle } from "../graph/ProcessGraph";
import { useGraph } from "../graph/useGraph";
import "./variants.css";

const t = texts.explorer;

/** Der Graph im Explorer zeigt immer alle Aktivitäten und Pfade der angehakten Varianten. */
export const FULL_GRAPH: GraphParams = { activity_threshold: 1, path_threshold: 1 };
/** Für die Kernaussage „Top N Varianten decken X % der Fälle ab“ */
export const SUMMARY_TOP = 5;
const MAX_LISTED = 3;

interface Props {
  sessionId: string;
  /** Allgemeine Filter (wirken auf Liste und Graph) */
  filters: FilterSpec[];
}

interface Change {
  added: VariantInfo[];
  removed: VariantInfo[];
  diff: GraphDiff;
}

function variantNames(variants: VariantInfo[]): string {
  const ranks = variants.map((v) => v.rank).sort((a, b) => a - b);
  return ranks.length === 1 ? t.variant(ranks[0]) : t.variants(ranks.join(", "));
}

function listItems(items: string[]): string {
  const shown = items.slice(0, MAX_LISTED).join(", ");
  return items.length > MAX_LISTED ? `${shown} …` : shown;
}

const pathText = (p: Path) => `${p.source} → ${p.target}`;

function describeParts(activities: string[], paths: Path[]): string {
  const parts: string[] = [];
  if (activities.length) parts.push(`${t.activities(activities.length)} (${listItems(activities)})`);
  if (paths.length) parts.push(`${t.paths(paths.length)} (${listItems(paths.map(pathText))})`);
  return parts.join(", ");
}

/** Hinweistext zur letzten Änderung der Auswahl */
export function describeChange(change: Change): string[] {
  const lines: string[] = [];
  const { diff } = change;
  if (change.added.length) {
    const what = describeParts(diff.addedActivities, diff.addedPaths);
    lines.push(what ? t.addedBy(variantNames(change.added), what) : t.nothingNew(variantNames(change.added)));
  }
  if (change.removed.length) {
    const what = describeParts(diff.removedActivities, diff.removedPaths);
    lines.push(what ? t.removedWith(variantNames(change.removed), what) : t.nothingRemoved(variantNames(change.removed)));
  }
  return lines;
}

export function VariantExplorer({ sessionId, filters }: Props) {
  const list = useRemote((signal) => api.variants(sessionId, filters, { signal }), [sessionId, filters]);
  const [selected, setSelected] = useState<string[]>([]);
  const [settings, setSettings] = useState<MetricSettings>({ metric: "frequency", durationStat: "median" });
  const [hovered, setHovered] = useState<VariantInfo | null>(null);
  const [change, setChange] = useState<Change | null>(null);
  const initialized = useRef(false);
  // Graph vor der ersten noch nicht ausgewerteten Änderung (mehrere schnelle Klicks werden gesammelt)
  const pending = useRef<{ baseline: GraphSignature | null; added: VariantInfo[]; removed: VariantInfo[] } | null>(null);
  const graphRef = useRef<ProcessGraphHandle>(null);

  const variants = list.data?.variants ?? [];

  // Auswahl an die (durch allgemeine Filter veränderte) Liste anpassen.
  // Variante 1 ist beim ersten Aufruf immer angehakt – und wieder, wenn die Filter alle
  // angehakten Varianten entfernt haben.
  useEffect(() => {
    if (!list.data) return;
    const ids = new Set(list.data.variants.map((v) => v.id));
    const first = list.data.variants[0]?.id;
    // Vor dem Aufruf auslesen: React führt die Aktualisierungsfunktion erst später aus
    const firstLoad = !initialized.current;
    initialized.current = true;
    setSelected((current) => {
      const kept = current.filter((id) => ids.has(id));
      if (firstLoad || (current.length > 0 && kept.length === 0)) return first ? [first] : [];
      return kept;
    });
    pending.current = null;
    setChange(null);
  }, [list.data]);

  const graphFilters = useMemo<FilterSpec[]>(
    () => (selected.length ? [...filters, { type: "variants", variant_ids: selected }] : filters),
    [filters, selected],
  );
  const { graph, loading, error } = useGraph(sessionId, FULL_GRAPH, graphFilters, selected.length > 0);

  // Neuer Graph nach einer Änderung der Auswahl: Unterschied zum vorherigen Graphen ermitteln
  useEffect(() => {
    if (!graph || !pending.current) return;
    const { baseline, added, removed } = pending.current;
    pending.current = null;
    setChange(baseline ? { added, removed, diff: diffGraphs(baseline, graphSignature(graph)) } : null);
  }, [graph]);

  const toggle = (variant: VariantInfo) => {
    if (!pending.current) {
      pending.current = { baseline: graph ? graphSignature(graph) : null, added: [], removed: [] };
    }
    const isSelected = selected.includes(variant.id);
    const p = pending.current;
    // Erneutes Klicken innerhalb der Wartezeit hebt die vorherige Änderung auf
    if (isSelected) {
      if (p.added.includes(variant)) p.added = p.added.filter((v) => v !== variant);
      else p.removed.push(variant);
    } else if (p.removed.includes(variant)) p.removed = p.removed.filter((v) => v !== variant);
    else p.added.push(variant);
    const next = isSelected ? selected.filter((id) => id !== variant.id) : [...selected, variant.id];
    if (next.length === 0) {
      pending.current = null;
      setChange(null);
    }
    setSelected(next);
  };

  const signature = useMemo(() => (graph ? graphSignature(graph) : null), [graph]);
  const highlight = useMemo(
    () => (graph && hovered ? variantHighlight(graph, hovered.activities) : null),
    [graph, hovered],
  );
  const marked = useMemo(
    () => (graph && change && change.added.length ? addedElements(graph, change.diff) : null),
    [graph, change],
  );

  const selectedVariants = variants.filter((v) => selected.includes(v.id));
  const selectedCases = selectedVariants.reduce((sum, v) => sum + v.cases, 0);
  const top = variants[Math.min(SUMMARY_TOP, variants.length) - 1];
  const maxShare = variants[0]?.share ?? 1;
  const showGraph = selected.length > 0 && graph !== null && graph.stats.cases > 0;

  return (
    <div className="explorer">
      {/* Graph links, Variantenliste rechts */}
      <section className="explorer__graph-column" aria-label={t.graphLabel}>
        <div className="explorer__graph-header">
          <h3>{t.graphHeading}</h3>
          <div className="analysis__actions">
            <MetricToggle settings={settings} onChange={setSettings} />
            <button type="button" className="button" onClick={() => graphRef.current?.fit()} disabled={!showGraph}>
              {texts.graph.resetView}
            </button>
          </div>
        </div>
        <ErrorMessage message={error} />
        {/* Oberhalb des Graphen, damit der Hinweis nichts verdeckt */}
        {change && showGraph && (
          <div className="explorer__change" role="status">
            {describeChange(change).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        )}
        <div className="analysis__graph explorer__graph">
          {showGraph && (
            <ProcessGraph ref={graphRef} graph={graph} settings={settings} highlight={highlight} marked={marked} animate />
          )}
          {selected.length === 0 && initialized.current && <div className="analysis__empty">{t.empty}</div>}
          {loading && <div className="analysis__loading">{texts.graph.calculating}</div>}
          <p className="analysis__hint">{t.hint}</p>
        </div>
      </section>

      <section className="explorer__list" aria-label={t.listLabel} aria-busy={list.loading}>
        <h2>
          {t.heading}
          <InfoTooltip term={t.heading} text={texts.glossary.explorer} />
        </h2>
        {list.data && variants.length > 0 && (
          <>
            <p className="variants__summary">
              {t.summary(formatNumber(variants.length), formatNumber(list.data.total_cases))}{" "}
              {top && <strong>{t.coverage(Math.min(SUMMARY_TOP, variants.length), formatPercent(top.cumulative_share))}</strong>}
            </p>
            <p className="explorer__selection" role="status">
              {t.selected(
                selected.length,
                formatNumber(selectedCases),
                formatPercent(list.data.total_cases ? selectedCases / list.data.total_cases : 0),
              )}
            </p>
          </>
        )}
        <ErrorMessage message={list.error} />
        {list.data && variants.length === 0 && <p className="muted">{texts.filters.noCases}</p>}

        <ol className="variant-list">
          {variants.map((v) => {
            const checked = selected.includes(v.id);
            const preview = hovered?.id === v.id && !checked && signature ? previewVariant(signature, v.activities) : null;
            return (
              <li
                key={v.id}
                className={`variant-row${checked ? " variant-row--selected" : ""}${hovered?.id === v.id ? " variant-row--hovered" : ""}`}
                onMouseEnter={() => setHovered(v)}
                onMouseLeave={() => setHovered((h) => (h?.id === v.id ? null : h))}
                onFocus={() => setHovered(v)}
                onBlur={() => setHovered((h) => (h?.id === v.id ? null : h))}
              >
                <input
                  type="checkbox"
                  className="variant-row__check"
                  aria-label={t.select(v.rank)}
                  checked={checked}
                  onChange={() => toggle(v)}
                />
                <div className="variant-row__main">
                  <div className="variant-row__stats">
                    <span className="variant-row__rank">{t.variant(v.rank)}</span>
                    <span className="variant-row__bar" aria-hidden="true">
                      <span style={{ width: `${(v.share / maxShare) * 100}%` }} />
                    </span>
                    <span className="variant-row__share">{formatPercent(v.share)}</span>
                    <span className="muted">{t.cases(formatNumber(v.cases))}</span>
                    <span className="muted" title={t.cumulativeHelp}>
                      {t.cumulative(formatPercent(v.cumulative_share))}
                    </span>
                    <span className="muted">
                      {t.duration}: {formatDuration(v.median_duration)}
                    </span>
                  </div>
                  <ActivitySequence>
                    {v.activities.map((a, i) => (
                      <ActivityChip key={i} activity={a} />
                    ))}
                  </ActivitySequence>
                  {preview && (
                    <p className="variant-row__preview">
                      {preview.activities + preview.paths === 0
                        ? t.previewNothing
                        : t.preview(
                            [
                              preview.activities ? t.activities(preview.activities) : "",
                              preview.paths ? t.paths(preview.paths) : "",
                            ]
                              .filter(Boolean)
                              .join(", "),
                          )}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
