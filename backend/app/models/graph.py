"""API-Verträge für den Prozessgraphen."""

from typing import Literal

from pydantic import BaseModel, Field


class GraphParams(BaseModel):
    activity_threshold: float = Field(1.0, ge=0.0, le=1.0, description="Anteil der angezeigten Aktivitäten")
    path_threshold: float = Field(1.0, ge=0.0, le=1.0, description="Anteil der angezeigten Pfade")


class GraphRequest(BaseModel):
    algorithm: Literal["dfg"] = "dfg"
    params: GraphParams = GraphParams()


class DurationStatsModel(BaseModel):
    """Sekunden"""

    mean: float
    median: float
    min: float
    max: float


class GraphNodeModel(BaseModel):
    id: str
    label: str
    type: Literal["start", "end", "activity"]
    frequency: int
    cases: int
    case_share: float


class GraphEdgeModel(BaseModel):
    id: str
    source: str
    target: str
    frequency: int
    duration: DurationStatsModel | None


class GraphStatsModel(BaseModel):
    cases: int
    events: int
    activities_total: int
    activities_shown: int
    paths_total: int
    paths_shown: int


class GraphResponse(BaseModel):
    nodes: list[GraphNodeModel]
    edges: list[GraphEdgeModel]
    stats: GraphStatsModel
