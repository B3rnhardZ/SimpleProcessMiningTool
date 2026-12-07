import pandas as pd
import pytest

from app.services.csv_import.case_attributes import (
    attach_case_attributes,
    detach_case_attributes,
    suggest_case_id_column,
)
from app.services.csv_import.errors import CsvImportError
from app.services.csv_import.event_log_builder import EventMapping, build_event_log
from tests.helpers import EVENT_LOG_LINES, parse

MAPPING = EventMapping(case_id="Fall", activity="Aktivität", timestamp="Zeit")


@pytest.fixture
def log():
    return build_event_log(parse(*EVENT_LOG_LINES), MAPPING)[0]


def codes(notices) -> set[str]:
    return {n.code for n in notices}


def test_suggests_column_with_unique_matching_ids(log) -> None:
    # "Menge" enthält ebenfalls die Werte 1 und 2, ist aber nicht eindeutig je Zeile
    table = parse("Menge;Kunde;Fallnummer", "1;Anna;1", "1;Ben;2", "2;Chris;3")
    suggestion = suggest_case_id_column(table, log.case_ids)
    assert suggestion.column == "Fallnummer"
    assert suggestion.match_ratios["Fallnummer"] == pytest.approx(2 / 3)
    assert suggestion.match_ratios["Kunde"] == 0


def test_attaches_typed_case_attributes(log) -> None:
    table = parse("Fall;Umsatz;Typ", "1;22,8;Student", "2;17,7;Senior")
    new_log, result, notices = attach_case_attributes(log, table, "Fall")
    assert (result.total_cases, result.cases_with_attributes, result.ignored_rows) == (2, 2, 0)
    assert new_log.case_attributes.loc["1", "Umsatz"] == pytest.approx(22.8)
    assert new_log.case_attributes.loc["2", "Typ"] == "Senior"
    assert [(a.name, a.type, a.level) for a in result.attributes] == [
        ("Umsatz", "decimal", "case"),
        ("Typ", "text", "case"),
    ]
    assert notices == []
    assert log.case_attributes is None  # Original bleibt unverändert


def test_unmatched_rows_and_missing_cases_are_reported(log) -> None:
    table = parse("Fall;Typ", "1;Student", "99;Senior", ";Adult")
    new_log, result, notices = attach_case_attributes(log, table, "Fall")
    assert result.cases_with_attributes == 1
    assert result.ignored_rows == 2
    assert codes(notices) == {"unmatched_rows", "cases_without_attributes", "missing_case_id"}
    assert list(new_log.case_attributes.index) == ["1"]


def test_duplicate_case_ids_are_rejected(log) -> None:
    table = parse("Fall;Typ", "1;Student", "1;Senior", "2;Adult")
    with pytest.raises(CsvImportError, match="mehrfach.*„1“"):
        attach_case_attributes(log, table, "Fall")


def test_no_matching_case_id_is_rejected(log) -> None:
    table = parse("Kunde;Typ", "Anna;Student", "Ben;Senior")
    with pytest.raises(CsvImportError, match="Keine einzige Fall-ID"):
        attach_case_attributes(log, table, "Kunde")


def test_name_conflict_with_event_attribute_gets_suffix(log) -> None:
    table = parse("Fall;Ressource", "1;Team A", "2;Team B")
    new_log, result, notices = attach_case_attributes(log, table, "Fall")
    assert [a.name for a in result.attributes] == ["Ressource (Fall)"]
    assert "renamed_columns" in codes(notices)
    assert new_log.case_attributes.loc["1", "Ressource (Fall)"] == "Team A"


def test_detach(log) -> None:
    table = parse("Fall;Typ", "1;Student", "2;Senior")
    attached, _, _ = attach_case_attributes(log, table, "Fall")
    detached = detach_case_attributes(attached)
    assert detached.case_attributes is None
    assert detached.case_attribute_info == []
    assert isinstance(attached.case_attributes, pd.DataFrame)
