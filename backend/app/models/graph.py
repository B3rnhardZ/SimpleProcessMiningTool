"""API-Verträge für den Prozessgraphen und die Filter-Metadaten."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.services.filters import FilterSpec


class GraphParams(BaseModel):
    activity_threshold: float | None = Field(
        1.0,
        ge=0.0,
        le=1.0,
        description="Anteil der angezeigten Aktivitäten (Variante 1 zuerst); null = genau die Aktivitäten von Variante 1",
    )
    path_threshold: float | None = Field(
        1.0,
        ge=0.0,
        le=1.0,
        description="Anteil der angezeigten Pfade (Variante 1 zuerst); null = genau die Pfade von Variante 1",
    )


class GraphRequest(BaseModel):
    algorithm: Literal["dfg"] = "dfg"
    params: GraphParams = GraphParams()
    filters: list[FilterSpec] = Field(default_factory=list, description="Werden der Reihe nach angewendet")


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
    # Vor Anwendung der Filter
    cases_unfiltered: int
    events_unfiltered: int


class GraphResponse(BaseModel):
    nodes: list[GraphNodeModel]
    edges: list[GraphEdgeModel]
    stats: GraphStatsModel


# --- Metadaten für die Filter-Oberfläche -------------------------------------


class ValueCountModel(BaseModel):
    value: str
    count: int


class AttributeMetadataModel(BaseModel):
    name: str
    level: Literal["event", "case"]
    type: Literal["text", "integer", "decimal", "datetime"]
    values: list[ValueCountModel]
    values_truncated: bool
    min: float | None
    max: float | None


class LogMetadataModel(BaseModel):
    activities: list[ValueCountModel]
    start_activities: list[ValueCountModel]
    end_activities: list[ValueCountModel]
    start: datetime
    end: datetime
    min_case_duration: float
    max_case_duration: float
    variants: int
    attributes: list[AttributeMetadataModel]
