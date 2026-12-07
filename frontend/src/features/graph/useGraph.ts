import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import type { FilterSpec, GraphParams, GraphResponse } from "../../api/types";

/** Wartezeit nach der letzten Änderung (Regler, Haken), bevor neu berechnet wird */
export const RECALC_DELAY_MS = 250;

interface GraphState {
  graph: GraphResponse | null;
  loading: boolean;
  error: string | null;
}

/**
 * Lädt den Prozessgraphen. Die erste Anfrage geht sofort raus, spätere Änderungen werden
 * kurz gesammelt (mehrere Reglerzüge oder Klicks = eine Anfrage); veraltete Anfragen werden
 * abgebrochen. Mit `enabled = false` wird nichts geladen und der Graph geleert.
 */
export function useGraph(sessionId: string, params: GraphParams, filters: FilterSpec[], enabled = true): GraphState {
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedOnce = useRef(false);
  // Inhalt statt Objektidentität vergleichen, damit neu erzeugte, gleiche Filterlisten nichts auslösen
  const key = JSON.stringify([sessionId, params, filters, enabled]);

  useEffect(() => {
    if (!enabled) {
      setGraph(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        setLoading(true);
        try {
          const result = await api.graph(sessionId, params, filters, { signal: controller.signal });
          loadedOnce.current = true;
          setGraph(result);
          setError(null);
        } catch (e) {
          if (controller.signal.aborted) return;
          setError(e instanceof ApiError ? e.message : String(e));
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      },
      loadedOnce.current ? RECALC_DELAY_MS : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key]);

  return { graph, loading, error };
}
