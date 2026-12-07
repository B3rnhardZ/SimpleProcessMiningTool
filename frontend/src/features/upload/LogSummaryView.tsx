import type { LogSummary } from "../../api/types";
import { InfoTooltip } from "../../components/InfoTooltip";
import { texts } from "../../texts/de";
import { formatDateTime, formatNumber } from "../../utils/format";

const t = texts.summary;

/** Kennzahlen eines importierten Event-Logs als Kacheln plus Attributliste. */
export function LogSummaryView({ summary }: { summary: LogSummary }) {
  const tiles: { label: string; value: string; help?: string }[] = [
    { label: t.cases, value: formatNumber(summary.cases), help: texts.glossary.caseId },
    { label: t.events, value: formatNumber(summary.events), help: texts.glossary.eventLog },
    { label: t.activities, value: formatNumber(summary.activities), help: texts.glossary.activity },
    { label: t.variants, value: formatNumber(summary.variants), help: texts.glossary.variant },
  ];
  return (
    <div className="summary">
      <dl className="summary__tiles">
        {tiles.map((tile) => (
          <div key={tile.label} className="summary__tile">
            <dt>
              {tile.label}
              {tile.help && <InfoTooltip term={tile.label} text={tile.help} />}
            </dt>
            <dd>{tile.value}</dd>
          </div>
        ))}
      </dl>
      <p className="summary__period">
        <strong>{t.period}:</strong> {formatDateTime(summary.start)} – {formatDateTime(summary.end)}
      </p>
      {summary.attributes.length > 0 && (
        <div className="summary__attributes">
          <strong>
            {t.attributes}
            <InfoTooltip term={t.attributes} text={texts.glossary.attribute} />:
          </strong>
          <ul>
            {summary.attributes.map((a) => (
              <li key={`${a.level}-${a.name}`} className="chip">
                {a.name}
                <span className="chip__meta">{a.level === "case" ? t.caseLevel : t.eventLevel}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
