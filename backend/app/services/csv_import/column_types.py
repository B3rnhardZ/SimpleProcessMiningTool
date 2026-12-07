"""Erkennung von Datentypen und Zeitformaten einzelner Spalten."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Literal

import pandas as pd

ColumnType = Literal["text", "integer", "decimal", "datetime"]

_INT_RE = re.compile(r"^[+-]?\d+$")
_DEC_DOT_RE = re.compile(r"^[+-]?(\d+\.\d+|\d+|\.\d+)$")
_DEC_COMMA_RE = re.compile(r"^[+-]?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$")
_DATE_HINT_RE = re.compile(r"\d.*[-./:T].*\d")

# Anteil gültiger Werte, ab dem eine Spalte als Datum/Zeit gilt
DATETIME_MIN_RATIO = 0.9


@dataclass(frozen=True)
class DatetimeFormat:
    code: str  # strptime-Muster oder "ISO8601"
    label: str  # für Einsteiger lesbare Darstellung


# Reihenfolge = Priorität. Tag-vor-Monat steht vor Monat-vor-Tag (deutsche Oberfläche).
DATETIME_FORMATS: tuple[DatetimeFormat, ...] = (
    DatetimeFormat("%Y-%m-%d %H:%M:%S", "JJJJ-MM-TT hh:mm:ss"),
    DatetimeFormat("%Y-%m-%d %H:%M", "JJJJ-MM-TT hh:mm"),
    DatetimeFormat("%Y-%m-%d", "JJJJ-MM-TT"),
    DatetimeFormat("%d.%m.%Y %H:%M:%S", "TT.MM.JJJJ hh:mm:ss"),
    DatetimeFormat("%d.%m.%Y %H:%M", "TT.MM.JJJJ hh:mm"),
    DatetimeFormat("%d.%m.%Y", "TT.MM.JJJJ"),
    DatetimeFormat("%d/%m/%Y %H:%M:%S", "TT/MM/JJJJ hh:mm:ss"),
    DatetimeFormat("%d/%m/%Y %H:%M", "TT/MM/JJJJ hh:mm"),
    DatetimeFormat("%d/%m/%Y", "TT/MM/JJJJ"),
    DatetimeFormat("%m/%d/%Y %H:%M:%S", "MM/TT/JJJJ hh:mm:ss"),
    DatetimeFormat("%m/%d/%Y %H:%M", "MM/TT/JJJJ hh:mm"),
    DatetimeFormat("%m/%d/%Y", "MM/TT/JJJJ"),
    DatetimeFormat("ISO8601", "ISO 8601 (z. B. 2025-03-01T14:30:00+01:00)"),
)
_FORMATS_BY_CODE = {f.code: f for f in DATETIME_FORMATS}


def datetime_format(code: str) -> DatetimeFormat:
    try:
        return _FORMATS_BY_CODE[code]
    except KeyError:
        raise ValueError(f"Unbekanntes Zeitformat: {code}") from None


@dataclass
class ColumnProfile:
    name: str
    type: ColumnType
    empty_count: int
    distinct_count: int
    samples: list[str]
    decimal_separator: str | None = None  # nur bei type == "decimal"
    # Passende Zeitformate, bestes zuerst; mehr als eines = mehrdeutig
    datetime_formats: list[DatetimeFormat] = field(default_factory=list)


def parse_datetime(values: pd.Series, code: str) -> pd.Series:
    """Wandelt Texte in Zeitpunkte um; nicht interpretierbare Werte werden zu NaT."""
    if code == "ISO8601":
        parsed = pd.to_datetime(values, format="ISO8601", errors="coerce", utc=True)
        return parsed.dt.tz_localize(None)
    return pd.to_datetime(values, format=code, errors="coerce")


def parse_number(values: pd.Series, decimal_separator: str | None) -> pd.Series:
    if decimal_separator == ",":
        values = values.str.replace(".", "", regex=False).str.replace(",", ".", regex=False)
    return pd.to_numeric(values, errors="coerce")


def rank_datetime_formats(values: pd.Series) -> list[tuple[DatetimeFormat, float]]:
    """Anteil erfolgreich interpretierter Werte je Zeitformat, bestes zuerst (ohne Treffer: leer)."""
    values = values[values != ""]
    if values.empty:
        return []
    results: list[tuple[DatetimeFormat, float]] = []
    for fmt in DATETIME_FORMATS:
        ratio = float(parse_datetime(values, fmt.code).notna().mean())
        if ratio > 0:
            results.append((fmt, ratio))
    # stabile Sortierung: bei Gleichstand bleibt die Prioritätsreihenfolge erhalten
    results.sort(key=lambda item: -item[1])
    return results


def best_datetime_formats(values: pd.Series) -> list[DatetimeFormat]:
    """Alle Formate mit der besten Trefferquote. ISO 8601 nur, wenn kein konkretes Format gleich gut ist."""
    ranked = rank_datetime_formats(values)
    if not ranked:
        return []
    best = ranked[0][1]
    candidates = [fmt for fmt, ratio in ranked if ratio == best]
    explicit = [f for f in candidates if f.code != "ISO8601"]
    return explicit or candidates


def _looks_like_dates(values: pd.Series) -> bool:
    sample = values.head(200)
    return bool(sample.str.match(_DATE_HINT_RE).mean() >= DATETIME_MIN_RATIO)


def profile_column(name: str, raw: list[str]) -> ColumnProfile:
    series = pd.Series(raw, dtype="string").fillna("")
    non_empty = series[series != ""]
    empty_count = int(len(series) - len(non_empty))
    distinct = non_empty.unique()
    profile = ColumnProfile(
        name=name,
        type="text",
        empty_count=empty_count,
        distinct_count=len(distinct),
        samples=[str(v) for v in distinct[:5]],
    )
    if non_empty.empty:
        return profile

    if non_empty.str.match(_INT_RE).all():
        profile.type = "integer"
        return profile
    has_comma = non_empty.str.contains(",", regex=False).any()
    if not has_comma and non_empty.str.match(_DEC_DOT_RE).all():
        profile.type, profile.decimal_separator = "decimal", "."
        return profile
    if non_empty.str.match(_DEC_COMMA_RE).all():
        profile.type, profile.decimal_separator = "decimal", ","
        return profile

    if _looks_like_dates(non_empty):
        ranked = rank_datetime_formats(non_empty)
        if ranked and ranked[0][1] >= DATETIME_MIN_RATIO:
            profile.type = "datetime"
            profile.datetime_formats = best_datetime_formats(non_empty)
    return profile


def value_fits_type(value: str, profile: ColumnProfile) -> bool:
    """Passt ein einzelner Wert zum erkannten Typ der Spalte? (für die Kopfzeilenerkennung)"""
    if value == "":
        return True
    if profile.type == "integer":
        return bool(_INT_RE.match(value))
    if profile.type == "decimal":
        pattern = _DEC_COMMA_RE if profile.decimal_separator == "," else _DEC_DOT_RE
        return bool(pattern.match(value))
    if profile.type == "datetime":
        single = pd.Series([value], dtype="string")
        return any(parse_datetime(single, f.code).notna().all() for f in profile.datetime_formats)
    return True


def convert_column(raw: pd.Series, profile: ColumnProfile) -> pd.Series:
    """Wandelt eine Textspalte entsprechend ihres Typs um (für Attribute)."""
    raw = raw.fillna("")
    if profile.type == "integer":
        return pd.to_numeric(raw.replace("", None), errors="coerce").astype("Int64")
    if profile.type == "decimal":
        return parse_number(raw.replace("", None).astype("string"), profile.decimal_separator)
    if profile.type == "datetime" and profile.datetime_formats:
        return parse_datetime(raw, profile.datetime_formats[0].code)
    return raw.replace("", None).astype("string")
