import { useState } from "react";
import { api } from "./api/client";
import type { LogSummary } from "./api/types";
import { AppHeader } from "./components/AppHeader";
import { AnalysisView } from "./features/graph/AnalysisView";
import { ImportWizard } from "./features/upload/ImportWizard";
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
      <main className={`app__main${log ? " app__main--full" : ""}`}>
        {log ? (
          <AnalysisView sessionId={log.sessionId} summary={log.summary} onReset={reset} />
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
