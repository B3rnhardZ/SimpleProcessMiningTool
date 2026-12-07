"""Conformance Checking.

MVP: Vergleich jeder Variante mit einer Referenzvariante (Soll-Prozess). Später können hier
weitere Verfahren ergänzt werden, z. B. Token-Replay oder Alignments gegen ein Prozessmodell
(über den pm4py-Adapter).
"""

from app.services.conformance.variant_comparison import (
    ConformanceResult,
    VariantComparison,
    align,
    compare_to_reference,
)

__all__ = ["ConformanceResult", "VariantComparison", "align", "compare_to_reference"]
