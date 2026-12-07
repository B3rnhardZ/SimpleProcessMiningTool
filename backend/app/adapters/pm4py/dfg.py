"""Directly-Follows-Graph über pm4py.

Erwartet ein Event-Log im internen Format (pm4py-Spaltennamen, bereits korrekt sortiert).
pm4py behält bei gleichen Zeitstempeln die Reihenfolge des DataFrames bei, sodass die
Sortierspalte aus dem Import wirksam bleibt.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import pandas as pd
import pm4py
from pm4py.algo.filtering.dfg import dfg_filtering

from app.services.event_log import ACTIVITY_COL, CASE_COL, TIMESTAMP_COL

Edge = tuple[str, str]


@dataclass(frozen=True)
class DurationStats:
    """Zeit zwischen zwei direkt aufeinanderfolgenden Ereignissen, in Sekunden."""

    mean: float
    median: float
    min: float
    max: float


@dataclass
class RawDfg:
    edges: dict[Edge, int]
    start: dict[str, int]
    end: dict[str, int]
    durations: dict[Edge, DurationStats]


def _seconds(value: float) -> float:
    value = float(value)
    return 0.0 if math.isnan(value) else value


def discover_dfg(events: pd.DataFrame) -> RawDfg:
    keys = {"activity_key": ACTIVITY_COL, "timestamp_key": TIMESTAMP_COL, "case_id_key": CASE_COL}
    columns = [CASE_COL, ACTIVITY_COL, TIMESTAMP_COL]
    frame = events[columns]
    edges, start, end = pm4py.discover_dfg(frame, **keys)
    performance, _, _ = pm4py.discover_performance_dfg(frame, **keys)
    durations = {
        edge: DurationStats(
            mean=_seconds(stats["mean"]),
            median=_seconds(stats["median"]),
            min=_seconds(stats["min"]),
            max=_seconds(stats["max"]),
        )
        for edge, stats in performance.items()
    }
    return RawDfg(
        edges={edge: int(n) for edge, n in edges.items()},
        start={a: int(n) for a, n in start.items()},
        end={a: int(n) for a, n in end.items()},
        durations=durations,
    )


def filter_paths(raw: RawDfg, activity_counts: dict[str, int], percentage: float) -> RawDfg:
    """Behält die häufigsten Pfade; jede Aktivität bleibt vom Start erreichbar und erreicht das Ende."""
    if percentage >= 1.0:
        return raw
    edges, start, end, _ = dfg_filtering.filter_dfg_on_paths_percentage(
        raw.edges, raw.start, raw.end, activity_counts, percentage, keep_all_activities=True
    )
    return RawDfg(
        edges=dict(edges),
        start=dict(start),
        end=dict(end),
        durations={edge: raw.durations[edge] for edge in edges if edge in raw.durations},
    )
