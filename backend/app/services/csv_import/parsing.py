"""Einlesen von CSV-Dateien mit automatischer Erkennung von Kodierung, Trennzeichen und Kopfzeile."""

from __future__ import annotations

import csv
import io
from collections import Counter
from dataclasses import dataclass

from app.services.csv_import.column_types import ColumnProfile, profile_column, value_fits_type
from app.services.csv_import.errors import CsvImportError, format_int

ENCODINGS = ("utf-8", "cp1252", "iso-8859-1")
ENCODING_LABELS = {"utf-8": "UTF-8", "cp1252": "Windows-1252", "iso-8859-1": "ISO-8859-1"}
DELIMITERS = (";", ",", "\t", "|")

_SNIFF_LINES = 50
_HEADER_SAMPLE_ROWS = 500


@dataclass(frozen=True)
class CsvFormat:
    encoding: str
    delimiter: str
    has_header: bool


@dataclass
class ParsedTable:
    format: CsvFormat
    columns: list[str]
    rows: list[list[str]]
    profiles: list[ColumnProfile]
    skipped_empty_rows: int
    irregular_rows: int

    def profile(self, column: str) -> ColumnProfile:
        return self.profiles[self.columns.index(column)]


def detect_encoding(raw: bytes) -> str:
    if raw.startswith(b"\xef\xbb\xbf"):
        return "utf-8"
    for encoding in ("utf-8", "cp1252"):
        try:
            raw.decode(encoding)
            return encoding
        except UnicodeDecodeError:
            continue
    return "iso-8859-1"


def decode(raw: bytes, encoding: str) -> str:
    codec = "utf-8-sig" if encoding == "utf-8" else encoding
    try:
        text = raw.decode(codec)
    except UnicodeDecodeError:
        label = ENCODING_LABELS.get(encoding, encoding)
        raise CsvImportError(
            f"Die Datei lässt sich mit der Zeichenkodierung {label} nicht lesen. "
            "Bitte wähle unter „Erweiterte Einstellungen“ eine andere Kodierung."
        ) from None
    if "\x00" in text:
        raise CsvImportError("Die Datei scheint keine CSV-Textdatei zu sein.")
    return text


def _is_blank_line(line: str) -> bool:
    return line.strip(" \t;,|\"") == ""


def detect_delimiter(text: str) -> str:
    lines = [line for line in text.splitlines() if not _is_blank_line(line)][:_SNIFF_LINES]
    best, best_score = DELIMITERS[0], (0.0, 0)
    for delimiter in DELIMITERS:
        counts = [len(row) for row in csv.reader(lines, delimiter=delimiter)]
        if not counts:
            continue
        mode, _ = Counter(counts).most_common(1)[0]
        if mode < 2:
            continue
        score = (counts.count(mode) / len(counts), mode)
        if score > best_score:
            best, best_score = delimiter, score
    return best


def detect_header(rows: list[list[str]]) -> bool:
    if len(rows) < 2:
        return True
    first, sample = rows[0], rows[1 : 1 + _HEADER_SAMPLE_ROWS]
    width = len(first)
    columns = [[row[i] if i < len(row) else "" for row in sample] for i in range(width)]
    profiles = [profile_column(str(i), values) for i, values in enumerate(columns)]
    for value, profile in zip(first, profiles):
        if profile.type != "text" and value and not value_fits_type(value, profile):
            return True
    # Nur Textspalten: Kopfzeile, wenn kein (nicht leerer) Wert der ersten Zeile weiter unten
    # wieder vorkommt. Einzelne leere Spaltennamen sind erlaubt.
    filled = [(value, col) for value, col in zip(first, columns) if value]
    return bool(filled) and all(value not in set(col) for value, col in filled)


def _unique_column_names(names: list[str]) -> list[str]:
    result: list[str] = []
    seen: Counter[str] = Counter()
    for i, name in enumerate(names):
        name = name or f"Spalte {i + 1}"
        seen[name] += 1
        result.append(name if seen[name] == 1 else f"{name} ({seen[name]})")
    return result


def parse_csv(raw: bytes, fmt: CsvFormat | None = None, *, max_rows: int) -> ParsedTable:
    """Liest eine CSV-Datei. Ohne Format-Vorgabe werden alle Einstellungen automatisch erkannt."""
    encoding = fmt.encoding if fmt else detect_encoding(raw)
    text = decode(raw, encoding)
    delimiter = fmt.delimiter if fmt else detect_delimiter(text)

    all_rows = [[cell.strip() for cell in row] for row in csv.reader(io.StringIO(text), delimiter=delimiter)]
    rows = [row for row in all_rows if any(row)]
    skipped = len(all_rows) - len(rows)
    if not rows:
        raise CsvImportError("Die Datei enthält keine Daten.")

    has_header = fmt.has_header if fmt else detect_header(rows)
    if has_header:
        header, data = rows[0], rows[1:]
        width = len(header)
    else:
        data = rows
        width = max(len(row) for row in rows)
        header = []
    header = _unique_column_names(header + [""] * (width - len(header)))

    if not data:
        raise CsvImportError("Die Datei enthält nur eine Kopfzeile, aber keine Datenzeilen.")
    if len(data) > max_rows:
        raise CsvImportError(
            f"Die Datei hat {format_int(len(data))} Datenzeilen – erlaubt sind höchstens "
            f"{format_int(max_rows)}."
        )
    if width < 2:
        raise CsvImportError(
            "In der Datei wurde nur eine Spalte gefunden. Bitte prüfe unter "
            "„Erweiterte Einstellungen“, ob das richtige Trennzeichen gewählt ist."
        )

    irregular = 0
    normalized: list[list[str]] = []
    for row in data:
        if len(row) > width:
            if any(row[width:]):
                irregular += 1
            row = row[:width]
        elif len(row) < width:
            irregular += 1
            row = row + [""] * (width - len(row))
        normalized.append(row)

    profiles = [profile_column(name, [row[i] for row in normalized]) for i, name in enumerate(header)]
    return ParsedTable(
        format=CsvFormat(encoding=encoding, delimiter=delimiter, has_header=has_header),
        columns=header,
        rows=normalized,
        profiles=profiles,
        skipped_empty_rows=skipped,
        irregular_rows=irregular,
    )
