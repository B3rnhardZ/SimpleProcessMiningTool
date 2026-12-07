import { useId } from "react";
import "./InfoTooltip.css";

interface Props {
  /** Erklärtext; wird bei Hover und Tastaturfokus angezeigt */
  text: string;
  /** Begriff, der erklärt wird (für Screenreader) */
  term: string;
}

/** Info-Symbol (ⓘ) mit kurzer Erklärung eines Fachbegriffs. */
export function InfoTooltip({ text, term }: Props) {
  const id = useId();
  return (
    <span className="info-tooltip">
      <button type="button" className="info-tooltip__icon" aria-label={`Was bedeutet ${term}?`} aria-describedby={id}>
        i
      </button>
      <span role="tooltip" id={id} className="info-tooltip__bubble">
        {text}
      </span>
    </span>
  );
}
