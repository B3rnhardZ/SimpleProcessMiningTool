"""Vorschläge für die Spaltenzuordnung anhand von Spaltennamen und Datentypen."""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.services.csv_import.column_types import ColumnProfile

CASE_KEYS = (
    "caseid", "casekey", "case", "fallid", "fallnummer", "fall", "vorgangsnummer", "vorgang",
    "auftragsnummer", "auftrag", "ticket", "id",
)
ACTIVITY_KEYS = (
    "activity", "aktivitaet", "taetigkeit", "event", "ereignis", "schritt", "action", "task",
)
TIMESTAMP_KEYS = (
    "timestamp", "eventtime", "zeitstempel", "zeitpunkt", "time", "zeit", "datum", "date",
)
SORTING_KEYS = (
    "sorting", "sortierung", "sortorder", "reihenfolge", "sequence", "seq", "order", "position",
)


@dataclass
class MappingSuggestion:
    case_id: str | None = None
    activity: str | None = None
    timestamp: str | None = None
    sorting: str | None = None


def normalize(name: str) -> str:
    name = name.lower()
    for src, dst in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        name = name.replace(src, dst)
    return re.sub(r"[^a-z0-9]", "", name)


def name_score(name: str, keys: tuple[str, ...]) -> tuple[int, int] | None:
    """Höher = besser. Exakter Treffer schlägt Teiltreffer, frühere Schlüssel schlagen spätere."""
    normalized = normalize(name)
    best: tuple[int, int] | None = None
    for index, key in enumerate(keys):
        if normalized == key:
            score = (2, -index)
        elif key in normalized:
            score = (1, -index)
        else:
            continue
        if best is None or score > best:
            best = score
    return best


def _best_by_name(profiles: list[ColumnProfile], keys: tuple[str, ...]) -> str | None:
    scored = [(name_score(p.name, keys), i, p.name) for i, p in enumerate(profiles)]
    scored = [(s, i, n) for s, i, n in scored if s is not None]
    if not scored:
        return None
    return max(scored, key=lambda item: (item[0], -item[1]))[2]


def suggest_event_mapping(profiles: list[ColumnProfile]) -> MappingSuggestion:
    suggestion = MappingSuggestion()
    used: set[str] = set()

    def free(predicate=lambda p: True) -> list[ColumnProfile]:
        return [p for p in profiles if p.name not in used and predicate(p)]

    datetime_cols = free(lambda p: p.type == "datetime")
    suggestion.timestamp = _best_by_name(datetime_cols, TIMESTAMP_KEYS) or (
        datetime_cols[0].name if datetime_cols else None
    )
    if suggestion.timestamp:
        used.add(suggestion.timestamp)

    suggestion.case_id = _best_by_name(free(), CASE_KEYS)
    if suggestion.case_id is None:
        candidates = free(lambda p: p.type in ("text", "integer"))
        suggestion.case_id = candidates[0].name if candidates else None
    if suggestion.case_id:
        used.add(suggestion.case_id)

    suggestion.activity = _best_by_name(free(), ACTIVITY_KEYS)
    if suggestion.activity is None:
        candidates = free(lambda p: p.type == "text" and p.distinct_count > 1)
        suggestion.activity = candidates[0].name if candidates else None
    if suggestion.activity:
        used.add(suggestion.activity)

    suggestion.sorting = _best_by_name(free(lambda p: p.type in ("integer", "decimal")), SORTING_KEYS)
    return suggestion
