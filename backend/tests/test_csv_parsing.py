import pytest

from app.services.csv_import.errors import CsvImportError
from app.services.csv_import.parsing import CsvFormat, detect_delimiter, detect_encoding, parse_csv
from tests.helpers import EVENT_LOG_LINES, csv_bytes, parse


def test_detects_utf8_with_bom() -> None:
    raw = "﻿Fall;Aktivität\n1;Prüfung\n".encode("utf-8")
    assert detect_encoding(raw) == "utf-8"
    table = parse_csv(raw, max_rows=10)
    assert table.columns == ["Fall", "Aktivität"]  # BOM wurde entfernt


def test_detects_windows_1252() -> None:
    raw = csv_bytes("Fall;Aktivität", "1;Prüfung", encoding="cp1252")
    assert detect_encoding(raw) == "cp1252"
    assert parse_csv(raw, max_rows=10).rows == [["1", "Prüfung"]]


@pytest.mark.parametrize("sep", [";", ",", "\t", "|"])
def test_detects_delimiter(sep: str) -> None:
    text = "\n".join(sep.join(row) for row in (["a", "b", "c"], ["1", "2", "3"], ["4", "5", "6"]))
    assert detect_delimiter(text) == sep


def test_semicolon_with_decimal_comma_is_not_mistaken_for_comma() -> None:
    text = "Fall;Betrag;Zeit\n1;2,5;x\n2;3,75;y\n3;1,0;z"
    assert detect_delimiter(text) == ";"


def test_quoted_fields_with_delimiter() -> None:
    table = parse('Fall,Aktivität,Notiz', '1,Prüfung,"Hallo, Welt"', '2,Versand,"x"')
    assert table.rows[0] == ["1", "Prüfung", "Hallo, Welt"]


def test_detects_header() -> None:
    assert parse(*EVENT_LOG_LINES).format.has_header is True


def test_detects_missing_header() -> None:
    table = parse(*EVENT_LOG_LINES[1:])
    assert table.format.has_header is False
    assert table.columns == ["Spalte 1", "Spalte 2", "Spalte 3", "Spalte 4"]
    assert len(table.rows) == 5


def test_manual_format_overrides_detection() -> None:
    fmt = CsvFormat(encoding="utf-8", delimiter=";", has_header=False)
    table = parse_csv(csv_bytes(*EVENT_LOG_LINES), fmt, max_rows=100)
    assert table.format == fmt
    assert len(table.rows) == 6


def test_skips_empty_and_delimiter_only_rows() -> None:
    table = parse(*EVENT_LOG_LINES, "", ";;;", " ; ; ; ")
    assert len(table.rows) == 5
    assert table.skipped_empty_rows == 3


def test_handles_crlf() -> None:
    table = parse_csv(csv_bytes(*EVENT_LOG_LINES, sep="\r\n"), max_rows=100)
    assert len(table.rows) == 5
    assert table.rows[0][-1] == "Anna"


def test_irregular_rows_are_padded_and_counted() -> None:
    table = parse("a;b;c", "1;2;3", "4;5", "6;7;8;9", "10;11;12;")
    assert table.rows[1] == ["4", "5", ""]
    assert table.rows[2] == ["6", "7", "8"]
    assert table.irregular_rows == 2  # die letzte Zeile hat nur ein leeres Zusatzfeld


def test_duplicate_and_empty_column_names_are_made_unique() -> None:
    table = parse("Name;Name;", "a;b;c", "d;e;f")
    assert table.columns == ["Name", "Name (2)", "Spalte 3"]


def test_row_limit() -> None:
    with pytest.raises(CsvImportError, match="höchstens 3"):
        parse("a;b", *[f"{i};x" for i in range(4)], max_rows=3)


def test_rejects_empty_file() -> None:
    with pytest.raises(CsvImportError, match="keine Daten"):
        parse("", ";;")


def test_rejects_header_only() -> None:
    with pytest.raises(CsvImportError, match="keine Datenzeilen"):
        parse("Fall;Aktivität;Zeit")


def test_rejects_single_column() -> None:
    with pytest.raises(CsvImportError, match="nur eine Spalte"):
        parse("Fall", "1", "2")


def test_rejects_binary_content() -> None:
    with pytest.raises(CsvImportError, match="keine CSV"):
        parse_csv(b"a;b\n\x00\x01;2", max_rows=10)


def test_wrong_manual_encoding_gives_helpful_error() -> None:
    raw = csv_bytes("Fall;Aktivität", "1;Prüfung", encoding="cp1252")
    with pytest.raises(CsvImportError, match="andere Kodierung"):
        parse_csv(raw, CsvFormat(encoding="utf-8", delimiter=";", has_header=True), max_rows=10)
