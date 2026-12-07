import type { CsvFormat, Delimiter, Encoding } from "../../api/types";
import { Field } from "../../components/Field";
import { texts } from "../../texts/de";

interface Props {
  format: CsvFormat;
  onChange: (format: CsvFormat) => void;
  disabled?: boolean;
}

const t = texts.format;

/** Eingeklappter Bereich mit den automatisch erkannten Einstellungen, die man überschreiben kann. */
export function FormatSettings({ format, onChange, disabled = false }: Props) {
  const summary = `${t.encodings[format.encoding].split(" ")[0]} · ${t.delimiters[format.delimiter]} · ${
    format.has_header ? "mit Kopfzeile" : "ohne Kopfzeile"
  }`;
  return (
    <details className="format-settings">
      <summary>
        {t.summary} <span className="muted">({t.detected}: {summary})</span>
      </summary>
      <div className="format-settings__grid">
        <Field label={t.encoding} help={texts.glossary.encoding}>
          {(id) => (
            <select
              id={id}
              value={format.encoding}
              disabled={disabled}
              onChange={(e) => onChange({ ...format, encoding: e.target.value as Encoding })}
            >
              {Object.entries(t.encodings).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.delimiter} help={texts.glossary.delimiter}>
          {(id) => (
            <select
              id={id}
              value={format.delimiter}
              disabled={disabled}
              onChange={(e) => onChange({ ...format, delimiter: e.target.value as Delimiter })}
            >
              {Object.entries(t.delimiters).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <label className="format-settings__checkbox">
          <input
            type="checkbox"
            checked={format.has_header}
            disabled={disabled}
            onChange={(e) => onChange({ ...format, has_header: e.target.checked })}
          />
          {t.hasHeader}
        </label>
      </div>
    </details>
  );
}
