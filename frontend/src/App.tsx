import { useState } from "react";
import { api } from "./api/client";
import type { LogSummary } from "./api/types";
import { AppHeader } from "./components/AppHeader";
import { ImportWizard } from "./features/upload/ImportWizard";
import { LogSummaryView } from "./features/upload/LogSummaryView";
import { texts } from "./texts/de";
import "./App.css";

interface LoadedLog {
  sessionId: string;
  summary: LogSummary;
}

export function App() {
  const [log, setLog] = useState<LoadedLog | null>(null);

  const reset = () => {
    if (log) api.deleteSession(log.sessionId).catch(() => undefined);
    setLog(null);
  };

  return (
    <div className="app">
      <AppHeader />
      <main className="app__main">
        {log ? (
          // Platzhalter bis zur Prozessanalyse (Phase 3)
          <section className="card analysis-placeholder">
            <h2>{texts.analysis.heading}</h2>
            <LogSummaryView summary={log.summary} />
            <p className="muted">{texts.analysis.comingSoon}</p>
            <div className="actions">
              <button type="button" className="button" onClick={reset}>
                {texts.common.newFile}
              </button>
            </div>
          </section>
        ) : (
          <div className="start">
            <section className="start__intro">
              <h1>{texts.start.heading}</h1>
              <p>{texts.start.intro}</p>
            </section>
            <ImportWizard onComplete={(sessionId, summary) => setLog({ sessionId, summary })} />
          </div>
        )}
      </main>
    </div>
  );
}
