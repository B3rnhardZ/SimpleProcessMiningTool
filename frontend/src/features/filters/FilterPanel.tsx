import { useState, type ReactNode } from "react";
import type {
  ActivityFilter,
  AttributeFilter,
  AttributeMetadata,
  FilterSpec,
  LogMetadata,
  TimeframeFilter,
} from "../../api/types";
import { Field } from "../../components/Field";
import { InfoTooltip } from "../../components/InfoTooltip";
import { texts } from "../../texts/de";
import { formatDuration, formatNumber } from "../../utils/format";
import { CheckboxList } from "./CheckboxList";
import {
  bestUnit,
  filterKey,
  findFilter,
  parseNumberInput,
  toLocalInput,
  toLocalInputCeil,
  UNIT_SECONDS,
  type DurationUnit,
} from "./filterModel";

const t = texts.filters;

interface Props {
  metadata: LogMetadata;
  filters: FilterSpec[];
  onApply: (spec: FilterSpec) => void;
  onRemove: (key: string) => void;
}

interface SectionProps {
  title: string;
  help: string;
  active: boolean;
  children: ReactNode;
}

function Section({ title, help, active, children }: SectionProps) {
  return (
    <details className="filter-section" open={active || undefined}>
      <summary>
        <span>{title}</span>
        {active && <span className="filter-section__badge">{t.active}</span>}
      </summary>
      <p className="filter-section__help">{help}</p>
      {children}
    </details>
  );
}

function Actions({ onApply, onRemove, canApply, active }: { onApply: () => void; onRemove: () => void; canApply: boolean; active: boolean }) {
  return (
    <div className="filter-section__actions">
      <button type="button" className="button button--primary" onClick={onApply} disabled={!canApply}>
        {active ? t.update : t.apply}
      </button>
      {active && (
        <button type="button" className="button" onClick={onRemove}>
          {t.remove}
        </button>
      )}
    </div>
  );
}

// --- Zeitraum ----------------------------------------------------------------

function TimeframeSection({ metadata, filters, onApply, onRemove }: Props) {
  const current = findFilter(filters, "timeframe");
  const [start, setStart] = useState(current?.start ?? toLocalInput(metadata.start));
  const [end, setEnd] = useState(current?.end ?? toLocalInputCeil(metadata.end));
  const [mode, setMode] = useState<TimeframeFilter["mode"]>(current?.mode ?? "contained");
  const valid = start !== "" && end !== "" && start <= end;
  return (
    <Section title={t.timeframe.title} help={t.timeframe.help} active={!!current}>
      <Field label={t.timeframe.from}>
        {(id) => <input id={id} type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />}
      </Field>
      <Field label={t.timeframe.to}>
        {(id) => <input id={id} type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />}
      </Field>
      <Field label={t.timeframe.mode}>
        {(id) => (
          <select id={id} value={mode} onChange={(e) => setMode(e.target.value as TimeframeFilter["mode"])}>
            {(Object.keys(t.timeframe.modeOptions) as TimeframeFilter["mode"][]).map((m) => (
              <option key={m} value={m}>
                {t.timeframe.modeOptions[m]}
              </option>
            ))}
          </select>
        )}
      </Field>
      {!valid && <p className="field__hint field__hint--warning">{t.timeframe.invalid}</p>}
      <Actions
        active={!!current}
        canApply={valid}
        onApply={() => onApply({ type: "timeframe", start, end, mode })}
        onRemove={() => onRemove("timeframe")}
      />
    </Section>
  );
}

// --- Varianten ---------------------------------------------------------------

function VariantSection({ metadata, filters, onApply, onRemove }: Props) {
  const current = findFilter(filters, "variants");
  const [topN, setTopN] = useState(String(current?.top_n ?? Math.min(5, metadata.variants)));
  const value = parseNumberInput(topN);
  const valid = value !== undefined && Number.isInteger(value) && value >= 1;
  return (
    <Section title={t.variants.title} help={t.variants.help} active={!!current}>
      {current?.variant_ids ? (
        <p>{t.variants.chipSelected(current.variant_ids.length)}</p>
      ) : (
        <Field label={t.variants.topN} hint={<span className="field__hint">{t.variants.total(formatNumber(metadata.variants))}</span>}>
          {(id) => (
            <input id={id} type="number" min={1} max={metadata.variants} value={topN} onChange={(e) => setTopN(e.target.value)} />
          )}
        </Field>
      )}
      <Actions
        active={!!current}
        canApply={valid && !current?.variant_ids}
        onApply={() => onApply({ type: "variants", top_n: value })}
        onRemove={() => onRemove("variants")}
      />
    </Section>
  );
}

// --- Aktivitäten -------------------------------------------------------------

function ActivitySection({ metadata, filters, onApply, onRemove }: Props) {
  const current = findFilter(filters, "activities");
  const [mode, setMode] = useState<ActivityFilter["mode"]>(current?.mode ?? "contains_any");
  const [selected, setSelected] = useState<string[]>(current?.activities ?? []);
  return (
    <Section title={t.activities.title} help={t.activities.help} active={!!current}>
      <Field label={t.activities.mode}>
        {(id) => (
          <select id={id} value={mode} onChange={(e) => setMode(e.target.value as ActivityFilter["mode"])}>
            {(Object.keys(t.activities.modeOptions) as ActivityFilter["mode"][]).map((m) => (
              <option key={m} value={m}>
                {t.activities.modeOptions[m]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <CheckboxList label={t.activities.list} items={metadata.activities} selected={selected} onChange={setSelected} />
      <Actions
        active={!!current}
        canApply={selected.length > 0}
        onApply={() => onApply({ type: "activities", activities: selected, mode })}
        onRemove={() => onRemove("activities")}
      />
    </Section>
  );
}

// --- Start-/Endaktivität -----------------------------------------------------

function EndpointSection({ metadata, filters, onApply, onRemove }: Props) {
  const current = findFilter(filters, "endpoints");
  const [starts, setStarts] = useState<string[]>(current?.start_activities ?? []);
  const [ends, setEnds] = useState<string[]>(current?.end_activities ?? []);
  return (
    <Section title={t.endpoints.title} help={t.endpoints.help} active={!!current}>
      <CheckboxList label={t.endpoints.startList} items={metadata.start_activities} selected={starts} onChange={setStarts} />
      <CheckboxList label={t.endpoints.endList} items={metadata.end_activities} selected={ends} onChange={setEnds} />
      <Actions
        active={!!current}
        canApply={starts.length > 0 || ends.length > 0}
        onApply={() => onApply({ type: "endpoints", start_activities: starts, end_activities: ends })}
        onRemove={() => onRemove("endpoints")}
      />
    </Section>
  );
}

// --- Falldauer ---------------------------------------------------------------

function DurationSection({ metadata, filters, onApply, onRemove }: Props) {
  const current = findFilter(filters, "case_duration");
  const [unit, setUnit] = useState<DurationUnit>(() => bestUnit(metadata.max_case_duration));
  const fromSeconds = (s: number | undefined) => (s === undefined ? "" : String(+(s / UNIT_SECONDS[unit]).toFixed(2)).replace(".", ","));
  const [min, setMin] = useState(fromSeconds(current?.min_seconds));
  const [max, setMax] = useState(fromSeconds(current?.max_seconds));
  const minValue = parseNumberInput(min);
  const maxValue = parseNumberInput(max);
  const invalidInput = (min.trim() !== "" && minValue === undefined) || (max.trim() !== "" && maxValue === undefined);
  const valid =
    !invalidInput &&
    (minValue !== undefined || maxValue !== undefined) &&
    (minValue === undefined || maxValue === undefined || minValue <= maxValue);
  const toSeconds = (v: number | undefined) => (v === undefined ? undefined : v * UNIT_SECONDS[unit]);
  return (
    <Section title={t.duration.title} help={t.duration.help} active={!!current}>
      <p className="field__hint">
        {t.duration.range(formatDuration(metadata.min_case_duration), formatDuration(metadata.max_case_duration))}
      </p>
      <div className="filter-row">
        <Field label={t.duration.min}>
          {(id) => <input id={id} type="text" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} />}
        </Field>
        <Field label={t.duration.max}>
          {(id) => <input id={id} type="text" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} />}
        </Field>
        <Field label={t.duration.unit}>
          {(id) => (
            <select id={id} value={unit} onChange={(e) => setUnit(e.target.value as DurationUnit)}>
              {(Object.keys(t.duration.units) as DurationUnit[]).map((u) => (
                <option key={u} value={u}>
                  {t.duration.units[u]}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <Actions
        active={!!current}
        canApply={valid}
        onApply={() =>
          onApply({ type: "case_duration", min_seconds: toSeconds(minValue), max_seconds: toSeconds(maxValue) })
        }
        onRemove={() => onRemove("case_duration")}
      />
    </Section>
  );
}

// --- Attribute ---------------------------------------------------------------

/** Ganzzahlen mit wenigen Werten (z. B. Zufriedenheit 1–5) werden wie Text als Werteliste angeboten */
const MAX_INTEGER_VALUES = 30;

function usesValueList(attribute: AttributeMetadata): boolean {
  if (attribute.type === "text") return true;
  return attribute.type === "integer" && !attribute.values_truncated && attribute.values.length <= MAX_INTEGER_VALUES;
}

function AttributeSection({ metadata, filters, onApply, onRemove }: Props) {
  const attributes = metadata.attributes.filter((a) => a.type !== "datetime");
  const [name, setName] = useState(attributes[0] ? `${attributes[0].level}:${attributes[0].name}` : "");
  const attribute = attributes.find((a) => `${a.level}:${a.name}` === name);
  const current = attribute
    ? (filters.find((f) => filterKey(f) === `attribute:${attribute.level}:${attribute.name}`) as AttributeFilter | undefined)
    : undefined;
  const activeCount = filters.filter((f) => f.type === "attribute").length;

  if (attributes.length === 0) {
    return (
      <Section title={t.attribute.title} help={t.attribute.help} active={false}>
        <p className="muted">{t.attribute.none}</p>
      </Section>
    );
  }
  return (
    <Section title={t.attribute.title} help={t.attribute.help} active={activeCount > 0}>
      <Field label={t.attribute.attribute}>
        {(id) => (
          <select id={id} value={name} onChange={(e) => setName(e.target.value)}>
            {attributes.map((a) => (
              <option key={`${a.level}:${a.name}`} value={`${a.level}:${a.name}`}>
                {a.name} ({a.level === "case" ? texts.summary.caseLevel : texts.summary.eventLevel})
              </option>
            ))}
          </select>
        )}
      </Field>
      {attribute && (
        // key: Formular beim Attributwechsel neu aufbauen
        <AttributeForm
          key={`${name}|${JSON.stringify(current ?? null)}`}
          attribute={attribute}
          current={current}
          onApply={onApply}
          onRemove={() => onRemove(`attribute:${attribute.level}:${attribute.name}`)}
        />
      )}
    </Section>
  );
}

interface AttributeFormProps {
  attribute: AttributeMetadata;
  current: AttributeFilter | undefined;
  onApply: (spec: FilterSpec) => void;
  onRemove: () => void;
}

function AttributeForm({ attribute, current, onApply, onRemove }: AttributeFormProps) {
  const valueList = usesValueList(attribute);
  const [selected, setSelected] = useState<string[]>(current?.values ?? []);
  const [min, setMin] = useState(current?.min !== undefined ? String(current.min) : "");
  const [max, setMax] = useState(current?.max !== undefined ? String(current.max) : "");
  const [scope, setScope] = useState<"cases" | "events">(current?.scope ?? "cases");
  const minValue = parseNumberInput(min);
  const maxValue = parseNumberInput(max);
  const base = { type: "attribute" as const, attribute: attribute.name, level: attribute.level };
  const extra = attribute.level === "event" ? { scope } : {};
  const valid = valueList
    ? selected.length > 0
    : (minValue !== undefined || maxValue !== undefined) &&
      (minValue === undefined || maxValue === undefined || minValue <= maxValue);

  return (
    <>
      {valueList ? (
        <CheckboxList label={t.attribute.values} items={attribute.values} selected={selected} onChange={setSelected} />
      ) : (
        <>
          {attribute.min !== null && attribute.max !== null && (
            <p className="field__hint">{t.attribute.range(formatNumber(attribute.min), formatNumber(attribute.max))}</p>
          )}
          <div className="filter-row">
            <Field label={t.attribute.min}>
              {(id) => <input id={id} type="text" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} />}
            </Field>
            <Field label={t.attribute.max}>
              {(id) => <input id={id} type="text" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} />}
            </Field>
          </div>
        </>
      )}
      {attribute.level === "event" && (
        <Field label={t.attribute.scope} help={texts.glossary.attributeScope}>
          {(id) => (
            <select id={id} value={scope} onChange={(e) => setScope(e.target.value as "cases" | "events")}>
              <option value="cases">{t.attribute.scopeCases}</option>
              <option value="events">{t.attribute.scopeEvents}</option>
            </select>
          )}
        </Field>
      )}
      <Actions
        active={!!current}
        canApply={valid}
        onApply={() =>
          onApply(valueList ? { ...base, ...extra, values: selected } : { ...base, ...extra, min: minValue, max: maxValue })
        }
        onRemove={onRemove}
      />
    </>
  );
}

// --- Bereich -----------------------------------------------------------------

/** Filterbereich mit einem Abschnitt je Filtertyp */
export function FilterPanel(props: Props) {
  // Ändert sich ein Filter von außen (z. B. Etikett entfernt), wird der Abschnitt neu aufgebaut
  // Der Typ gehört in den Schlüssel: sonst hätten alle Abschnitte ohne Filter denselben Schlüssel "[]"
  const keyFor = (type: FilterSpec["type"]) => `${type}:${JSON.stringify(props.filters.filter((f) => f.type === type))}`;
  return (
    <aside className="filter-panel" aria-label={t.heading}>
      <h2 className="filter-panel__heading">
        {t.heading}
        <InfoTooltip term={t.heading} text={texts.glossary.filter} />
      </h2>
      <TimeframeSection key={keyFor("timeframe")} {...props} />
      <VariantSection key={keyFor("variants")} {...props} />
      <ActivitySection key={keyFor("activities")} {...props} />
      <EndpointSection key={keyFor("endpoints")} {...props} />
      <DurationSection key={keyFor("case_duration")} {...props} />
      <AttributeSection {...props} />
    </aside>
  );
}
