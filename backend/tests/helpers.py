"""Hilfsfunktionen für Tests."""

from app.services.csv_import.parsing import parse_csv


def csv_bytes(*lines: str, encoding: str = "utf-8", sep: str = "\n") -> bytes:
    return sep.join(lines).encode(encoding)


def parse(*lines: str, **kwargs):
    return parse_csv(csv_bytes(*lines), max_rows=kwargs.pop("max_rows", 1000), **kwargs)


EVENT_LOG_LINES = (
    "Fall;Aktivität;Zeit;Ressource",
    "1;Bestellung;01.03.2025 08:00;Anna",
    "1;Prüfung;01.03.2025 09:30;Ben",
    "1;Versand;02.03.2025 10:00;Anna",
    "2;Bestellung;01.03.2025 11:00;Anna",
    "2;Versand;03.03.2025 12:00;Chris",
)
