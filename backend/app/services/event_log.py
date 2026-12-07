"""Internes Datenmodell des Event-Logs.

Die Spaltennamen folgen den pm4py-Konventionen, damit das Log später ohne Umwandlung an
pm4py übergeben werden kann.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal

import pandas as pd

from app.services.csv_import.column_types import ColumnType

CASE_COL = "case:concept:name"
ACTIVITY_COL = "concept:name"
TIMESTAMP_COL = "time:timestamp"
SORT_COL = "@@sort"
ROW_COL = "@@row"
RESERVED_COLUMNS = frozenset({CASE_COL, ACTIVITY_COL, TIMESTAMP_COL, SORT_COL, ROW_COL})


@dataclass(frozen=True)
class AttributeInfo:
    name: str
    type: ColumnType
    level: Literal["event", "case"]


@dataclass
class EventLog:
    # Ein Ereignis je Zeile, sortiert nach Fall, Zeitpunkt, Sortierspalte, Dateireihenfolge
    events: pd.DataFrame
    event_attributes: list[AttributeInfo] = field(default_factory=list)
    # Eine Zeile je Fall, Index = Fall-ID (nur Fälle, die im Event-Log vorkommen)
    case_attributes: pd.DataFrame | None = None
    case_attribute_info: list[AttributeInfo] = field(default_factory=list)

    @property
    def case_ids(self) -> set[str]:
        return set(self.events[CASE_COL].unique())

    @property
    def attributes(self) -> list[AttributeInfo]:
        return [*self.event_attributes, *self.case_attribute_info]


@dataclass(frozen=True)
class LogSummary:
    cases: int
    events: int
    activities: int
    variants: int
    start: datetime
    end: datetime
    attributes: list[AttributeInfo]


def summarize(log: EventLog) -> LogSummary:
    events = log.events
    variants = events.groupby(CASE_COL, sort=False)[ACTIVITY_COL].agg(tuple).nunique()
    return LogSummary(
        cases=int(events[CASE_COL].nunique()),
        events=len(events),
        activities=int(events[ACTIVITY_COL].nunique()),
        variants=int(variants),
        start=events[TIMESTAMP_COL].min().to_pydatetime(),
        end=events[TIMESTAMP_COL].max().to_pydatetime(),
        attributes=log.attributes,
    )
