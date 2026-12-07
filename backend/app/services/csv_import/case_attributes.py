"""Verknüpft eine zweite CSV mit Fallattributen über die Fall-ID mit dem Event-Log."""

from __future__ import annotations

from dataclasses import dataclass, replace

import pandas as pd

from app.services.csv_import.column_types import convert_column
from app.services.csv_import.errors import CsvImportError, ImportNotice, format_examples, format_int
from app.services.csv_import.mapping import CASE_KEYS, name_score
from app.services.csv_import.parsing import ParsedTable
from app.services.event_log import RESERVED_COLUMNS, AttributeInfo, EventLog

CASE_SUFFIX = " (Fall)"


@dataclass(frozen=True)
class CaseIdSuggestion:
    column: str | None
    # Je Spalte: Anzahl verschiedener Werte, die einer Fall-ID im Event-Log entsprechen,
    # geteilt durch die Zeilenzahl. 1.0 = jede Zeile hat eine eigene, passende Fall-ID.
    match_ratios: dict[str, float]


@dataclass(frozen=True)
class CaseAttributeResult:
    total_cases: int
    cases_with_attributes: int
    ignored_rows: int
    attributes: list[AttributeInfo]


def suggest_case_id_column(table: ParsedTable, case_ids: set[str]) -> CaseIdSuggestion:
    ratios: dict[str, float] = {}
    for index, column in enumerate(table.columns):
        values = [row[index] for row in table.rows]
        ratios[column] = len(set(values) & case_ids) / len(values) if values else 0.0

    def rank(column: str) -> tuple[float, tuple[int, int]]:
        return ratios[column], name_score(column, CASE_KEYS) or (0, 0)

    best = max(table.columns, key=rank)
    if ratios[best] == 0 and name_score(best, CASE_KEYS) is None:
        best = table.columns[0]
    return CaseIdSuggestion(column=best, match_ratios=ratios)


def attach_case_attributes(
    log: EventLog, table: ParsedTable, case_id_column: str
) -> tuple[EventLog, CaseAttributeResult, list[ImportNotice]]:
    if case_id_column not in table.columns:
        raise CsvImportError(f"Die Spalte „{case_id_column}“ gibt es in der Datei nicht.")
    if len(table.columns) < 2:
        raise CsvImportError("Die Datei enthält außer der Fall-ID keine weiteren Spalten.")

    notices: list[ImportNotice] = []
    df = pd.DataFrame(table.rows, columns=table.columns, dtype="string").fillna("")
    ids = df[case_id_column]

    duplicated = ids[(ids != "") & ids.duplicated(keep=False)]
    if not duplicated.empty:
        examples = list(dict.fromkeys(duplicated.tolist()))
        raise CsvImportError(
            f"{format_int(len(examples))} Fall-IDs kommen in der Datei mehrfach vor, z. B. "
            f"{format_examples(examples)}. Jeder Fall darf nur eine Zeile haben."
        )

    case_ids = log.case_ids
    matched = ids.isin(case_ids)
    if not matched.any():
        raise CsvImportError(
            f"Keine einzige Fall-ID aus der Spalte „{case_id_column}“ passt zu den Fällen im "
            "Event-Log. Ist die richtige Spalte gewählt?"
        )

    empty_ids = int((ids == "").sum())
    unmatched = int((~matched & (ids != "")).sum())
    if empty_ids:
        notices.append(ImportNotice(
            "missing_case_id", "warning",
            f"{format_int(empty_ids)} Zeilen haben keine Fall-ID und werden ignoriert.",
        ))
    if unmatched:
        notices.append(ImportNotice(
            "unmatched_rows", "info",
            f"{format_int(unmatched)} Zeilen gehören zu keinem Fall im Event-Log und werden ignoriert.",
        ))
    missing_cases = len(case_ids) - int(matched.sum())
    if missing_cases:
        notices.append(ImportNotice(
            "cases_without_attributes", "warning",
            f"Für {format_int(missing_cases)} Fälle gibt es keine Fallattribute; "
            "diese Fälle werden trotzdem analysiert.",
        ))

    reserved = RESERVED_COLUMNS | {a.name for a in log.event_attributes}
    attributes: list[AttributeInfo] = []
    columns: dict[str, object] = {}
    renamed: list[str] = []
    for column, profile in zip(table.columns, table.profiles):
        if column == case_id_column:
            continue
        name = column
        if name in reserved:
            name = f"{column}{CASE_SUFFIX}"
            renamed.append(column)
        # .array: Werte ohne alten Zeilenindex übernehmen (Datentyp bleibt erhalten)
        columns[name] = convert_column(df[column], profile)[matched].array
        attributes.append(AttributeInfo(name=name, type=profile.type, level="case"))
    if renamed:
        notices.append(ImportNotice(
            "renamed_columns", "info",
            f"Diese Spalten gibt es auch im Event-Log und heißen deshalb mit dem Zusatz "
            f"„{CASE_SUFFIX.strip()}“: {format_examples(renamed, limit=10)}.",
        ))

    case_df = pd.DataFrame(columns, index=pd.Index(ids[matched], name="case_id"))
    new_log = replace(log, case_attributes=case_df, case_attribute_info=attributes)
    result = CaseAttributeResult(
        total_cases=len(case_ids),
        cases_with_attributes=int(matched.sum()),
        ignored_rows=empty_ids + unmatched,
        attributes=attributes,
    )
    if table.skipped_empty_rows:
        notices.append(ImportNotice(
            "empty_rows", "info",
            f"{format_int(table.skipped_empty_rows)} leere Zeilen wurden übersprungen.",
        ))
    return new_log, result, notices


def detach_case_attributes(log: EventLog) -> EventLog:
    return replace(log, case_attributes=None, case_attribute_info=[])
