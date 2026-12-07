import { useId, type ReactNode } from "react";
import { InfoTooltip } from "./InfoTooltip";

interface Props {
  label: string;
  /** Erklärung des Begriffs als Tooltip (ⓘ) */
  help?: string;
  /** Hinweis unter der Beschriftung */
  hint?: ReactNode;
  className?: string;
  /** Erhält die ID, die das Eingabeelement tragen muss */
  children: (id: string) => ReactNode;
}

/**
 * Formularfeld mit Beschriftung. Das Info-Symbol steht bewusst außerhalb des <label>,
 * damit die Beschriftung eindeutig mit dem Eingabeelement verknüpft bleibt.
 */
export function Field({ label, help, hint, className, children }: Props) {
  const id = useId();
  return (
    <div className={`field${className ? ` ${className}` : ""}`}>
      <span className="field__label">
        <label htmlFor={id}>{label}</label>
        {help && <InfoTooltip term={label} text={help} />}
      </span>
      {hint}
      {children(id)}
    </div>
  );
}
