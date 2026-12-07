"""Endpunkt für den Prozessgraphen."""

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import require_session
from app.api.imports import EVENT_LOG
from app.models.graph import GraphRequest, GraphResponse
from app.services.discovery import ALGORITHMS, DiscoveryParams
from app.session_store import Session

router = APIRouter(prefix="/sessions", tags=["Prozessgraph"])


@router.post("/{session_id}/graph", response_model=GraphResponse)
def process_graph(body: GraphRequest, session: Session = Depends(require_session)) -> GraphResponse:
    """Entdeckt den Prozess als Graph. Der Detailgrad wird über die Schwellenwerte gesteuert."""
    log = session.data.get(EVENT_LOG)
    if log is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Bitte ordne zuerst die Spalten des Event-Logs zu.")
    params = DiscoveryParams(**body.params.model_dump())
    graph = ALGORITHMS[body.algorithm].discover(log, params)
    return GraphResponse.model_validate(graph, from_attributes=True)
