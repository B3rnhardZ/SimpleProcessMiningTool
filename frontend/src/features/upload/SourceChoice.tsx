import type { ReactNode } from "react";
import type { ExampleInfo } from "../../api/types";
import { texts } from "../../texts/de";
import { FileDropzone } from "./FileDropzone";

const t = texts.examples;

interface Props {
  /** Überschrift über dem Upload-Feld */
  ownHeading: string;
  onFile: (file: File) => void;
  /** Wählbare Beispiele; ohne Beispiele erscheint nur das Upload-Feld */
  examples: ExampleInfo[];
  onExample: (example: ExampleInfo) => void;
  exampleHeading?: string;
  exampleIntro?: (example: ExampleInfo) => ReactNode;
  busy?: boolean;
}

/** Zwei gleichwertige Wege: eigene Datei hochladen oder ein mitgeliefertes Beispiel verwenden (CR-2). */
export function SourceChoice({
  ownHeading,
  onFile,
  examples,
  onExample,
  exampleHeading = t.heading,
  exampleIntro,
  busy = false,
}: Props) {
  const withExamples = examples.length > 0;
  // Gleicher Aufbau mit und ohne Beispiele: Das Upload-Feld darf nicht neu entstehen, wenn die
  // Beispielliste nachträglich eintrifft (sonst ginge eine gerade gewählte Datei verloren).
  return (
    <div className={withExamples ? "source-choice" : undefined}>
      <section className="source-choice__option" aria-label={ownHeading}>
        {withExamples && <h3>{ownHeading}</h3>}
        <FileDropzone onFile={onFile} busy={busy} />
      </section>
      {withExamples && (
        <section className="source-choice__option source-choice__option--example" aria-label={exampleHeading}>
          <h3>{exampleHeading}</h3>
          <p className="muted">{t.intro}</p>
          {examples.map((example) => (
            <div key={example.id} className="example-card">
              <div>
                <strong>{example.title}</strong>
                <p className="muted">{exampleIntro ? exampleIntro(example) : example.description}</p>
              </div>
              <button type="button" className="button button--primary" onClick={() => onExample(example)} disabled={busy}>
                {busy ? t.loading : t.use(example.title)}
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
