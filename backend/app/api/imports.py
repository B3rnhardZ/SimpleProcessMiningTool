"""Endpunkte für den CSV-Import: Event-Log hochladen, zuordnen und optional Fallattribute ergänzen."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response, UploadFile, status

from app.api.dependencies import get_store, require_session
from app.config import Settings
from app.examples import Example, UnknownExampleError, get_example, read_file
from app.models.imports import (
    AttributeInfoModel,
    CaseAttributeAnalysisResponse,
    CaseAttributeConfigRequest,
    CaseAttributeConfigResponse,
    ColumnInfo,
    CsvAnalysis,
    CsvFormatModel,
    DatetimeFormatModel,
    EventLogAnalysisResponse,
    EventLogConfigRequest,
    EventLogConfigResponse,
    ExampleRequest,
    FormatRequest,
    ImportNoticeModel,
    LogSummaryModel,
    SuggestedMapping,
)
from app.services.csv_import.case_attributes import (
    attach_case_attributes,
    detach_case_attributes,
    suggest_case_id_column,
)
from app.services.csv_import.errors import ImportNotice
from app.services.csv_import.event_log_builder import EventMapping, build_event_log
from app.services.csv_import.mapping import suggest_event_mapping
from app.services.csv_import.parsing import CsvFormat, ParsedTable, parse_csv
from app.services.event_log import EventLog, summarize
from app.session_store import Session, SessionStore

router = APIRouter(prefix="/sessions", tags=["Import"])

PREVIEW_ROWS = 20

# Schlüssel im Session-Speicher
EVENT_FILE = "event_file"
EVENT_LOG = "event_log"
CASE_FILE = "case_file"
EXAMPLE = "example"


def _settings(request: Request) -> Settings:
    return request.app.state.settings


def _read_upload(file: UploadFile, settings: Settings) -> tuple[str, bytes]:
    name = file.filename or "datei.csv"
    if not name.lower().endswith(".csv"):
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            "Bitte lade eine CSV-Datei hoch (Dateiendung .csv).",
        )
    data = file.file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        limit_mb = settings.max_upload_bytes // (1024 * 1024)
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE,
            f"Die Datei ist zu groß. Erlaubt sind höchstens {limit_mb} MB.",
        )
    if not data:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Die Datei ist leer.")
    return name, data


def _to_format(model: CsvFormatModel) -> CsvFormat:
    return CsvFormat(encoding=model.encoding, delimiter=model.delimiter, has_header=model.has_header)


def _analysis(file_name: str, table: ParsedTable) -> CsvAnalysis:
    return CsvAnalysis(
        file_name=file_name,
        format=CsvFormatModel(
            encoding=table.format.encoding,  # type: ignore[arg-type]
            delimiter=table.format.delimiter,  # type: ignore[arg-type]
            has_header=table.format.has_header,
        ),
        columns=[
            ColumnInfo(
                name=p.name,
                type=p.type,
                empty_count=p.empty_count,
                distinct_count=p.distinct_count,
                samples=p.samples,
                datetime_formats=[DatetimeFormatModel(code=f.code, label=f.label) for f in p.datetime_formats],
            )
            for p in table.profiles
        ],
        preview=table.rows[:PREVIEW_ROWS],
        row_count=len(table.rows),
        skipped_empty_rows=table.skipped_empty_rows,
    )


def _event_analysis(session: Session, table: ParsedTable) -> EventLogAnalysisResponse:
    suggestion = suggest_event_mapping(table.profiles)
    return EventLogAnalysisResponse(
        session_id=session.id,
        analysis=_analysis(session.data[EVENT_FILE][0], table),
        suggested_mapping=SuggestedMapping(**vars(suggestion)),
    )


def _notices(notices: list[ImportNotice]) -> list[ImportNoticeModel]:
    return [ImportNoticeModel(code=n.code, severity=n.severity, message=n.message) for n in notices]


def _summary(log: EventLog) -> LogSummaryModel:
    summary = summarize(log)
    return LogSummaryModel.model_validate(summary, from_attributes=True)


def _require_event_log(session: Session) -> EventLog:
    log = session.data.get(EVENT_LOG)
    if log is None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Bitte ordne zuerst die Spalten des Event-Logs zu.",
        )
    return log


def _require_case_file(session: Session) -> tuple[str, bytes]:
    file = session.data.get(CASE_FILE)
    if file is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Bitte lade zuerst eine Datei mit Fallattributen hoch.")
    return file


def _example(example_id: str) -> Example:
    try:
        return get_example(example_id)
    except UnknownExampleError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dieses Beispiel gibt es nicht.") from None


# --- Event-Log --------------------------------------------------------------


@router.post("", response_model=EventLogAnalysisResponse, status_code=status.HTTP_201_CREATED)
def upload_event_log(
    file: UploadFile, request: Request, store: SessionStore = Depends(get_store)
) -> EventLogAnalysisResponse:
    """Event-Log hochladen: legt eine Session an und liefert erkannte Einstellungen, Vorschau und Zuordnungsvorschlag."""
    settings = _settings(request)
    name, data = _read_upload(file, settings)
    table = parse_csv(data, max_rows=settings.max_rows)
    session = store.create()
    session.data[EVENT_FILE] = (name, data)
    return _event_analysis(session, table)


@router.post("/from-example", response_model=EventLogAnalysisResponse, status_code=status.HTTP_201_CREATED)
def event_log_from_example(
    body: ExampleRequest, request: Request, store: SessionStore = Depends(get_store)
) -> EventLogAnalysisResponse:
    """Mitgeliefertes Beispiel laden; es wird genau wie ein Upload behandelt (CR-2)."""
    example = _example(body.example_id)
    data = read_file(example.event_file)
    table = parse_csv(data, max_rows=_settings(request).max_rows)
    session = store.create()
    session.data[EVENT_FILE] = (example.event_file, data)
    session.data[EXAMPLE] = example.id
    return _event_analysis(session, table)


@router.post("/{session_id}/preview", response_model=EventLogAnalysisResponse)
def preview_event_log(
    body: FormatRequest, request: Request, session: Session = Depends(require_session)
) -> EventLogAnalysisResponse:
    """Event-Log mit geänderten Einstellungen (Kodierung, Trennzeichen, Kopfzeile) erneut einlesen."""
    _, data = session.data[EVENT_FILE]
    table = parse_csv(data, _to_format(body.format), max_rows=_settings(request).max_rows)
    return _event_analysis(session, table)


@router.put("/{session_id}/config", response_model=EventLogConfigResponse)
def configure_event_log(
    body: EventLogConfigRequest, request: Request, session: Session = Depends(require_session)
) -> EventLogConfigResponse:
    """Spaltenzuordnung bestätigen: prüft die Daten und baut das Event-Log auf."""
    _, data = session.data[EVENT_FILE]
    table = parse_csv(data, _to_format(body.format), max_rows=_settings(request).max_rows)
    mapping = EventMapping(**body.mapping.model_dump())
    log, notices = build_event_log(table, mapping, body.timestamp_format)
    session.data[EVENT_LOG] = log
    # Eine neue Zuordnung macht vorhandene Fallattribute ungültig
    if session.data.pop(CASE_FILE, None) is not None:
        notices.append(ImportNotice(
            "case_attributes_removed", "info",
            "Die bisher hochgeladenen Fallattribute wurden entfernt. Bitte lade sie bei Bedarf erneut hoch.",
        ))
    return EventLogConfigResponse(summary=_summary(log), notices=_notices(notices))


# --- Fallattribute ----------------------------------------------------------


def _case_analysis(name: str, table: ParsedTable, log: EventLog) -> CaseAttributeAnalysisResponse:
    suggestion = suggest_case_id_column(table, log.case_ids)
    return CaseAttributeAnalysisResponse(
        analysis=_analysis(name, table),
        suggested_case_id_column=suggestion.column,
        match_ratios=suggestion.match_ratios,
    )


@router.post("/{session_id}/case-attributes", response_model=CaseAttributeAnalysisResponse)
def upload_case_attributes(
    file: UploadFile, request: Request, session: Session = Depends(require_session)
) -> CaseAttributeAnalysisResponse:
    """Datei mit Fallattributen hochladen (eine Zeile je Fall)."""
    log = _require_event_log(session)
    settings = _settings(request)
    name, data = _read_upload(file, settings)
    table = parse_csv(data, max_rows=settings.max_rows)
    session.data[CASE_FILE] = (name, data)
    return _case_analysis(name, table, log)


@router.post("/{session_id}/case-attributes/from-example", response_model=CaseAttributeAnalysisResponse)
def case_attributes_from_example(request: Request, session: Session = Depends(require_session)) -> CaseAttributeAnalysisResponse:
    """Fallattribute des Beispiels laden – nur, wenn das Event-Log selbst aus dem Beispiel stammt."""
    log = _require_event_log(session)
    example_id = session.data.get(EXAMPLE)
    example = get_example(example_id) if example_id else None
    if example is None or example.case_file is None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Beispiel-Fallattribute gibt es nur, wenn auch das Event-Log aus dem Beispiel stammt.",
        )
    data = read_file(example.case_file)
    table = parse_csv(data, max_rows=_settings(request).max_rows)
    session.data[CASE_FILE] = (example.case_file, data)
    return _case_analysis(example.case_file, table, log)


@router.post("/{session_id}/case-attributes/preview", response_model=CaseAttributeAnalysisResponse)
def preview_case_attributes(
    body: FormatRequest, request: Request, session: Session = Depends(require_session)
) -> CaseAttributeAnalysisResponse:
    log = _require_event_log(session)
    name, data = _require_case_file(session)
    table = parse_csv(data, _to_format(body.format), max_rows=_settings(request).max_rows)
    return _case_analysis(name, table, log)


@router.put("/{session_id}/case-attributes/config", response_model=CaseAttributeConfigResponse)
def configure_case_attributes(
    body: CaseAttributeConfigRequest, request: Request, session: Session = Depends(require_session)
) -> CaseAttributeConfigResponse:
    """Fall-ID-Spalte bestätigen und die Fallattribute mit dem Event-Log verknüpfen."""
    log = detach_case_attributes(_require_event_log(session))
    _, data = _require_case_file(session)
    table = parse_csv(data, _to_format(body.format), max_rows=_settings(request).max_rows)
    new_log, result, notices = attach_case_attributes(log, table, body.case_id_column)
    session.data[EVENT_LOG] = new_log
    return CaseAttributeConfigResponse(
        total_cases=result.total_cases,
        cases_with_attributes=result.cases_with_attributes,
        ignored_rows=result.ignored_rows,
        attributes=[AttributeInfoModel.model_validate(a, from_attributes=True) for a in result.attributes],
        notices=_notices(notices),
        summary=_summary(new_log),
    )


@router.delete("/{session_id}/case-attributes", status_code=status.HTTP_204_NO_CONTENT)
def delete_case_attributes(session: Session = Depends(require_session)) -> Response:
    """Fallattribute entfernen; das Event-Log bleibt erhalten."""
    session.data.pop(CASE_FILE, None)
    if (log := session.data.get(EVENT_LOG)) is not None:
        session.data[EVENT_LOG] = detach_case_attributes(log)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

