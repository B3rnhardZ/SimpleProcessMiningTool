"""Anwendung der Filter auf ein Event-Log (pandas)."""

from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import replace
from datetime import datetime, timezone

import pandas as pd

from app.services.event_log import ACTIVITY_COL, CASE_COL, TIMESTAMP_COL, EventLog
from app.services.filters.specs import (
    ActivityFilter,
    AttributeFilter,
    CaseDurationFilter,
    EndpointFilter,
    TimeframeFilter,
    VariantFilter,
)
from app.services.variants import case_variants, ranked_variants, variant_id


class FilterError(ValueError):
    """Filter kann nicht angewendet werden. Die Nachricht wird dem Nutzer angezeigt."""


def _naive(value: datetime) -> pd.Timestamp:
    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)
    return pd.Timestamp(value)


def _keep_cases(events: pd.DataFrame, case_ids) -> pd.DataFrame:
    return events[events[CASE_COL].isin(set(case_ids))]


def _case_bounds(events: pd.DataFrame) -> pd.DataFrame:
    return events.groupby(CASE_COL, sort=False)[TIMESTAMP_COL].agg(["min", "max"])


def _timeframe(events: pd.DataFrame, spec: TimeframeFilter, _: EventLog) -> pd.DataFrame:
    start, end = _naive(spec.start), _naive(spec.end)
    b = _case_bounds(events)
    masks = {
        "contained": (b["min"] >= start) & (b["max"] <= end),
        "started": (b["min"] >= start) & (b["min"] <= end),
        "completed": (b["max"] >= start) & (b["max"] <= end),
        "intersecting": (b["min"] <= end) & (b["max"] >= start),
    }
    return _keep_cases(events, b.index[masks[spec.mode]])


def _variants(events: pd.DataFrame, spec: VariantFilter, _: EventLog) -> pd.DataFrame:
    variants = case_variants(events)
    if spec.top_n is not None:
        keep = {v for v, _ in ranked_variants(events)[: spec.top_n]}
    else:
        wanted = set(spec.variant_ids or [])
        keep = {v for v in variants.unique() if variant_id(v) in wanted}
    return _keep_cases(events, variants.index[variants.isin(keep)])


def _activities(events: pd.DataFrame, spec: ActivityFilter, _: EventLog) -> pd.DataFrame:
    selected = events[ACTIVITY_COL].isin(spec.activities)
    if spec.mode == "remove_events":
        return events[~selected]
    with_activity = set(events.loc[selected, CASE_COL])
    if spec.mode == "contains_any":
        return _keep_cases(events, with_activity)
    return events[~events[CASE_COL].isin(with_activity)]


def _endpoints(events: pd.DataFrame, spec: EndpointFilter, _: EventLog) -> pd.DataFrame:
    grouped = events.groupby(CASE_COL, sort=False)[ACTIVITY_COL]
    mask = pd.Series(True, index=grouped.first().index)
    if spec.start_activities:
        mask &= grouped.first().isin(spec.start_activities)
    if spec.end_activities:
        mask &= grouped.last().isin(spec.end_activities)
    return _keep_cases(events, mask.index[mask])


def _case_duration(events: pd.DataFrame, spec: CaseDurationFilter, _: EventLog) -> pd.DataFrame:
    b = _case_bounds(events)
    duration = (b["max"] - b["min"]).dt.total_seconds()
    mask = pd.Series(True, index=b.index)
    if spec.min_seconds is not None:
        mask &= duration >= spec.min_seconds
    if spec.max_seconds is not None:
        mask &= duration <= spec.max_seconds
    return _keep_cases(events, b.index[mask])


def _value_mask(values: pd.Series, spec: AttributeFilter, kind: str) -> pd.Series:
    if spec.values:
        if kind not in ("text", "integer"):
            raise FilterError(f"Für das Attribut „{spec.attribute}“ kann man keine einzelnen Werte auswählen.")
        return values.astype("string").isin(spec.values).fillna(False).astype(bool)
    if kind not in ("integer", "decimal"):
        raise FilterError(f"Das Attribut „{spec.attribute}“ enthält keine Zahlen; bitte Werte auswählen.")
    numbers = pd.to_numeric(values, errors="coerce")
    mask = numbers.notna()
    if spec.min is not None:
        mask &= numbers >= spec.min
    if spec.max is not None:
        mask &= numbers <= spec.max
    return mask.fillna(False).astype(bool)


def _attribute(events: pd.DataFrame, spec: AttributeFilter, log: EventLog) -> pd.DataFrame:
    infos = log.event_attributes if spec.level == "event" else log.case_attribute_info
    info = next((a for a in infos if a.name == spec.attribute), None)
    if info is None:
        raise FilterError(f"Das Attribut „{spec.attribute}“ gibt es nicht (mehr).")

    if spec.level == "case":
        assert log.case_attributes is not None
        mask = _value_mask(log.case_attributes[spec.attribute], spec, info.type)
        return _keep_cases(events, log.case_attributes.index[mask])

    mask = _value_mask(events[spec.attribute], spec, info.type)
    if spec.scope == "events":
        return events[mask]
    return _keep_cases(events, events.loc[mask, CASE_COL])


HANDLERS: dict[type, Callable[[pd.DataFrame, object, EventLog], pd.DataFrame]] = {
    TimeframeFilter: _timeframe,
    VariantFilter: _variants,
    ActivityFilter: _activities,
    EndpointFilter: _endpoints,
    CaseDurationFilter: _case_duration,
    AttributeFilter: _attribute,
}


def apply_filters(log: EventLog, filters: Sequence[object]) -> EventLog:
    """Wendet die Filter der Reihe nach an. Das ursprüngliche Log bleibt unverändert."""
    events = log.events
    for spec in filters:
        events = HANDLERS[type(spec)](events, spec, log)
        if events.empty:
            break
    return replace(log, events=events.reset_index(drop=True))
