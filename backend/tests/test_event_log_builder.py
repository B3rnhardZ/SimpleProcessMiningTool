import pandas as pd
import pytest

from app.services.csv_import.errors import CsvImportError
from app.services.csv_import.event_log_builder import EventMapping, build_event_log
from app.services.event_log import ACTIVITY_COL, CASE_COL, TIMESTAMP_COL, summarize
from tests.helpers import EVENT_LOG_LINES, parse

MAPPING = EventMapping(case_id="Fall", activity="Aktivität", timestamp="Zeit")


def codes(notices) -> set[str]:
    return {n.code for n in notices}


def trace(log, case: str) -> list[str]:
    events = log.events
    return events.loc[events[CASE_COL] == case, ACTIVITY_COL].tolist()


def test_builds_log_and_summary() -> None:
    log, notices = build_event_log(parse(*EVENT_LOG_LINES), MAPPING)
    summary = summarize(log)
    assert (summary.cases, summary.events, summary.activities, summary.variants) == (2, 5, 3, 2)
    assert summary.start == pd.Timestamp("2025-03-01 08:00")
    assert summary.end == pd.Timestamp("2025-03-03 12:00")
    assert [(a.name, a.type, a.level) for a in summary.attributes] == [("Ressource", "text", "event")]
    assert notices == []


def test_events_are_sorted_by_time_not_file_order() -> None:
    table = parse(
        "Fall;Aktivität;Zeit",
        "1;C;01.03.2025 10:00",
        "1;A;01.03.2025 08:00",
        "1;B;01.03.2025 09:00",
    )
    log, _ = build_event_log(table, MAPPING)
    assert trace(log, "1") == ["A", "B", "C"]


def test_sorting_column_breaks_ties() -> None:
    table = parse(
        "Fall;Aktivität;Zeit;Nr",
        "1;B;01.03.2025 08:00;2",
        "1;A;01.03.2025 08:00;1",
        "1;C;01.03.2025 08:00;3",
    )
    log, notices = build_event_log(table, EventMapping("Fall", "Aktivität", "Zeit", sorting="Nr"))
    assert trace(log, "1") == ["A", "B", "C"]
    assert "equal_timestamps" not in codes(notices)


def test_equal_timestamps_without_sorting_keep_file_order_and_notify() -> None:
    table = parse("Fall;Aktivität;Zeit", "1;B;01.03.2025 08:00", "1;A;01.03.2025 08:00")
    log, notices = build_event_log(table, MAPPING)
    assert trace(log, "1") == ["B", "A"]
    assert "equal_timestamps" in codes(notices)


def test_rows_with_missing_or_invalid_values_are_dropped() -> None:
    table = parse(
        "Fall;Aktivität;Zeit",
        "1;A;01.03.2025 08:00",
        ";B;01.03.2025 09:00",
        "1;;01.03.2025 10:00",
        "1;C;",
        "1;D;irgendwann",
        "1;E;01.03.2025 11:00",
    )
    log, notices = build_event_log(table, MAPPING)
    assert trace(log, "1") == ["A", "E"]
    assert codes(notices) >= {"missing_values", "invalid_timestamps"}
    invalid = next(n for n in notices if n.code == "invalid_timestamps")
    assert "„irgendwann“" in invalid.message


def test_explicit_timestamp_format_resolves_ambiguity() -> None:
    table = parse("Fall;Aktivität;Zeit", "1;A;03/04/2025 08:00", "1;B;05/06/2025 08:00")
    log, _ = build_event_log(table, MAPPING)
    assert log.events[TIMESTAMP_COL].iloc[0] == pd.Timestamp("2025-04-03 08:00")
    log, _ = build_event_log(table, MAPPING, timestamp_format="%m/%d/%Y %H:%M")
    assert log.events[TIMESTAMP_COL].iloc[0] == pd.Timestamp("2025-03-04 08:00")


def test_attributes_are_typed() -> None:
    table = parse("Fall;Aktivität;Zeit;Kosten;Menge", "1;A;01.03.2025 08:00;1,5;2", "1;B;01.03.2025 09:00;2,25;3")
    log, _ = build_event_log(table, MAPPING)
    assert log.events["Kosten"].tolist() == [1.5, 2.25]
    assert log.events["Menge"].tolist() == [2, 3]
    assert [a.type for a in log.event_attributes] == ["decimal", "integer"]


def test_warns_when_almost_every_case_has_one_event() -> None:
    lines = ["Fall;Aktivität;Zeit"] + [f"{i};A;01.03.2025 08:{i:02d}" for i in range(12)]
    _, notices = build_event_log(parse(*lines), MAPPING)
    assert "single_event_cases" in codes(notices)


def test_reports_skipped_empty_rows() -> None:
    _, notices = build_event_log(parse(*EVENT_LOG_LINES, ";;;"), MAPPING)
    assert "empty_rows" in codes(notices)


def test_same_column_twice_is_rejected() -> None:
    with pytest.raises(CsvImportError, match="nur einmal"):
        build_event_log(parse(*EVENT_LOG_LINES), EventMapping("Fall", "Fall", "Zeit"))


def test_unknown_column_is_rejected() -> None:
    with pytest.raises(CsvImportError, match="gibt es in der Datei nicht"):
        build_event_log(parse(*EVENT_LOG_LINES), EventMapping("Fall", "Aktivität", "Datum"))


def test_timestamp_column_without_dates_is_rejected() -> None:
    with pytest.raises(CsvImportError, match="keine Datums"):
        build_event_log(parse(*EVENT_LOG_LINES), EventMapping("Fall", "Aktivität", "Ressource"))


def test_no_valid_event_left_is_rejected() -> None:
    table = parse("Fall;Aktivität;Zeit", "1;A;01.03.2025 08:00", "2;B;irgendwann")
    with pytest.raises(CsvImportError, match="kein gültiges Ereignis"):
        build_event_log(table, MAPPING, timestamp_format="%Y-%m-%d")
