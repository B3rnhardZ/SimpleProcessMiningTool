import type { ImportNotice } from "../api/types";
import "./Notices.css";

/** Fehlermeldung in einer roten Box */
export function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="notice notice--error" role="alert">
      {message}
    </div>
  );
}

/** Liste von Import-Hinweisen (Warnungen zuerst) */
export function NoticeList({ notices }: { notices: ImportNotice[] }) {
  if (notices.length === 0) return null;
  const sorted = [...notices].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "warning" ? -1 : 1));
  return (
    <ul className="notice-list">
      {sorted.map((n, i) => (
        <li key={`${n.code}-${i}`} className={`notice notice--${n.severity}`}>
          {n.message}
        </li>
      ))}
    </ul>
  );
}
