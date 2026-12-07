import type { ReactNode } from "react";
import "./ActivityChip.css";

/** Dezente Hintergrundfarben; jede Aktivität erhält über ihren Namen immer dieselbe Farbe. */
const PALETTE = [
  "#e6eefd", "#e7f6ec", "#fdf1e3", "#f3e8fb", "#e3f5f7",
  "#fbe7ee", "#eef2d9", "#e9e9f8", "#f6efe1", "#e4f0fa",
];

export function activityColor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

interface Props {
  activity: string;
  /** Darstellungsvariante im Soll-/Ist-Vergleich */
  kind?: "match" | "missing" | "extra" | "repeated" | "swapped";
  /** Vorangestelltes Zeichen, z. B. „+“ */
  marker?: ReactNode;
  title?: string;
}

/** Aktivität als farbiges Kästchen in einer Variantenfolge */
export function ActivityChip({ activity, kind, marker, title }: Props) {
  const style = kind === undefined || kind === "match" ? { background: activityColor(activity) } : undefined;
  return (
    <span className={`activity-chip${kind ? ` activity-chip--${kind}` : ""}`} style={style} title={title ?? activity}>
      {marker && <span className="activity-chip__marker" aria-hidden="true">{marker}</span>}
      {activity}
    </span>
  );
}

/** Folge von Aktivitäten mit Pfeilen dazwischen */
export function ActivitySequence({ children }: { children: ReactNode[] }) {
  return (
    <ol className="activity-sequence">
      {children.map((child, i) => (
        <li key={i}>{child}</li>
      ))}
    </ol>
  );
}
