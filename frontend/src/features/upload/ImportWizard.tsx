import { useState } from "react";
import { api, ApiError } from "../../api/client";
import type { EventLogAnalysisResponse, EventLogConfigResponse, LogSummary } from "../../api/types";
import { ErrorMessage } from "../../components/Notices";
import { ServerStatus } from "../../components/ServerStatus";
import { Stepper } from "../../components/Stepper";
import { texts } from "../../texts/de";
import { CaseAttributeStep } from "./CaseAttributeStep";
import { EventMappingStep } from "./EventMappingStep";
import { FileDropzone } from "./FileDropzone";
import "./upload.css";

type WizardState =
  | { step: "upload" }
  | { step: "mapping"; upload: EventLogAnalysisResponse }
  | { step: "caseAttributes"; sessionId: string; result: EventLogConfigResponse };

const STEP_INDEX: Record<WizardState["step"], number> = { upload: 0, mapping: 1, caseAttributes: 2 };

interface Props {
  onComplete: (sessionId: string, summary: LogSummary) => void;
}

/** Führt durch den Import: Datei hochladen → Spalten zuordnen → optional Fallattribute. */
export function ImportWizard({ onComplete }: Props) {
  const [state, setState] = useState<WizardState>({ step: "upload" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      setState({ step: "mapping", upload: await api.uploadEventLog(file) });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const restart = (sessionId: string) => {
    api.deleteSession(sessionId).catch(() => undefined);
    setState({ step: "upload" });
  };

  return (
    <div className="wizard">
      <Stepper steps={texts.wizard.steps} current={STEP_INDEX[state.step]} />

      {state.step === "upload" && (
        <section className="card">
          <h2>{texts.upload.heading}</h2>
          <p className="muted">{texts.upload.intro}</p>
          <FileDropzone onFile={upload} busy={busy} />
          <ErrorMessage message={error} />
          <ServerStatus />
        </section>
      )}

      {state.step === "mapping" && (
        <EventMappingStep
          initial={state.upload}
          onCancel={() => restart(state.upload.session_id)}
          onConfirmed={(result) =>
            setState({ step: "caseAttributes", sessionId: state.upload.session_id, result })
          }
        />
      )}

      {state.step === "caseAttributes" && (
        <CaseAttributeStep
          sessionId={state.sessionId}
          eventResult={state.result}
          onCancel={() => restart(state.sessionId)}
          onDone={(summary) => onComplete(state.sessionId, summary)}
        />
      )}
    </div>
  );
}
