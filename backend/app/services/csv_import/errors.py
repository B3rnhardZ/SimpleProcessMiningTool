"""Fehler und Hinweise des CSV-Imports. Alle Texte richten sich direkt an Einsteiger."""

from dataclasses import dataclass
from typing import Literal


class CsvImportError(ValueError):
    """Import nicht möglich. Die Nachricht wird dem Nutzer unverändert angezeigt."""


@dataclass(frozen=True)
class ImportNotice:
    """Hinweis zum Import, der den Import nicht verhindert."""

    code: str
    severity: Literal["info", "warning"]
    message: str


def format_int(value: int) -> str:
    """Ganzzahl mit deutschem Tausenderpunkt, z. B. 17.297."""
    return f"{value:,}".replace(",", ".")


def format_examples(values: list[str], limit: int = 3) -> str:
    shown = [f"„{v}“" for v in values[:limit]]
    return ", ".join(shown) + (" …" if len(values) > limit else "")
