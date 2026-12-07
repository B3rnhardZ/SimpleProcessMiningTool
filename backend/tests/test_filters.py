from datetime import datetime

import pytest
from pydantic import TypeAdapter, ValidationError

from app.services.csv_import.case_attributes import attach_case_attributes
from app.services.csv_import.event_log_builder import EventMapping, build_event_log
from app.services.event_log import ACTIVITY_COL, CASE_COL, EventLog
from app.services.filters import FilterError, FilterSpec, apply_filters
from app.services.variants import case_variants, variant_id
from tests.helpers import parse

# Fall 1: A→B→C (März, 3 h)   Fall 2: A→B→C (April, 3 h)
# Fall 3: A→C (Mai, 30 min)   Fall 4: B→C (Mai, 1 Tag)
LINES = (
    "Fall;Aktivität;Zeit;Ressource;Kosten",
    "1;A;01.03.2025 08:00;Anna;10",
    "1;B;01.03.2025 09:00;Ben;20",
    "1;C;01.03.2025 11:00;Anna;5",
    "2;A;01.04.2025 08:00;Ben;10",
    "2;B;01.04.2025 09:00;Ben;30",
    "2;C;01.04.2025 11:00;Chris;5",
    "3;A;01.05.2025 08:00;Anna;10",
    "3;C;01.05.2025 08:30;Anna;5",
    "4;B;10.05.2025 08:00;Chris;40",
    "4;C;11.05.2025 08:00;Chris;5",
)
CASES = ("Fall;Kundentyp;Umsatz", "1;Student;20,5", "2;Senior;15", "3;Student;30", "4;Adult;25")

spec_adapter = TypeAdapter(list[FilterSpec])


@pytest.fixture(scope="module")
def log() -> EventLog:
    log, _ = build_event_log(parse(*LINES), EventMapping("Fall", "Aktivität", "Zeit"))
    log, _, _ = attach_case_attributes(log, parse(*CASES), "Fall")
    return log


def run(log: EventLog, *filters: dict) -> EventLog:
    return apply_filters(log, spec_adapter.validate_python(list(filters)))


def cases(result: EventLog) -> list[str]:
    return sorted(result.events[CASE_COL].unique())


@pytest.mark.parametrize(
    ("mode", "expected"),
    [("contained", ["3"]), ("started", ["3", "4"]), ("completed", ["3"]), ("intersecting", ["3", "4"])],
)
def test_timeframe(log: EventLog, mode: str, expected: list[str]) -> None:
    f = {"type": "timeframe", "start": "2025-05-01T00:00", "end": "2025-05-10T12:00", "mode": mode}
    assert cases(run(log, f)) == expected


def test_timeframe_with_timezone_is_converted(log: EventLog) -> None:
    # Zeiten mit Zeitzone werden nach UTC umgerechnet und mit den (zeitzonenlosen) Ereigniszeiten verglichen.
    # 09:00–11:30 (+01:00) = 08:00–10:30 UTC: Fall 1 (08:00–11:00) ist nicht vollständig enthalten
    f = {"type": "timeframe", "start": "2025-03-01T09:00:00+01:00", "end": "2025-03-01T11:30:00+01:00"}
    assert cases(run(log, f)) == []
    f = {"type": "timeframe", "start": "2025-03-01T08:00:00Z", "end": "2025-03-01T11:00:00Z"}
    assert cases(run(log, f)) == ["1"]


def test_top_variants(log: EventLog) -> None:
    assert cases(run(log, {"type": "variants", "top_n": 1})) == ["1", "2"]


def test_selected_variants(log: EventLog) -> None:
    vid = variant_id(("A", "C"))
    assert cases(run(log, {"type": "variants", "variant_ids": [vid]})) == ["3"]


def test_activities_contains_any_and_none(log: EventLog) -> None:
    assert cases(run(log, {"type": "activities", "activities": ["A"], "mode": "contains_any"})) == ["1", "2", "3"]
    assert cases(run(log, {"type": "activities", "activities": ["A"], "mode": "contains_none"})) == ["4"]


def test_activities_remove_events_keeps_cases(log: EventLog) -> None:
    result = run(log, {"type": "activities", "activities": ["B"], "mode": "remove_events"})
    assert cases(result) == ["1", "2", "3", "4"]
    assert "B" not in set(result.events[ACTIVITY_COL])
    assert case_variants(result.events)["1"] == ("A", "C")


def test_endpoints(log: EventLog) -> None:
    assert cases(run(log, {"type": "endpoints", "start_activities": ["B"]})) == ["4"]
    assert cases(run(log, {"type": "endpoints", "start_activities": ["A"], "end_activities": ["C"]})) == ["1", "2", "3"]


def test_case_duration(log: EventLog) -> None:
    assert cases(run(log, {"type": "case_duration", "max_seconds": 3600})) == ["3"]
    assert cases(run(log, {"type": "case_duration", "min_seconds": 3 * 3600})) == ["1", "2", "4"]
    assert cases(run(log, {"type": "case_duration", "min_seconds": 3600, "max_seconds": 4 * 3600})) == ["1", "2"]


def test_case_attribute_values(log: EventLog) -> None:
    f = {"type": "attribute", "attribute": "Kundentyp", "level": "case", "values": ["Student"]}
    assert cases(run(log, f)) == ["1", "3"]


def test_case_attribute_range(log: EventLog) -> None:
    f = {"type": "attribute", "attribute": "Umsatz", "level": "case", "min": 20, "max": 25}
    assert cases(run(log, f)) == ["1", "4"]


def test_event_attribute_scope(log: EventLog) -> None:
    base = {"type": "attribute", "attribute": "Ressource", "level": "event", "values": ["Chris"]}
    assert cases(run(log, base)) == ["2", "4"]
    events_only = run(log, {**base, "scope": "events"})
    assert len(events_only.events) == 3


def test_event_attribute_range(log: EventLog) -> None:
    f = {"type": "attribute", "attribute": "Kosten", "level": "event", "min": 30}
    assert cases(run(log, f)) == ["2", "4"]


def test_filters_are_combined_in_order(log: EventLog) -> None:
    result = run(
        log,
        {"type": "activities", "activities": ["B"], "mode": "remove_events"},
        {"type": "variants", "top_n": 1},
    )
    # Nach dem Entfernen von B ist A→C (Fälle 1, 2, 3) die häufigste Variante
    assert cases(result) == ["1", "2", "3"]


def test_original_log_is_unchanged(log: EventLog) -> None:
    run(log, {"type": "variants", "top_n": 1})
    assert len(log.events) == 10


def test_filter_to_empty_log(log: EventLog) -> None:
    f = {"type": "attribute", "attribute": "Kundentyp", "level": "case", "values": ["Niemand"]}
    assert run(log, f).events.empty


def test_unknown_attribute(log: EventLog) -> None:
    with pytest.raises(FilterError, match="gibt es nicht"):
        run(log, {"type": "attribute", "attribute": "Farbe", "level": "case", "values": ["rot"]})


def test_range_on_text_attribute(log: EventLog) -> None:
    with pytest.raises(FilterError, match="keine Zahlen"):
        run(log, {"type": "attribute", "attribute": "Kundentyp", "level": "case", "min": 1})


@pytest.mark.parametrize(
    ("spec", "message"),
    [
        ({"type": "timeframe", "start": "2025-05-02", "end": "2025-05-01"}, "Beginn"),
        ({"type": "variants"}, "entweder"),
        ({"type": "variants", "top_n": 0}, "greater than or equal"),
        ({"type": "activities", "activities": []}, "at least 1"),
        ({"type": "endpoints"}, "mindestens eine"),
        ({"type": "case_duration"}, "minimale oder maximale"),
        ({"type": "case_duration", "min_seconds": 10, "max_seconds": 5}, "größer"),
        ({"type": "attribute", "attribute": "x", "level": "case"}, "entweder"),
    ],
)
def test_invalid_specs(spec: dict, message: str) -> None:
    with pytest.raises(ValidationError, match=message):
        spec_adapter.validate_python([spec])


def test_variant_id_is_stable() -> None:
    assert variant_id(("A", "B")) == variant_id(("A", "B"))
    assert variant_id(("A", "B")) != variant_id(("B", "A"))
    assert len(variant_id(("A",))) == 12


def test_timeframe_spec_accepts_datetime() -> None:
    spec = spec_adapter.validate_python([{"type": "timeframe", "start": datetime(2025, 1, 1), "end": datetime(2025, 2, 1)}])
    assert spec[0].mode == "contained"
