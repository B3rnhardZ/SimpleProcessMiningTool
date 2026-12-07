import { useState } from "react";
import { api, ApiError } from "../../api/client";
import type {
  CaseAttributeAnalysisResponse,
  CaseAttributeConfigResponse,
  CsvFormat,
  EventLogConfigResponse,
  ExampleInfo,
  LogSummary,
} from "../../api/types";
import { Field } from "../../components/Field";
import { InfoTooltip } from "../../components/InfoTooltip";
import { ErrorMessage, NoticeList } from "../../components/Notices";
import { texts } from "../../texts/de";
import { formatNumber, formatPercent } from "../../utils/format";
import { FormatSettings } from "./FormatSettings";
import { LogSummaryView } from "./LogSummaryView";
import { PreviewTable } from "./PreviewTable";
import { SourceChoice } from "./SourceChoice";

interface Props {
  sessionId: string;
  eventResult: EventLogConfigResponse;
  /** Beispiel, aus dem das Event-Log stammt; nur dann gibt es Beispiel-Fallattribute */
  example?: ExampleInfo | null;
  onDone: (summary: LogSummary) => void;
  onCancel: () => void;
}

const t = texts.caseAttributes;
const errorText = (e: unknown) => (e instanceof ApiError ? e.message : String(e));

export function CaseAttributeStep({ sessionId, eventResult, example = null, onDone, onCancel }: Props) {
  const [analysis, setAnalysis] = useState<CaseAttributeAnalysisResponse | null>(null);
  const [caseIdColumn, setCaseIdColumn] = useState<string>("");
  const [applied, setApplied] = useState<CaseAttributeConfigResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const showAnalysis = (result: CaseAttributeAnalysisResponse) => {
    setAnalysis(result);
    setCaseIdColumn(result.suggested_case_id_column ?? result.analysis.columns[0]?.name ?? "");
    setApplied(null);
  };

  const upload = (file: File) => run(async () => showAnalysis(await api.uploadCaseAttributes(sessionId, file)));
  const chooseExample = () => run(async () => showAnalysis(await api.caseAttributesFromExample(sessionId)));

  const changeFormat = (format: CsvFormat) =>
    run(async () => showAnalysis(await api.previewCaseAttributes(sessionId, format)));

  const apply = () =>
    run(async () => {
      if (!analysis) return;
      setApplied(await api.configureCaseAttributes(sessionId, analysis.analysis.format, caseIdColumn));
    });

  const reset = () =>
    run(async () => {
      await api.deleteCaseAttributes(sessionId);
      setAnalysis(null);
      setApplied(null);
    });

  const skip = () =>
    run(async () => {
      if (analysis) await api.deleteCaseAttributes(sessionId);
      onDone(eventResult.summary);
    });

  return (
    <section className="card">
      <h2>{texts.summary.heading}</h2>
      <LogSummaryView summary={eventResult.summary} />
      <NoticeList notices={eventResult.notices} />

      <hr className="divider" />

      <h2>
        {t.heading}
        <InfoTooltip term="Fallattribute" text={texts.glossary.caseAttributes} />
      </h2>
      <p className="muted">{t.intro}</p>

      {!analysis && (
        <SourceChoice
          ownHeading={t.own}
          onFile={upload}
          examples={example ? [example] : []}
          onExample={chooseExample}
          exampleHeading={texts.examples.caseHeading}
          exampleIntro={(e) => texts.examples.caseIntro(e.title)}
          busy={busy}
        />
      )}

      {analysis && (
        <>
          <p>
            <strong>{analysis.analysis.file_name}</strong>
          </p>
          {applied ? (
            <>
              <div className="notice notice--success" role="status">
                {t.applied(formatNumber(applied.cases_with_attributes), formatNumber(applied.total_cases))}
              </div>
              <NoticeList notices={applied.notices} />
            </>
          ) : (
            <div className="case-id-row">
              <Field label={t.caseIdColumn} help={texts.glossary.caseId}>
                {(id) => (
                  <select id={id} value={caseIdColumn} disabled={busy} onChange={(e) => setCaseIdColumn(e.target.value)}>
                    {analysis.analysis.columns.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({t.match(formatPercent(analysis.match_ratios[c.name] ?? 0))})
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <button type="button" className="button button--primary" onClick={apply} disabled={busy || !caseIdColumn}>
                {t.apply}
              </button>
            </div>
          )}
          {!applied && <FormatSettings format={analysis.analysis.format} onChange={changeFormat} disabled={busy} />}
          <PreviewTable analysis={analysis.analysis} roles={caseIdColumn ? { [caseIdColumn]: "Fall-ID" } : {}} />
          <button type="button" className="button button--link" onClick={reset} disabled={busy}>
            {applied ? t.remove : t.replace}
          </button>
        </>
      )}

      <ErrorMessage message={error} />

      <div className="actions">
        <button type="button" className="button" onClick={onCancel} disabled={busy}>
          {texts.common.newFile}
        </button>
        {applied ? (
          <button type="button" className="button button--primary" onClick={() => onDone(applied.summary)} disabled={busy}>
            {t.start}
          </button>
        ) : (
          <button type="button" className="button button--primary" onClick={skip} disabled={busy}>
            {analysis ? t.skip : t.start}
          </button>
        )}
      </div>
    </section>
  );
}
