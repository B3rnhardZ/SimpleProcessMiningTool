import type { ColumnInfo } from "../../api/types";
import { Field } from "../../components/Field";
import { texts } from "../../texts/de";
import { hasDuplicates, type MappingDraft } from "./mappingRules";

interface Props {
  columns: ColumnInfo[];
  draft: MappingDraft;
  onChange: (draft: MappingDraft) => void;
  timestampFormat: string | null;
  onTimestampFormatChange: (code: string) => void;
  disabled?: boolean;
}

const t = texts.mapping;

interface RoleConfig {
  role: keyof MappingDraft;
  label: string;
  help: string;
  optional?: boolean;
  /** Nur diese Spaltentypen anbieten */
  types?: ColumnInfo["type"][];
}

const ROLES: RoleConfig[] = [
  { role: "case_id", label: t.caseId, help: texts.glossary.caseId },
  { role: "activity", label: t.activity, help: texts.glossary.activity },
  { role: "timestamp", label: t.timestamp, help: texts.glossary.timestamp },
  { role: "sorting", label: t.sorting, help: texts.glossary.sorting, optional: true, types: ["integer", "decimal"] },
];

export function EventMappingForm({
  columns,
  draft,
  onChange,
  timestampFormat,
  onTimestampFormatChange,
  disabled = false,
}: Props) {
  const timestampColumn = columns.find((c) => c.name === draft.timestamp);
  const formats = timestampColumn?.datetime_formats ?? [];

  return (
    <div className="mapping">
      <div className="mapping__grid">
        {ROLES.map(({ role, label, help, optional, types }) => {
          const options = columns.filter((c) => !types || types.includes(c.type) || c.name === draft[role]);
          return (
            <Field key={role} label={label} help={help}>
              {(id) => (
                <select
                  id={id}
                  value={draft[role] ?? ""}
                  disabled={disabled}
                  onChange={(e) => onChange({ ...draft, [role]: e.target.value || null })}
                >
                  <option value="">{optional ? t.none : t.choose}</option>
                  {options.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          );
        })}
      </div>

      {timestampColumn && timestampColumn.type !== "datetime" && (
        <p className="field__hint field__hint--warning">{t.notDatetime}</p>
      )}

      {formats.length > 1 && (
        <Field
          label={t.timestampFormat}
          className="mapping__format"
          hint={<span className="field__hint field__hint--warning">{t.ambiguousFormat}</span>}
        >
          {(id) => (
            <select
              id={id}
              value={timestampFormat ?? formats[0].code}
              disabled={disabled}
              onChange={(e) => onTimestampFormatChange(e.target.value)}
            >
              {formats.map((f) => (
                <option key={f.code} value={f.code}>
                  {f.label}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}

      {hasDuplicates(draft) && (
        <p className="field__hint field__hint--warning" role="alert">
          {t.duplicate}
        </p>
      )}
    </div>
  );
}
