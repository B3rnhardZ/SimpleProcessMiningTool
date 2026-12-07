import type { CsvAnalysis } from "../../api/types";
import { texts } from "../../texts/de";
import { formatNumber } from "../../utils/format";

interface Props {
  analysis: CsvAnalysis;
  /** Spaltenname → Rollenbezeichnung (z. B. "Fall-ID"), wird im Tabellenkopf hervorgehoben */
  roles?: Record<string, string>;
}

export function PreviewTable({ analysis, roles = {} }: Props) {
  const { columns, preview, row_count, skipped_empty_rows } = analysis;
  return (
    <section className="preview">
      <h3 className="preview__heading">
        {texts.preview.heading}{" "}
        <span className="muted">– {texts.preview.rows(preview.length, formatNumber(row_count))}</span>
      </h3>
      {skipped_empty_rows > 0 && <p className="muted">{texts.preview.skipped(formatNumber(skipped_empty_rows))}</p>}
      <div className="preview__scroll">
        <table className="preview__table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.name} className={roles[col.name] ? "preview__col--mapped" : undefined}>
                  <span className="preview__name">{col.name}</span>
                  <span className="preview__type">{texts.preview.types[col.type]}</span>
                  {roles[col.name] && <span className="preview__role">{roles[col.name]}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {preview.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c} className={roles[columns[c]?.name] ? "preview__col--mapped" : undefined}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
