"""Varianten: die Abfolge der Aktivitäten eines Falls.

Jede Variante erhält eine stabile ID (Hash der Aktivitätsfolge), damit Filter und
Variantenansichten sich unabhängig von Rang oder Filterzustand auf sie beziehen können.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass

import pandas as pd

from app.services.event_log import ACTIVITY_COL, CASE_COL, TIMESTAMP_COL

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


@dataclass(frozen=True)
class VariantInfo:
    id: str
    rank: int
    activities: list[str]
    cases: int
    share: float
    cumulative_share: float
    # Durchlaufzeit der Fälle dieser Variante (erstes bis letztes Ereignis), Sekunden
    mean_duration: float
    median_duration: float


def variant_overview(events: pd.DataFrame) -> list[VariantInfo]:
    """Alle Varianten, häufigste zuerst, mit Anteilen und Durchlaufzeiten."""
    if events.empty:
        return []
    variants = case_variants(events)
    grouped = events.groupby(CASE_COL, sort=False)[TIMESTAMP_COL]
    durations = (grouped.max() - grouped.min()).dt.total_seconds()
    # Durchlaufzeiten je Variante sammeln (Varianten sind Tupel – als Dictionary-Schlüssel robust)
    by_variant: dict[Variant, list[float]] = {}
    for case, variant in variants.items():
        by_variant.setdefault(variant, []).append(float(durations[case]))
    mean = {v: float(pd.Series(d).mean()) for v, d in by_variant.items()}
    median = {v: float(pd.Series(d).median()) for v, d in by_variant.items()}

    total = len(variants)
    result: list[VariantInfo] = []
    cumulative = 0
    for rank, (variant, cases) in enumerate(ranked_variants(events), start=1):
        cumulative += cases
        result.append(VariantInfo(
            id=variant_id(variant),
            rank=rank,
            activities=list(variant),
            cases=cases,
            share=cases / total,
            cumulative_share=cumulative / total,
            mean_duration=mean[variant],
            median_duration=median[variant],
        ))
    return result
