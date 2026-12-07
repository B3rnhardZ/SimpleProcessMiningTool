"""Vergleich von Varianten mit einer Referenzvariante.

Beide Aktivitätsfolgen werden so ausgerichtet, dass möglichst viele Schritte übereinstimmen
(längste gemeinsame Teilfolge). Alle übrigen Schritte fehlen in der Variante oder sind
zusätzlich. Daraus werden für Einsteiger verständliche Abweichungsarten abgeleitet:

- fehlend:      Aktivität kommt in der Variante seltener vor als in der Referenz
- zusätzlich:   Aktivität kommt in der Referenz gar nicht vor
- wiederholt:   Aktivität kommt in der Variante häufiger vor als in der Referenz (Schleife)
- vertauscht:   Aktivität kommt gleich oft vor, steht aber an anderer Stelle
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from typing import Literal

from app.services.variants import VariantInfo

StepKind = Literal["match", "missing", "extra", "repeated", "swapped"]


@dataclass(frozen=True)
class AlignmentStep:
    kind: StepKind
    activity: str


@dataclass(frozen=True)
class Deviations:
    missing: list[str]
    extra: list[str]
    repeated: list[str]
    swapped: list[str]


@dataclass(frozen=True)
class VariantComparison:
    variant: VariantInfo
    # 1.0 = identisch mit der Referenz; 2 · übereinstimmende Schritte / (Länge Referenz + Länge Variante)
    similarity: float
    is_reference: bool
    steps: list[AlignmentStep]
    deviations: Deviations


@dataclass(frozen=True)
class ConformanceResult:
    reference: VariantInfo
    comparisons: list[VariantComparison]
    total_cases: int
    conforming_cases: int
    # nach Fallzahl gewichtete mittlere Übereinstimmung
    mean_similarity: float


def align(reference: list[str], variant: list[str]) -> list[tuple[str, str]]:
    """Ausrichtung als Liste von (Art, Aktivität) mit Art ∈ {match, missing, extra}.

    Bei mehreren gleich guten Ausrichtungen werden fehlende Schritte vor zusätzlichen
    eingeordnet; das Ergebnis ist damit deterministisch.
    """
    n, m = len(reference), len(variant)
    # lcs[i][j] = Länge der längsten gemeinsamen Teilfolge von reference[i:] und variant[j:]
    lcs = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            if reference[i] == variant[j]:
                lcs[i][j] = lcs[i + 1][j + 1] + 1
            else:
                lcs[i][j] = max(lcs[i + 1][j], lcs[i][j + 1])

    steps: list[tuple[str, str]] = []
    i = j = 0
    while i < n or j < m:
        if i < n and j < m and reference[i] == variant[j]:
            steps.append(("match", reference[i]))
            i, j = i + 1, j + 1
        elif i < n and (j == m or lcs[i + 1][j] >= lcs[i][j + 1]):
            steps.append(("missing", reference[i]))
            i += 1
        else:
            steps.append(("extra", variant[j]))
            j += 1
    return steps


def _classify(reference: list[str], variant: list[str], raw: list[tuple[str, str]]) -> tuple[list[AlignmentStep], Deviations]:
    ref_counts, var_counts = Counter(reference), Counter(variant)
    missing = {a for a in ref_counts if var_counts[a] < ref_counts[a]}
    extra = {a for a in var_counts if ref_counts[a] == 0}
    repeated = {a for a in var_counts if 0 < ref_counts[a] < var_counts[a]}
    unmatched = {a for kind, a in raw if kind != "match"}
    swapped = {a for a in unmatched if ref_counts[a] == var_counts[a]}

    def kind_of(kind: str, activity: str) -> StepKind:
        if kind == "match":
            return "match"
        if activity in swapped:
            return "swapped"
        if kind == "missing":
            return "missing"
        return "repeated" if activity in repeated else "extra"

    steps = [AlignmentStep(kind_of(kind, a), a) for kind, a in raw]

    def ordered(names: set[str]) -> list[str]:
        # Reihenfolge wie im Ablauf (erst Referenz, dann Variante)
        seen = list(dict.fromkeys([*reference, *variant]))
        return [a for a in seen if a in names]

    return steps, Deviations(
        missing=ordered(missing),
        extra=ordered(extra),
        repeated=ordered(repeated),
        swapped=ordered(swapped),
    )


def compare(reference: VariantInfo, variant: VariantInfo) -> VariantComparison:
    raw = align(reference.activities, variant.activities)
    matches = sum(1 for kind, _ in raw if kind == "match")
    total = len(reference.activities) + len(variant.activities)
    steps, deviations = _classify(reference.activities, variant.activities, raw)
    return VariantComparison(
        variant=variant,
        similarity=2 * matches / total if total else 1.0,
        is_reference=variant.id == reference.id,
        steps=steps,
        deviations=deviations,
    )


def compare_to_reference(variants: list[VariantInfo], reference_id: str | None = None) -> ConformanceResult | None:
    """Vergleicht alle Varianten mit der Referenz (Standard: häufigste Variante)."""
    if not variants:
        return None
    reference = next((v for v in variants if v.id == reference_id), variants[0]) if reference_id else variants[0]
    comparisons = [compare(reference, v) for v in variants]
    total = sum(v.cases for v in variants)
    return ConformanceResult(
        reference=reference,
        comparisons=comparisons,
        total_cases=total,
        conforming_cases=reference.cases,
        mean_similarity=sum(c.similarity * c.variant.cases for c in comparisons) / total,
    )
