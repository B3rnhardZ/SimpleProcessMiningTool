import type { FilterSpec, GraphStats } from "../../api/types";
import { texts } from "../../texts/de";
import { formatNumber, formatPercent } from "../../utils/format";
import { describeFilter, filterKey } from "./filterModel";

const t = texts.filters;

interface Props {
  filters: FilterSpec[];
  stats: GraphStats | null;
  onRemove: (key: string) => void;
  onClear: () => void;
}

/** Leiste über dem Graphen: Anteil der Fälle und aktive Filter als entfernbare Etiketten */
export function FilterBar({ filters, stats, onRemove, onClear }: Props) {
  const caseInfo = stats
    ? filters.length === 0
      ? t.allCases(formatNumber(stats.cases_unfiltered))
      : t.someCases(
          formatNumber(stats.cases),
          formatNumber(stats.cases_unfiltered),
          formatPercent(stats.cases_unfiltered ? stats.cases / stats.cases_unfiltered : 0),
        )
    : "";
  return (
    <div className="filter-bar" role="region" aria-label={t.activeFilters}>
      <span className={`filter-bar__cases${filters.length ? " filter-bar__cases--filtered" : ""}`} role="status">
        {caseInfo}
      </span>
      {filters.length > 0 && (
        <ul className="filter-bar__chips">
          {filters.map((f) => {
            const key = filterKey(f);
            const label = describeFilter(f);
            return (
              <li key={key} className="filter-chip">
                <span>{label}</span>
                <button type="button" className="filter-chip__remove" aria-label={t.removeChip(label)} onClick={() => onRemove(key)}>
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {filters.length > 1 && (
        <button type="button" className="button button--link" onClick={onClear}>
          {t.clearAll}
        </button>
      )}
    </div>
  );
}
