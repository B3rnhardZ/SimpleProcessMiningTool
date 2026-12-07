"""Directly-Follows-Graph mit Detailgrad-Reglern für Aktivitäten und Pfade."""

from __future__ import annotations

import math

from app.adapters.pm4py.dfg import discover_dfg, filter_paths
from app.services.discovery.base import (
    DiscoveryParams,
    GraphEdge,
    GraphNode,
    GraphStats,
    ProcessGraph,
)
from app.services.event_log import ACTIVITY_COL, CASE_COL, EventLog

START_ID = "start"
END_ID = "end"


def select_activities(frequencies: dict[str, int], threshold: float) -> list[str]:
    """Die häufigsten Aktivitäten; mindestens eine. Bei Gleichstand entscheidet der Name."""
    ordered = sorted(frequencies, key=lambda a: (-frequencies[a], a))
    count = max(1, math.ceil(threshold * len(ordered) - 1e-9))
    return ordered[:count]


class DirectlyFollowsDiscovery:
    def discover(self, log: EventLog, params: DiscoveryParams) -> ProcessGraph:
        events = log.events
        if events.empty:
            # z. B. wenn kein Fall den Filtern entspricht
            return ProcessGraph(stats=GraphStats(0, 0, 0, 0, 0, 0))
        total_cases = int(events[CASE_COL].nunique())
        frequencies = events[ACTIVITY_COL].value_counts().to_dict()
        case_counts = events.groupby(ACTIVITY_COL)[CASE_COL].nunique().to_dict()

        # Ausgeblendete Aktivitäten werden aus den Fällen entfernt (Projektion), damit
        # die übrigen Aktivitäten weiterhin über Kanten verbunden sind.
        shown = select_activities(frequencies, params.activity_threshold)
        projected = events[events[ACTIVITY_COL].isin(shown)]
        raw = discover_dfg(projected)
        paths_total = len(raw.edges) + len(raw.start) + len(raw.end)
        raw = filter_paths(raw, {a: frequencies[a] for a in shown}, params.path_threshold)

        ids = {activity: f"a{index}" for index, activity in enumerate(shown)}
        projected_cases = int(projected[CASE_COL].nunique())
        nodes = [
            GraphNode(START_ID, "Start", "start", projected_cases, projected_cases, projected_cases / total_cases),
            GraphNode(END_ID, "Ende", "end", projected_cases, projected_cases, projected_cases / total_cases),
        ]
        nodes += [
            GraphNode(
                id=ids[a],
                label=a,
                type="activity",
                frequency=int(frequencies[a]),
                cases=int(case_counts[a]),
                case_share=case_counts[a] / total_cases,
            )
            for a in shown
        ]

        edges: list[GraphEdge] = []
        for activity, count in sorted(raw.start.items(), key=lambda item: -item[1]):
            edges.append(GraphEdge(f"e{len(edges)}", START_ID, ids[activity], count))
        for (source, target), count in sorted(raw.edges.items(), key=lambda item: -item[1]):
            edges.append(GraphEdge(
                f"e{len(edges)}", ids[source], ids[target], count, raw.durations.get((source, target))
            ))
        for activity, count in sorted(raw.end.items(), key=lambda item: -item[1]):
            edges.append(GraphEdge(f"e{len(edges)}", ids[activity], END_ID, count))

        stats = GraphStats(
            cases=total_cases,
            events=len(events),
            activities_total=len(frequencies),
            activities_shown=len(shown),
            paths_total=paths_total,
            paths_shown=len(edges),
        )
        return ProcessGraph(nodes=nodes, edges=edges, stats=stats)
