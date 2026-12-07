/** Typen der Backend-API (spiegeln backend/app/models). */

export type ColumnType = "text" | "integer" | "decimal" | "datetime";
export type Encoding = "utf-8" | "cp1252" | "iso-8859-1";
export type Delimiter = ";" | "," | "\t" | "|";

export interface CsvFormat {
  encoding: Encoding;
  delimiter: Delimiter;
  has_header: boolean;
}

export interface DatetimeFormat {
  code: string;
  label: string;
}

export interface ColumnInfo {
  name: string;
  type: ColumnType;
  empty_count: number;
  distinct_count: number;
  samples: string[];
  /** Passende Zeitformate, bestes zuerst. Mehr als eines = mehrdeutig. */
  datetime_formats: DatetimeFormat[];
}

export interface CsvAnalysis {
  file_name: string;
  format: CsvFormat;
  columns: ColumnInfo[];
  preview: string[][];
  row_count: number;
  skipped_empty_rows: number;
}

export interface EventMapping {
  case_id: string;
  activity: string;
  timestamp: string;
  sorting: string | null;
}

export type SuggestedMapping = { [K in keyof EventMapping]: string | null };

export interface EventLogAnalysisResponse {
  session_id: string;
  analysis: CsvAnalysis;
  suggested_mapping: SuggestedMapping;
}

export interface ImportNotice {
  code: string;
  severity: "info" | "warning";
  message: string;
}

export interface AttributeInfo {
  name: string;
  type: ColumnType;
  level: "event" | "case";
}

export interface LogSummary {
  cases: number;
  events: number;
  activities: number;
  variants: number;
  start: string;
  end: string;
  attributes: AttributeInfo[];
}

export interface EventLogConfigResponse {
  summary: LogSummary;
  notices: ImportNotice[];
}

export interface CaseAttributeAnalysisResponse {
  analysis: CsvAnalysis;
  suggested_case_id_column: string | null;
  match_ratios: Record<string, number>;
}

export interface CaseAttributeConfigResponse {
  total_cases: number;
  cases_with_attributes: number;
  ignored_rows: number;
  attributes: AttributeInfo[];
  notices: ImportNotice[];
  summary: LogSummary;
}

// --- Prozessgraph ------------------------------------------------------------

export interface GraphParams {
  /** Anteil der angezeigten Aktivitäten, 0–1 */
  activity_threshold: number;
  /** Anteil der angezeigten Pfade, 0–1 */
  path_threshold: number;
}

/** Zeit zwischen zwei direkt aufeinanderfolgenden Ereignissen, in Sekunden */
export interface DurationStats {
  mean: number;
  median: number;
  min: number;
  max: number;
}

export interface GraphNode {
  id: string;
  label: string;
  type: "start" | "end" | "activity";
  frequency: number;
  cases: number;
  case_share: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  frequency: number;
  duration: DurationStats | null;
}

export interface GraphStats {
  cases: number;
  events: number;
  activities_total: number;
  activities_shown: number;
  paths_total: number;
  paths_shown: number;
}

export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  stats: GraphStats;
}
