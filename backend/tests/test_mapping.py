from app.services.csv_import.mapping import MappingSuggestion, normalize, suggest_event_mapping
from tests.helpers import EVENT_LOG_LINES, parse


def suggest(*lines: str) -> MappingSuggestion:
    return suggest_event_mapping(parse(*lines).profiles)


def test_normalize() -> None:
    assert normalize("Aktivität") == "aktivitaet"
    assert normalize("_CASE_KEY") == "casekey"


def test_german_column_names() -> None:
    s = suggest(*EVENT_LOG_LINES)
    assert (s.case_id, s.activity, s.timestamp, s.sorting) == ("Fall", "Aktivität", "Zeit", None)


def test_pizzeria_style_english_names() -> None:
    s = suggest(
        "_CASE_KEY;SORTING;EVENTTIME;ACTIVITY_EN",
        "1;1;2018-08-18 05:03:39;Order by phone",
        "1;2;2018-08-18 05:06:39;Start preparing pizza",
        "2;1;2018-08-18 06:00:00;Order by phone",
    )
    assert (s.case_id, s.activity, s.timestamp, s.sorting) == ("_CASE_KEY", "ACTIVITY_EN", "EVENTTIME", "SORTING")


def test_exact_name_beats_partial_match() -> None:
    s = suggest(
        "Kunden_ID;Case ID;Activity;Timestamp",
        "k1;c1;A;2025-01-01 10:00",
        "k2;c2;B;2025-01-01 11:00",
    )
    assert s.case_id == "Case ID"


def test_timestamp_found_by_type_when_name_unknown() -> None:
    s = suggest("Vorgang;Was;Wann", "1;A;2025-01-01 10:00", "1;B;2025-01-01 11:00", "2;A;2025-01-02 10:00")
    assert (s.case_id, s.activity, s.timestamp) == ("Vorgang", "Was", "Wann")


def test_sorting_requires_numeric_column() -> None:
    s = suggest("Fall;Aktivität;Zeit;Reihenfolge", "1;A;2025-01-01 10:00;erst", "1;B;2025-01-01 10:00;dann")
    assert s.sorting is None
