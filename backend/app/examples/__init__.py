"""Mitgelieferte Beispieldatensätze (CR-2).

Die Dateien liegen in diesem Paket und werden nur über eine feste ID ausgewählt – ein
Dateipfad aus einer Anfrage wird nie verwendet. Weitere Beispiele: Datei ablegen und in
``EXAMPLES`` eintragen.
"""

from __future__ import annotations

from dataclasses import dataclass
from importlib import resources


@dataclass(frozen=True)
class Example:
    id: str
    title: str
    description: str
    event_file: str
    case_file: str | None = None


EXAMPLES: dict[str, Example] = {
    example.id: example
    for example in (
        Example(
            id="pizzeria",
            title="Pizzeria",
            description="Bestellungen einer Pizzeria · 1.998 Fälle · 17.297 Ereignisse",
            event_file="Pizzeria_Event_DE.csv",
            case_file="Pizzeria_Case_DE.csv",
        ),
    )
}


class UnknownExampleError(LookupError):
    """Die angefragte Beispiel-ID gibt es nicht."""


def get_example(example_id: str) -> Example:
    try:
        return EXAMPLES[example_id]
    except KeyError:
        raise UnknownExampleError(example_id) from None


def read_file(name: str) -> bytes:
    """Liest eine Beispieldatei aus diesem Paket."""
    return resources.files(__package__).joinpath(name).read_bytes()
