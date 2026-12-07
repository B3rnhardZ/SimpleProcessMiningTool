import { useEffect, useState } from "react";
import { api, ApiError } from "../../api/client";
import type { EventLogAnalysisResponse, EventLogConfigResponse, ExampleInfo, LogSummary } from "../../api/types";
import { ErrorMessage } from "../../components/Notices";
import { ServerStatus } from "../../components/ServerStatus";
import { Stepper } from "../../components/Stepper";
import { texts } from "../../texts/de";
import { CaseAttributeStep } from "./CaseAttributeStep";
import { EventMappingStep } from "./EventMappingStep";
import { SourceChoice } from "./SourceChoice";
import "./upload.css";

type WizardState =
  | { step: "upload" }
  | { step: "mapping"; upload: EventLogAnalysisResponse; example: ExampleInfo | null }
  | { step: "caseAttributes"; sessionId: string; result: EventLogConfigResponse; example: ExampleInfo | null };

const STEP_INDEX: Record<WizardState["step"], number> = { upload: 0, mapping: 1, caseAttributes: 2 };

interface Props {
  onComplete: (sessionId: string, summary: LogSummary) => void;
}

/** Führt durch den Import: Datei hochladen oder Beispiel wählen → Spalten zuordnen → optional Fallattribute. */
export function ImportWizard({ onComplete }: Props) {
  const [state, setState] = useState<WizardState>({ step: "upload" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [examples, setExamples] = useState<ExampleInfo[]>([]);

  // Ohne erreichbare Beispiel-Liste bleibt nur der Upload – kein Fehler für den Nutzer
  useEffect(() => {
    let active = true;
    api
      .examples()
      .then((list) => active && setExamples(list))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const load = async (request: () => Promise<EventLogAnalysisResponse>, example: ExampleInfo | null) => {
    setBusy(true);
    setError(null);
    try {
      setState({ step: "mapping", upload: await request(), example });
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
          <SourceChoice
            ownHeading={texts.upload.own}
            onFile={(file) => load(() => api.uploadEventLog(file), null)}
            examples={examples}
            onExample={(example) => load(() => api.eventLogFromExample(example.id), example)}
            busy={busy}
          />
          <ErrorMessage message={error} />
          <ServerStatus />
        </section>
      )}

      {state.step === "mapping" && (
        <EventMappingStep
          initial={state.upload}
          onCancel={() => restart(state.upload.session_id)}
          onConfirmed={(result) =>
            setState({ step: "caseAttributes", sessionId: state.upload.session_id, result, example: state.example })
          }
        />
      )}

      {state.step === "caseAttributes" && (
        <CaseAttributeStep
          sessionId={state.sessionId}
          eventResult={state.result}
          example={state.example?.has_case_attributes ? state.example : null}
          onCancel={() => restart(state.sessionId)}
          onDone={(summary) => onComplete(state.sessionId, summary)}
        />
      )}
    </div>
  );
}
