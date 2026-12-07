"""Endpunkte für Variantenübersicht und Soll-/Ist-Vergleich. Beide berücksichtigen die Filter."""

from fastapi import APIRouter, Depends

from app.api.graph import require_event_log
from app.models.variants import ConformanceRequest, ConformanceResponse, VariantsRequest, VariantsResponse
from app.services.conformance import compare_to_reference
from app.services.event_log import CASE_COL, EventLog
from app.services.filters import apply_filters
from app.services.variants import variant_overview

router = APIRouter(prefix="/sessions", tags=["Varianten"])


@router.post("/{session_id}/variants", response_model=VariantsResponse)
def variants(body: VariantsRequest, log: EventLog = Depends(require_event_log)) -> VariantsResponse:
    """Alle Varianten der (gefilterten) Fälle, häufigste zuerst."""
    events = apply_filters(log, body.filters).events
    return VariantsResponse.model_validate(
        {"variants": variant_overview(events), "total_cases": int(events[CASE_COL].nunique())},
        from_attributes=True,
    )


@router.post("/{session_id}/conformance", response_model=ConformanceResponse)
def conformance(body: ConformanceRequest, log: EventLog = Depends(require_event_log)) -> ConformanceResponse:
    """Vergleicht jede Variante mit der Referenzvariante (Soll-Prozess)."""
    events = apply_filters(log, body.filters).events
    result = compare_to_reference(variant_overview(events), body.reference_variant_id)
    if result is None:
        return ConformanceResponse(reference=None, comparisons=[], total_cases=0, conforming_cases=0, mean_similarity=0)
    return ConformanceResponse.model_validate(result, from_attributes=True)
