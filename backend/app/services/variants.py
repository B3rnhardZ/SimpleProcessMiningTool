"""Varianten: die Abfolge der Aktivitäten eines Falls.

Jede Variante erhält eine stabile ID (Hash der Aktivitätsfolge), damit Filter und spätere
Variantenansichten sich unabhängig von Rang oder Filterzustand auf sie beziehen können.
"""

from __future__ import annotations

import hashlib

import pandas as pd

from app.services.event_log import ACTIVITY_COL, CASE_COL

Variant = tuple[str, ...]


def variant_id(variant: Variant) -> str:
    return hashlib.sha1("\x1f".join(variant).encode("utf-8")).hexdigest()[:12]


def case_variants(events: pd.DataFrame) -> pd.Series:
    """Fall-ID → Variante (Tupel der Aktivitäten in Reihenfolge)."""
    return events.groupby(CASE_COL, sort=False)[ACTIVITY_COL].agg(tuple)


def ranked_variants(events: pd.DataFrame) -> list[tuple[Variant, int]]:
    """Varianten mit Fallanzahl, häufigste zuerst; bei Gleichstand alphabetisch nach Aktivitätsfolge."""
    counts = case_variants(events).value_counts()
    return sorted(((v, int(n)) for v, n in counts.items()), key=lambda item: (-item[1], item[0]))
