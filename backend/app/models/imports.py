"""API-Verträge für den CSV-Import (Event-Log und Fallattribute)."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

ColumnType = Literal["text", "integer", "decimal", "datetime"]
Encoding = Literal["utf-8", "cp1252", "iso-8859-1"]
Delimiter = Literal[";", ",", "\t", "|"]


class ExampleInfoModel(BaseModel):
    id: str
    title: str
    description: str
    has_case_attributes: bool


class ExampleRequest(BaseModel):
    example_id: str


class CsvFormatModel(BaseModel):
    encoding: Encoding
    delimiter: Delimiter
    has_header: bool


class DatetimeFormatModel(BaseModel):
    code: str
    label: str


class ColumnInfo(BaseModel):
    name: str
    type: ColumnType
    empty_count: int
    distinct_count: int
    samples: list[str]
    datetime_formats: list[DatetimeFormatModel] = Field(
        description="Passende Zeitformate, bestes zuerst. Mehr als eines bedeutet: mehrdeutig."
    )


class CsvAnalysis(BaseModel):
    file_name: str
    format: CsvFormatModel
    columns: list[ColumnInfo]
    preview: list[list[str]] = Field(description="Die ersten Datenzeilen")
    row_count: int
    skipped_empty_rows: int


class FormatRequest(BaseModel):
    format: CsvFormatModel


# --- Event-Log --------------------------------------------------------------


class SuggestedMapping(BaseModel):
    case_id: str | None
    activity: str | None
    timestamp: str | None
    sorting: str | None


class EventLogAnalysisResponse(BaseModel):
    session_id: str
    analysis: CsvAnalysis
    suggested_mapping: SuggestedMapping


class EventMappingModel(BaseModel):
    case_id: str
    activity: str
    timestamp: str
    sorting: str | None = None


class EventLogConfigRequest(BaseModel):
    format: CsvFormatModel
    mapping: EventMappingModel
    timestamp_format: str | None = Field(
        default=None, description="Code eines Zeitformats; ohne Angabe wird es automatisch erkannt."
    )


class ImportNoticeModel(BaseModel):
    code: str
    severity: Literal["info", "warning"]
    message: str


class AttributeInfoModel(BaseModel):
    name: str
    type: ColumnType
    level: Literal["event", "case"]


class LogSummaryModel(BaseModel):
    cases: int
    events: int
    activities: int
    variants: int
    start: datetime
    end: datetime
    attributes: list[AttributeInfoModel]


class EventLogConfigResponse(BaseModel):
    summary: LogSummaryModel
    notices: list[ImportNoticeModel]


# --- Fallattribute ----------------------------------------------------------


class CaseAttributeAnalysisResponse(BaseModel):
    analysis: CsvAnalysis
    suggested_case_id_column: str | None
    match_ratios: dict[str, float]


class CaseAttributeConfigRequest(BaseModel):
    format: CsvFormatModel
    case_id_column: str


class CaseAttributeConfigResponse(BaseModel):
    total_cases: int
    cases_with_attributes: int
    ignored_rows: int
    attributes: list[AttributeInfoModel]
    notices: list[ImportNoticeModel]
    summary: LogSummaryModel
