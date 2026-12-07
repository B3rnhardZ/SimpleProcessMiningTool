"""Auswahlwerte für die Filter-Oberfläche, berechnet auf dem ungefilterten Event-Log."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime

import pandas as pd

from app.services.event_log import ACTIVITY_COL, CASE_COL, TIMESTAMP_COL, AttributeInfo, EventLog

MAX_VALUES = 200


@dataclass(frozen=True)
class ValueCount:
    value: str
    count: int


@dataclass
class AttributeMetadata:
    name: str
    level: str
    type: str
    # Textwerte mit Häufigkeit (bei Ganzzahlen mit wenigen Werten ebenfalls)
    values: list[ValueCount] = field(default_factory=list)
    values_truncated: bool = False
    min: float | None = None
    max: float | None = None


@dataclass
class LogMetadata:
    activities: list[ValueCount]
    start_activities: list[ValueCount]
    end_activities: list[ValueCount]
    start: datetime
    end: datetime
    min_case_duration: float
    max_case_duration: float
    variants: int
    attributes: list[AttributeMetadata]


def _counts(series: pd.Series) -> list[ValueCount]:
    counts = series.astype("string").dropna().value_counts()
    # Häufigste zuerst, bei Gleichstand alphabetisch (stabile Reihenfolge in der Oberfläche)
    return sorted((ValueCount(str(v), int(n)) for v, n in counts.items()), key=lambda c: (-c.count, c.value))


def _attribute_metadata(info: AttributeInfo, values: pd.Series) -> AttributeMetadata:
    meta = AttributeMetadata(name=info.name, level=info.level, type=info.type)
    if info.type in ("integer", "decimal"):
        numbers = pd.to_numeric(values, errors="coerce").dropna()
        if not numbers.empty:
            meta.min, meta.max = float(numbers.min()), float(numbers.max())
    if info.type in ("text", "integer"):
        counts = _counts(values)
        meta.values = counts[:MAX_VALUES]
        meta.values_truncated = len(counts) > MAX_VALUES
    return meta


def log_metadata(log: EventLog) -> LogMetadata:
    events = log.events
    grouped = events.groupby(CASE_COL, sort=False)
    bounds = grouped[TIMESTAMP_COL].agg(["min", "max"])
    durations = (bounds["max"] - bounds["min"]).dt.total_seconds()
    attributes = [_attribute_metadata(a, events[a.name]) for a in log.event_attributes]
    if log.case_attributes is not None:
        attributes += [_attribute_metadata(a, log.case_attributes[a.name]) for a in log.case_attribute_info]
    return LogMetadata(
        activities=_counts(events[ACTIVITY_COL]),
        start_activities=_counts(grouped[ACTIVITY_COL].first()),
        end_activities=_counts(grouped[ACTIVITY_COL].last()),
        start=events[TIMESTAMP_COL].min().to_pydatetime(),
        end=events[TIMESTAMP_COL].max().to_pydatetime(),
        min_case_duration=float(durations.min()),
        max_case_duration=float(durations.max()),
        variants=int(grouped[ACTIVITY_COL].agg(tuple).nunique()),
        attributes=attributes,
    )
