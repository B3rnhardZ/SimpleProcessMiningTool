/** Typisierter Zugriff auf die Backend-API. */

import type {
  CaseAttributeAnalysisResponse,
  CaseAttributeConfigResponse,
  ConformanceResponse,
  CsvFormat,
  EventLogAnalysisResponse,
  EventLogConfigResponse,
  EventMapping,
  ExampleInfo,
  FilterSpec,
  GraphParams,
  GraphResponse,
  LogMetadata,
  VariantsResponse,
} from "./types";

const API_BASE = "/api";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, init);
  } catch (error) {
    // Abgebrochene Anfragen (z. B. veraltete Graph-Anfragen) unverändert weiterreichen
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "Der Server ist nicht erreichbar. Bitte versuche es später erneut.");
  }
  if (!response.ok) {
    let message = `Unerwarteter Fehler (${response.status}).`;
    try {
      const body = (await response.json()) as { detail?: unknown };
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail) && typeof body.detail[0]?.msg === "string") message = body.detail[0].msg;
    } catch {
      /* Antwort ohne JSON-Inhalt */
    }
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function json(method: string, body: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function upload(file: File): RequestInit {
  const data = new FormData();
  data.append("file", file);
  return { method: "POST", body: data };
}

const session = (id: string) => `/sessions/${encodeURIComponent(id)}`;

export interface HealthResponse {
  status: "ok";
}

export const api = {
  health: () => request<HealthResponse>("/health"),

  deleteSession: (sessionId: string) => request<void>(session(sessionId), { method: "DELETE" }),

  uploadEventLog: (file: File) => request<EventLogAnalysisResponse>("/sessions", upload(file)),

  examples: () => request<ExampleInfo[]>("/examples"),

  /** Beispiel laden – Antwort wie beim Upload */
  eventLogFromExample: (exampleId: string) =>
    request<EventLogAnalysisResponse>("/sessions/from-example", json("POST", { example_id: exampleId })),

  previewEventLog: (sessionId: string, format: CsvFormat) =>
    request<EventLogAnalysisResponse>(`${session(sessionId)}/preview`, json("POST", { format })),

  configureEventLog: (
    sessionId: string,
    format: CsvFormat,
    mapping: EventMapping,
    timestampFormat: string | null,
  ) =>
    request<EventLogConfigResponse>(
      `${session(sessionId)}/config`,
      json("PUT", { format, mapping, timestamp_format: timestampFormat }),
    ),

  uploadCaseAttributes: (sessionId: string, file: File) =>
    request<CaseAttributeAnalysisResponse>(`${session(sessionId)}/case-attributes`, upload(file)),

  caseAttributesFromExample: (sessionId: string) =>
    request<CaseAttributeAnalysisResponse>(`${session(sessionId)}/case-attributes/from-example`, { method: "POST" }),

  previewCaseAttributes: (sessionId: string, format: CsvFormat) =>
    request<CaseAttributeAnalysisResponse>(
      `${session(sessionId)}/case-attributes/preview`,
      json("POST", { format }),
    ),

  configureCaseAttributes: (sessionId: string, format: CsvFormat, caseIdColumn: string) =>
    request<CaseAttributeConfigResponse>(
      `${session(sessionId)}/case-attributes/config`,
      json("PUT", { format, case_id_column: caseIdColumn }),
    ),

  deleteCaseAttributes: (sessionId: string) =>
    request<void>(`${session(sessionId)}/case-attributes`, { method: "DELETE" }),

  graph: (sessionId: string, params: GraphParams, filters: FilterSpec[], init?: Pick<RequestInit, "signal">) =>
    request<GraphResponse>(`${session(sessionId)}/graph`, { ...json("POST", { params, filters }), ...init }),

  metadata: (sessionId: string) => request<LogMetadata>(`${session(sessionId)}/metadata`),

  variants: (sessionId: string, filters: FilterSpec[], init?: Pick<RequestInit, "signal">) =>
    request<VariantsResponse>(`${session(sessionId)}/variants`, { ...json("POST", { filters }), ...init }),

  conformance: (
    sessionId: string,
    filters: FilterSpec[],
    referenceVariantId: string | null,
    init?: Pick<RequestInit, "signal">,
  ) =>
    request<ConformanceResponse>(`${session(sessionId)}/conformance`, {
      ...json("POST", { filters, reference_variant_id: referenceVariantId }),
      ...init,
    }),
};
