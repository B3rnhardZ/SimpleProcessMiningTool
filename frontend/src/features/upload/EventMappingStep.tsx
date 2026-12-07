import { useState } from "react";
import { api, ApiError } from "../../api/client";
import type { CsvFormat, EventLogAnalysisResponse, EventLogConfigResponse } from "../../api/types";
import { InfoTooltip } from "../../components/InfoTooltip";
import { ErrorMessage } from "../../components/Notices";
import { texts } from "../../texts/de";
import { EventMappingForm } from "./EventMappingForm";
import { FormatSettings } from "./FormatSettings";
import { completeMapping, initialDraft, roleLabels, type MappingDraft } from "./mappingRules";
import { PreviewTable } from "./PreviewTable";

interface Props {
  initial: EventLogAnalysisResponse;
  onConfirmed: (result: EventLogConfigResponse) => void;
  onCancel: () => void;
}

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : String(e));

export function EventMappingStep({ initial, onConfirmed, onCancel }: Props) {
  const [data, setData] = useState(initial);
  const [draft, setDraft] = useState<MappingDraft>(() => initialDraft(initial.suggested_mapping, initial.analysis.columns));
  const [timestampFormat, setTimestampFormat] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionId = data.session_id;
  const mapping = completeMapping(draft);

  const changeFormat = async (format: CsvFormat) => {
    setBusy(true);
    setError(null);
    try {
      const result = await api.previewEventLog(sessionId, format);
      setData(result);
      setDraft(initialDraft(result.suggested_mapping, result.analysis.columns));
      setTimestampFormat(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const changeDraft = (next: MappingDraft) => {
    if (next.timestamp !== draft.timestamp) setTimestampFormat(null);
    setDraft(next);
  };

  const confirm = async () => {
    if (!mapping) return;
    setBusy(true);
    setError(null);
    try {
      onConfirmed(await api.configureEventLog(sessionId, data.analysis.format, mapping, timestampFormat));
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h2>
        {texts.mapping.heading}
        <InfoTooltip term="Event-Log" text={texts.glossary.eventLog} />
      </h2>
      <p className="muted">
        <strong>{data.analysis.file_name}</strong> – {texts.mapping.intro}
      </p>

      <EventMappingForm
        columns={data.analysis.columns}
        draft={draft}
        onChange={changeDraft}
        timestampFormat={timestampFormat}
        onTimestampFormatChange={setTimestampFormat}
        disabled={busy}
      />

      <FormatSettings format={data.analysis.format} onChange={changeFormat} disabled={busy} />
      <ErrorMessage message={error} />
      <PreviewTable analysis={data.analysis} roles={roleLabels(draft)} />

      <div className="actions">
        <button type="button" className="button" onClick={onCancel} disabled={busy}>
          {texts.common.newFile}
        </button>
        <button type="button" className="button button--primary" onClick={confirm} disabled={!mapping || busy}>
          {busy ? texts.common.loading : texts.mapping.confirm}
        </button>
      </div>
    </section>
  );
}
