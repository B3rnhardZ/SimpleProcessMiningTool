import pandas as pd
import pytest

from app.services.csv_import.column_types import convert_column, parse_datetime, profile_column


@pytest.mark.parametrize(
    ("values", "expected"),
    [
        (["1", "2", "-3"], "integer"),
        (["1.5", "2", "3.25"], "decimal"),
        (["1,5", "2", "3,25"], "decimal"),
        (["1.234,5", "2,0"], "decimal"),
        (["Funghi", "Salami"], "text"),
        (["1", "zwei"], "text"),
        (["2025-03-01 08:00:00", "2025-03-02 09:15:30"], "datetime"),
    ],
)
def test_detects_column_type(values: list[str], expected: str) -> None:
    assert profile_column("x", values).type == expected


def test_decimal_separator() -> None:
    assert profile_column("x", ["1,5", "2,25"]).decimal_separator == ","
    assert profile_column("x", ["1.5", "2.25"]).decimal_separator == "."


def test_empty_values_are_ignored_for_type_detection() -> None:
    profile = profile_column("x", ["1", "", "3"])
    assert profile.type == "integer"
    assert profile.empty_count == 1
    assert profile.distinct_count == 2


@pytest.mark.parametrize(
    ("values", "code"),
    [
        (["2025-03-01 08:00:00"], "%Y-%m-%d %H:%M:%S"),
        (["2025-03-01 08:00"], "%Y-%m-%d %H:%M"),
        (["2025-03-01"], "%Y-%m-%d"),
        (["01.03.2025 08:00:00"], "%d.%m.%Y %H:%M:%S"),
        (["01.03.2025 08:00"], "%d.%m.%Y %H:%M"),
        (["01.03.2025"], "%d.%m.%Y"),
        (["25/03/2025 08:00"], "%d/%m/%Y %H:%M"),
        (["03/25/2025 08:00"], "%m/%d/%Y %H:%M"),
        (["2025-03-01T08:00:00+01:00"], "ISO8601"),
        (["2025-03-01T08:00:00.123Z"], "ISO8601"),
    ],
)
def test_detects_datetime_format(values: list[str], code: str) -> None:
    profile = profile_column("x", values * 3)
    assert profile.type == "datetime"
    assert profile.datetime_formats[0].code == code


def test_ambiguous_date_offers_both_with_day_first() -> None:
    profile = profile_column("x", ["03/04/2025 10:00", "05/06/2025 11:00"])
    codes = [f.code for f in profile.datetime_formats]
    assert codes == ["%d/%m/%Y %H:%M", "%m/%d/%Y %H:%M"]


def test_unambiguous_slash_date_has_single_format() -> None:
    profile = profile_column("x", ["03/04/2025 10:00", "25/06/2025 11:00"])
    assert [f.code for f in profile.datetime_formats] == ["%d/%m/%Y %H:%M"]


def test_few_invalid_dates_still_detected_as_datetime() -> None:
    values = ["01.03.2025 08:00"] * 19 + ["kaputt"]
    assert profile_column("x", values).type == "datetime"


def test_iso_with_timezone_is_converted_to_utc_naive() -> None:
    parsed = parse_datetime(pd.Series(["2025-03-01T08:00:00+01:00"]), "ISO8601")
    assert parsed.iloc[0] == pd.Timestamp("2025-03-01 07:00:00")


def test_convert_decimal_comma() -> None:
    profile = profile_column("x", ["1.234,5", "2,25", ""])
    converted = convert_column(pd.Series(["1.234,5", "2,25", ""]), profile)
    assert converted.iloc[0] == pytest.approx(1234.5)
    assert converted.iloc[1] == pytest.approx(2.25)
    assert pd.isna(converted.iloc[2])
