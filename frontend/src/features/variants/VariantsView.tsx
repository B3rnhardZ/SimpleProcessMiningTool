import { useState } from "react";
import { api } from "../../api/client";
import type { FilterSpec, VariantInfo } from "../../api/types";
import { ActivityChip, ActivitySequence } from "../../components/ActivityChip";
import { InfoTooltip } from "../../components/InfoTooltip";
import { ErrorMessage } from "../../components/Notices";
import { texts } from "../../texts/de";
import { formatDuration, formatNumber, formatPercent } from "../../utils/format";
import { useRemote } from "../../utils/useRemote";
import "./variants.css";

const t = texts.variants;
/** Für die Kernaussage „Top N Varianten decken X % der Fälle ab“ */
export const SUMMARY_TOP = 5;

interface Props {
  sessionId: string;
  filters: FilterSpec[];
  onApplyFilter: (spec: FilterSpec) => void;
  onShowInGraph: (variant: VariantInfo) => void;
}

export function VariantsView({ sessionId, filters, onApplyFilter, onShowInGraph }: Props) {
  const { data, loading, error } = useRemote((signal) => api.variants(sessionId, filters, { signal }), [sessionId, filters]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const variants = data?.variants ?? [];
  const top = variants[Math.min(SUMMARY_TOP, variants.length) - 1];
  const maxShare = variants[0]?.share ?? 1;

  return (
    <section className="variants" aria-busy={loading}>
      <div className="variants__header">
        <div>
          <h2>
            {t.heading}
            <InfoTooltip term={t.heading} text={texts.glossary.variant} />
          </h2>
          {data && variants.length > 0 && (
            <p className="variants__summary">
              {t.summary(formatNumber(variants.length), formatNumber(data.total_cases))}{" "}
              {top && <strong>{t.coverage(Math.min(SUMMARY_TOP, variants.length), formatPercent(top.cumulative_share))}</strong>}
            </p>
          )}
        </div>
        <button
          type="button"
          className="button button--primary"
          disabled={selected.size === 0}
          onClick={() => {
            onApplyFilter({ type: "variants", variant_ids: [...selected] });
            setSelected(new Set());
          }}
        >
          {t.applyFilter(selected.size)}
        </button>
      </div>

      <ErrorMessage message={error} />
      {data && variants.length === 0 && <p className="muted">{texts.filters.noCases}</p>}

      <ol className="variant-list">
        {variants.map((v) => (
          <li key={v.id} className={`variant-row${selected.has(v.id) ? " variant-row--selected" : ""}`}>
            <input
              type="checkbox"
              className="variant-row__check"
              aria-label={t.select(v.rank)}
              checked={selected.has(v.id)}
              onChange={() => toggle(v.id)}
            />
            <div className="variant-row__main">
              <div className="variant-row__stats">
                <span className="variant-row__rank">{t.rank(v.rank)}</span>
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
                <span className="muted">{t.steps(v.activities.length)}</span>
                <button type="button" className="button button--link variant-row__show" onClick={() => onShowInGraph(v)}>
                  {t.showInGraph}
                </button>
              </div>
              <ActivitySequence>
                {v.activities.map((a, i) => (
                  <ActivityChip key={i} activity={a} />
                ))}
              </ActivitySequence>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
