"""Endpunkte für den Prozessgraphen und die Filter-Metadaten."""

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import require_session
from app.api.imports import EVENT_LOG
from app.models.graph import GraphRequest, GraphResponse, GraphStatsModel, LogMetadataModel
from app.services.discovery import ALGORITHMS, DiscoveryParams
from app.services.event_log import CASE_COL, EventLog
from app.services.filters import apply_filters
from app.services.metadata import log_metadata
from app.session_store import Session

router = APIRouter(prefix="/sessions", tags=["Prozessgraph"])


def require_event_log(session: Session = Depends(require_session)) -> EventLog:
    log = session.data.get(EVENT_LOG)
    if log is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Bitte ordne zuerst die Spalten des Event-Logs zu.")
    return log


@router.post("/{session_id}/graph", response_model=GraphResponse)
def process_graph(body: GraphRequest, log: EventLog = Depends(require_event_log)) -> GraphResponse:
    """Entdeckt den Prozess als Graph. Filter werden vorher angewendet, der Detailgrad über die Schwellenwerte gesteuert."""
    filtered = apply_filters(log, body.filters)
    graph = ALGORITHMS[body.algorithm].discover(filtered, DiscoveryParams(**body.params.model_dump()))
    assert graph.stats is not None
    stats = GraphStatsModel(
        **vars(graph.stats),
        cases_unfiltered=int(log.events[CASE_COL].nunique()),
        events_unfiltered=len(log.events),
    )
    return GraphResponse.model_validate({"nodes": graph.nodes, "edges": graph.edges, "stats": stats}, from_attributes=True)


@router.get("/{session_id}/metadata", response_model=LogMetadataModel)
def metadata(log: EventLog = Depends(require_event_log)) -> LogMetadataModel:
    """Auswahlwerte für die Filter: Aktivitäten, Zeitraum, Falldauern, Attributwerte."""
    return LogMetadataModel.model_validate(log_metadata(log), from_attributes=True)
