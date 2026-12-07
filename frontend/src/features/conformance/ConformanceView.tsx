import { useState } from "react";
import { api } from "../../api/client";
import type { AlignmentStep, FilterSpec, StepKind, VariantComparison } from "../../api/types";
import { ActivityChip, ActivitySequence } from "../../components/ActivityChip";
import { Field } from "../../components/Field";
import { InfoTooltip } from "../../components/InfoTooltip";
import { ErrorMessage } from "../../components/Notices";
import { texts } from "../../texts/de";
import { formatNumber, formatPercent } from "../../utils/format";
import { useRemote } from "../../utils/useRemote";
import "../variants/variants.css";

const t = texts.conformance;

const MARKERS: Record<StepKind, string> = { match: "", missing: "−", extra: "+", repeated: "↻", swapped: "⇄" };

interface Props {
  sessionId: string;
  filters: FilterSpec[];
  /** Gewählte Referenz; null = häufigste Variante */
  referenceId: string | null;
  onReferenceChange: (id: string) => void;
}

function shorten(activities: string[], max = 4): string {
  const shown = activities.slice(0, max).join(" → ");
  return activities.length > max ? `${shown} → …` : shown;
}

function StepChip({ step }: { step: AlignmentStep }) {
  return (
    <ActivityChip
      activity={step.activity}
      kind={step.kind}
      marker={MARKERS[step.kind] || undefined}
      title={`${step.activity} – ${t.kinds[step.kind]}`}
    />
  );
}

function ComparisonRow({ comparison }: { comparison: VariantComparison }) {
  const [open, setOpen] = useState(false);
  const { variant, similarity, deviations } = comparison;
  const groups: [keyof typeof deviations, string][] = [
    ["missing", t.kinds.missing],
    ["extra", t.kinds.extra],
    ["repeated", t.kinds.repeated],
    ["swapped", t.kinds.swapped],
  ];
  return (
    <li className="comparison">
      <div className="comparison__stats">
        <span className="variant-row__rank">{texts.variants.rank(variant.rank)}</span>
        <span className="comparison__bar" aria-hidden="true">
          <span style={{ width: `${similarity * 100}%` }} />
        </span>
        <span className="comparison__similarity">{t.similarity(formatPercent(similarity))}</span>
        <span className="muted">
          {texts.variants.cases(formatNumber(variant.cases))} ({formatPercent(variant.share)})
        </span>
        <button
          type="button"
          className="button button--link comparison__toggle"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? t.hideSteps : t.showSteps}
        </button>
      </div>
      <ul className="comparison__deviations">
        {groups
          .filter(([key]) => deviations[key].length > 0)
          .map(([key, label]) => (
            <li key={key}>
              <strong>{label}:</strong> {deviations[key].join(", ")}
            </li>
          ))}
      </ul>
      {open && (
        <ActivitySequence>
          {comparison.steps.map((step, i) => (
            <StepChip key={i} step={step} />
          ))}
        </ActivitySequence>
      )}
    </li>
  );
}

/** Soll-/Ist-Vergleich: jede Variante gegen eine frei wählbare Referenzvariante */
export function ConformanceView({ sessionId, filters, referenceId, onReferenceChange }: Props) {
  const { data, loading, error } = useRemote(
    (signal) => api.conformance(sessionId, filters, referenceId, { signal }),
    [sessionId, filters, referenceId],
  );
  const reference = data?.reference ?? null;
  const others = data?.comparisons.filter((c) => !c.is_reference) ?? [];

  return (
    <section className="conformance" aria-busy={loading}>
      <h2>
        {t.heading}
        <InfoTooltip term={t.heading} text={texts.glossary.conformance} />
      </h2>
      <p className="muted">{t.intro}</p>
      <ErrorMessage message={error} />
      {data && !reference && <p className="muted">{texts.filters.noCases}</p>}

      {data && reference && (
        <>
          <div className="conformance__controls">
            <Field label={t.reference} help={texts.glossary.reference}>
              {(id) => (
                <select id={id} value={reference.id} onChange={(e) => onReferenceChange(e.target.value)}>
                  {data.comparisons.map((c) => (
                    <option key={c.variant.id} value={c.variant.id}>
                      {texts.variants.rank(c.variant.rank)} ({texts.variants.cases(formatNumber(c.variant.cases))}):{" "}
                      {shorten(c.variant.activities)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>

          <dl className="summary__tiles">
            <div className="summary__tile">
              <dt>
                {t.conforming}
                <InfoTooltip term={t.conforming} text={texts.glossary.conforming} />
              </dt>
              <dd>
                {formatNumber(data.conforming_cases)}{" "}
                <span className="muted">({formatPercent(data.total_cases ? data.conforming_cases / data.total_cases : 0)})</span>
              </dd>
            </div>
            <div className="summary__tile">
              <dt>
                {t.meanSimilarity}
                <InfoTooltip term={t.meanSimilarity} text={texts.glossary.similarity} />
              </dt>
              <dd>{formatPercent(data.mean_similarity)}</dd>
            </div>
            <div className="summary__tile">
              <dt>{t.deviating}</dt>
              <dd>{formatNumber(others.length)}</dd>
            </div>
          </dl>

          <div className="conformance__reference">
            <h3>{t.referenceHeading}</h3>
            <ActivitySequence>
              {reference.activities.map((a, i) => (
                <ActivityChip key={i} activity={a} kind="match" />
              ))}
            </ActivitySequence>
          </div>

          <div className="conformance__legend" aria-label={t.legend}>
            <strong>{t.legend}:</strong>
            {(["match", "missing", "extra", "repeated", "swapped"] as StepKind[]).map((kind) => (
              <span key={kind} title={texts.glossary.deviationKinds[kind]}>
                <ActivityChip activity={t.kinds[kind]} kind={kind} marker={MARKERS[kind] || undefined} />
              </span>
            ))}
          </div>

          <h3 className="conformance__list-heading">{t.listHeading}</h3>
          <ol className="variant-list">
            {others.map((c) => (
              <ComparisonRow key={c.variant.id} comparison={c} />
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
