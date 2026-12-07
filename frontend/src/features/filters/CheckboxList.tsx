import { useId, useState } from "react";
import type { ValueCount } from "../../api/types";
import { texts } from "../../texts/de";
import { formatNumber } from "../../utils/format";

interface Props {
  label: string;
  items: ValueCount[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

const SEARCH_FROM = 10;

/** Mehrfachauswahl mit Häufigkeiten; ab 10 Einträgen mit Suchfeld. */
export function CheckboxList({ label, items, selected, onChange }: Props) {
  const [query, setQuery] = useState("");
  const id = useId();
  const chosen = new Set(selected);
  const visible = items.filter((i) => i.value.toLowerCase().includes(query.trim().toLowerCase()));

  const toggle = (value: string) =>
    onChange(chosen.has(value) ? selected.filter((v) => v !== value) : [...selected, value]);

  return (
    <fieldset className="checkbox-list">
      <legend className="field__label">{label}</legend>
      {items.length >= SEARCH_FROM && (
        <input
          type="text"
          className="checkbox-list__search"
          placeholder={texts.filters.search}
          aria-label={`${label}: ${texts.filters.search}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <div className="checkbox-list__quick">
        <button type="button" className="button button--link" onClick={() => onChange(items.map((i) => i.value))}>
          {texts.filters.selectAll}
        </button>
        <button type="button" className="button button--link" onClick={() => onChange([])}>
          {texts.filters.selectNone}
        </button>
      </div>
      <ul className="checkbox-list__items">
        {visible.map((item, index) => (
          <li key={item.value}>
            <input
              type="checkbox"
              id={`${id}-${index}`}
              checked={chosen.has(item.value)}
              onChange={() => toggle(item.value)}
            />
            <label htmlFor={`${id}-${index}`}>{item.value}</label>
            <span className="muted">{formatNumber(item.count)}</span>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
