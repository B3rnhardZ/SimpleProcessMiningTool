import "./Stepper.css";

interface Props {
  steps: readonly string[];
  /** Index des aktuellen Schritts (0-basiert) */
  current: number;
}

export function Stepper({ steps, current }: Props) {
  return (
    <ol className="stepper">
      {steps.map((label, index) => {
        const state = index < current ? "done" : index === current ? "active" : "todo";
        return (
          <li key={label} className={`stepper__step stepper__step--${state}`} aria-current={state === "active" ? "step" : undefined}>
            <span className="stepper__number">{state === "done" ? "✓" : index + 1}</span>
            <span className="stepper__label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
