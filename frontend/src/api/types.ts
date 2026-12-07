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

/** Mitgeliefertes Beispiel (CR-2) */
export interface ExampleInfo {
  id: string;
  title: string;
  description: string;
  has_case_attributes: boolean;
}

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
  /** Anteil der angezeigten Aktivitäten, 0–1 (Variante 1 zuerst); null = genau die Aktivitäten von Variante 1 */
  activity_threshold: number | null;
  /** Anteil der angezeigten Pfade, 0–1 (Variante 1 zuerst); null = genau die Pfade von Variante 1 */
  path_threshold: number | null;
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
  /** vor Anwendung der Filter */
  cases_unfiltered: number;
  events_unfiltered: number;
}

export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  stats: GraphStats;
}

// --- Filter ------------------------------------------------------------------

export interface TimeframeFilter {
  type: "timeframe";
  /** lokale Zeit ohne Zeitzone, z. B. "2025-03-01T08:00" */
  start: string;
  end: string;
  mode: "contained" | "started" | "completed" | "intersecting";
}

export interface VariantFilter {
  type: "variants";
  top_n?: number;
  variant_ids?: string[];
}

export interface ActivityFilter {
  type: "activities";
  activities: string[];
  mode: "contains_any" | "contains_none" | "remove_events";
}

export interface EndpointFilter {
  type: "endpoints";
  start_activities: string[];
  end_activities: string[];
}

export interface CaseDurationFilter {
  type: "case_duration";
  min_seconds?: number;
  max_seconds?: number;
}

export interface AttributeFilter {
  type: "attribute";
  attribute: string;
  level: "event" | "case";
  values?: string[];
  min?: number;
  max?: number;
  scope?: "cases" | "events";
}

export type FilterSpec =
  | TimeframeFilter
  | VariantFilter
  | ActivityFilter
  | EndpointFilter
  | CaseDurationFilter
  | AttributeFilter;

export interface ValueCount {
  value: string;
  count: number;
}

export interface AttributeMetadata {
  name: string;
  level: "event" | "case";
  type: ColumnType;
  values: ValueCount[];
  values_truncated: boolean;
  min: number | null;
  max: number | null;
}

export interface LogMetadata {
  activities: ValueCount[];
  start_activities: ValueCount[];
  end_activities: ValueCount[];
  start: string;
  end: string;
  min_case_duration: number;
  max_case_duration: number;
  variants: number;
  attributes: AttributeMetadata[];
}

// --- Varianten und Soll-/Ist-Vergleich -----------------------------------------

export interface VariantInfo {
  id: string;
  rank: number;
  activities: string[];
  cases: number;
  share: number;
  cumulative_share: number;
  /** Durchlaufzeit der Fälle dieser Variante in Sekunden */
  mean_duration: number;
  median_duration: number;
}

export interface VariantsResponse {
  variants: VariantInfo[];
  total_cases: number;
}

export type StepKind = "match" | "missing" | "extra" | "repeated" | "swapped";

export interface AlignmentStep {
  kind: StepKind;
  activity: string;
}

export interface Deviations {
  missing: string[];
  extra: string[];
  repeated: string[];
  swapped: string[];
}

export interface VariantComparison {
  variant: VariantInfo;
  similarity: number;
  is_reference: boolean;
  steps: AlignmentStep[];
  deviations: Deviations;
}

export interface ConformanceResponse {
  reference: VariantInfo | null;
  comparisons: VariantComparison[];
  total_cases: number;
  conforming_cases: number;
  mean_similarity: number;
}
