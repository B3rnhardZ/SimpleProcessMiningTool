"""Gemeinsames Ergebnisformat aller Discovery-Verfahren.

Das Frontend stellt jeden Graphen dar, der diesem Format entspricht – neue Verfahren
brauchen deshalb keine Änderungen an der Darstellung.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal, Protocol

from app.adapters.pm4py.dfg import DurationStats
from app.services.event_log import EventLog

NodeType = Literal["start", "end", "activity"]


@dataclass(frozen=True)
class DiscoveryParams:
    # Anteil der angezeigten Aktivitäten, 0.0–1.0: zuerst die der häufigsten Variante,
    # dann die übrigen nach Häufigkeit. None = genau die Aktivitäten der häufigsten Variante.
    activity_threshold: float | None = 1.0
    # Anteil der angezeigten Pfade, 0.0–1.0, in derselben Rangfolge. None = genau deren Pfade.
    path_threshold: float | None = 1.0


@dataclass(frozen=True)
class GraphNode:
    id: str
    label: str
    type: NodeType
    frequency: int
    cases: int
    case_share: float


@dataclass(frozen=True)
class GraphEdge:
    id: str
    source: str
    target: str
    frequency: int
    duration: DurationStats | None = None


@dataclass(frozen=True)
class GraphStats:
    cases: int
    events: int
    activities_total: int
    activities_shown: int
    paths_total: int
    paths_shown: int


@dataclass
class ProcessGraph:
    nodes: list[GraphNode] = field(default_factory=list)
    edges: list[GraphEdge] = field(default_factory=list)
    stats: GraphStats | None = None


class DiscoveryAlgorithm(Protocol):
    def discover(self, log: EventLog, params: DiscoveryParams) -> ProcessGraph: ...
