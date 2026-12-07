import { useEffect, useState, type DependencyList } from "react";
import { ApiError } from "../api/client";

interface RemoteState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

/**
 * Lädt Daten, sobald sich die Abhängigkeiten ändern. Veraltete Anfragen werden abgebrochen,
 * bisherige Daten bleiben bis zum Eintreffen der neuen sichtbar.
 */
export function useRemote<T>(load: (signal: AbortSignal) => Promise<T>, deps: DependencyList): RemoteState<T> {
  const [state, setState] = useState<RemoteState<T>>({ data: null, loading: true, error: null });

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true }));
    load(controller.signal)
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((e) => {
        if (controller.signal.aborted) return;
        setState((s) => ({ ...s, loading: false, error: e instanceof ApiError ? e.message : String(e) }));
      });
    return () => controller.abort();
    // load wird bei jedem Rendern neu erzeugt; maßgeblich sind die übergebenen Abhängigkeiten
  }, deps);

  return state;
}
