"""Erzeugt aus einer eingelesenen CSV und der Spaltenzuordnung ein Event-Log."""

from __future__ import annotations

from dataclasses import dataclass

import pandas as pd

from app.services.csv_import.column_types import (
    best_datetime_formats,
    convert_column,
    datetime_format,
    parse_datetime,
    parse_number,
)
from app.services.csv_import.errors import CsvImportError, ImportNotice, format_examples, format_int
from app.services.csv_import.parsing import ParsedTable
from app.services.event_log import (
    ACTIVITY_COL,
    CASE_COL,
    ROW_COL,
    SORT_COL,
    TIMESTAMP_COL,
    AttributeInfo,
    EventLog,
)

# Ab diesem Verhältnis Fälle/Ereignisse wird vor einer falschen Fall-ID-Spalte gewarnt
SINGLE_EVENT_CASE_RATIO = 0.9


@dataclass(frozen=True)
class EventMapping:
    case_id: str
    activity: str
    timestamp: str
    sorting: str | None = None


def _validate_mapping(table: ParsedTable, mapping: EventMapping) -> None:
    required = {"Fall-ID": mapping.case_id, "Aktivität": mapping.activity, "Zeitstempel": mapping.timestamp}
    for label, column in [*required.items(), ("Sortierung", mapping.sorting)]:
        if column is not None and column not in table.columns:
            raise CsvImportError(f"Die Spalte „{column}“ ({label}) gibt es in der Datei nicht.")
    chosen = [c for c in (*required.values(), mapping.sorting) if c is not None]
    if len(chosen) != len(set(chosen)):
        raise CsvImportError(
            "Jede Spalte darf nur einmal zugeordnet werden. Bitte wähle für Fall-ID, "
            "Aktivität, Zeitstempel und Sortierung unterschiedliche Spalten."
        )


def _resolve_timestamp_format(raw: pd.Series, column: str, requested: str | None) -> str:
    if requested is not None:
        try:
            return datetime_format(requested).code
        except ValueError:
            raise CsvImportError(f"Das Zeitformat „{requested}“ wird nicht unterstützt.") from None
    candidates = best_datetime_formats(raw)
    if not candidates:
        raise CsvImportError(
            f"In der Spalte „{column}“ wurden keine Datums- oder Zeitangaben erkannt. "
            "Bitte prüfe, ob die richtige Spalte als Zeitstempel gewählt ist."
        )
    return candidates[0].code


def build_event_log(
    table: ParsedTable, mapping: EventMapping, timestamp_format: str | None = None
) -> tuple[EventLog, list[ImportNotice]]:
    _validate_mapping(table, mapping)
    notices: list[ImportNotice] = []
    df = pd.DataFrame(table.rows, columns=table.columns, dtype="string").fillna("")

    case_raw, activity_raw, ts_raw = df[mapping.case_id], df[mapping.activity], df[mapping.timestamp]
    ts_code = _resolve_timestamp_format(ts_raw, mapping.timestamp, timestamp_format)
    timestamps = parse_datetime(ts_raw, ts_code)

    missing_case = case_raw == ""
    missing_activity = activity_raw == ""
    missing_ts = ts_raw == ""
    invalid_ts = ~missing_ts & timestamps.isna()

    for mask, what in (
        (missing_case, "keine Fall-ID"),
        (missing_activity, "keine Aktivität"),
        (missing_ts, "keinen Zeitstempel"),
    ):
        if count := int(mask.sum()):
            notices.append(ImportNotice(
                "missing_values", "warning",
                f"{format_int(count)} Zeilen haben {what} und werden ignoriert.",
            ))
    if count := int(invalid_ts.sum()):
        examples = list(dict.fromkeys(ts_raw[invalid_ts].tolist()))
        notices.append(ImportNotice(
            "invalid_timestamps", "warning",
            f"{format_int(count)} Zeitstempel konnten nicht gelesen werden und werden ignoriert, "
            f"z. B. {format_examples(examples)}. Passt das gewählte Zeitformat?",
        ))

    keep = ~(missing_case | missing_activity | missing_ts | invalid_ts)
    if not keep.any():
        raise CsvImportError(
            "Nach der Prüfung bleibt kein gültiges Ereignis übrig. Bitte prüfe die Spaltenzuordnung "
            "und das Zeitformat."
        )

    events = pd.DataFrame({
        CASE_COL: case_raw,
        ACTIVITY_COL: activity_raw,
        TIMESTAMP_COL: timestamps,
        ROW_COL: range(len(df)),
    })
    sort_keys = [CASE_COL, TIMESTAMP_COL]
    if mapping.sorting is not None:
        profile = table.profile(mapping.sorting)
        sort_values = parse_number(df[mapping.sorting].replace("", None), profile.decimal_separator)
        events[SORT_COL] = sort_values
        if count := int((keep & sort_values.isna()).sum()):
            notices.append(ImportNotice(
                "invalid_sorting", "warning",
                f"{format_int(count)} Werte der Sortierspalte sind keine Zahlen; "
                "diese Ereignisse werden innerhalb gleicher Zeitpunkte zuletzt einsortiert.",
            ))
        sort_keys.append(SORT_COL)
    sort_keys.append(ROW_COL)

    mapped = {mapping.case_id, mapping.activity, mapping.timestamp, mapping.sorting}
    attributes: list[AttributeInfo] = []
    for column, profile in zip(table.columns, table.profiles):
        if column in mapped:
            continue
        events[column] = convert_column(df[column], profile)
        attributes.append(AttributeInfo(name=column, type=profile.type, level="event"))

    events = events[keep].sort_values(sort_keys, kind="mergesort", na_position="last")
    events = events.reset_index(drop=True)
    log = EventLog(events=events, event_attributes=attributes)

    notices.extend(_structure_notices(table, events, has_sorting=mapping.sorting is not None))
    return log, notices


def _structure_notices(table: ParsedTable, events: pd.DataFrame, *, has_sorting: bool) -> list[ImportNotice]:
    notices: list[ImportNotice] = []
    n_events, n_cases = len(events), events[CASE_COL].nunique()
    if n_events >= 10 and n_cases / n_events > SINGLE_EVENT_CASE_RATIO:
        notices.append(ImportNotice(
            "single_event_cases", "warning",
            "Fast jeder Fall besteht nur aus einem einzigen Ereignis. "
            "Ist die richtige Spalte als Fall-ID gewählt?",
        ))
    if not has_sorting:
        same_time = events.duplicated([CASE_COL, TIMESTAMP_COL], keep=False)
        if count := int(same_time.sum()):
            notices.append(ImportNotice(
                "equal_timestamps", "info",
                f"{format_int(count)} Ereignisse haben innerhalb ihres Falls denselben Zeitstempel "
                "wie ein anderes Ereignis. Ihre Reihenfolge richtet sich nach der Reihenfolge in der "
                "Datei. Tipp: Ordne eine Sortierspalte zu, falls vorhanden.",
            ))
    if table.irregular_rows:
        notices.append(ImportNotice(
            "irregular_rows", "warning",
            f"{format_int(table.irregular_rows)} Zeilen haben eine abweichende Anzahl an Spalten; "
            "fehlende Werte wurden leer gelassen, überzählige ignoriert.",
        ))
    if table.skipped_empty_rows:
        notices.append(ImportNotice(
            "empty_rows", "info",
            f"{format_int(table.skipped_empty_rows)} leere Zeilen wurden übersprungen.",
        ))
    return notices
