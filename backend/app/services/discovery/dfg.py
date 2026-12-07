"""Directly-Follows-Graph mit Detailgrad-Reglern für Aktivitäten und Pfade."""

from __future__ import annotations

import math

from app.adapters.pm4py.dfg import RawDfg, discover_dfg
from app.services.discovery.base import (
    DiscoveryParams,
    GraphEdge,
    GraphNode,
    GraphStats,
    ProcessGraph,
)
from app.services.event_log import ACTIVITY_COL, CASE_COL, EventLog
from app.services.variants import Variant, ranked_variants

START_ID = "start"
END_ID = "end"

# Platzhalter für Start und Ende bei der Pfadauswahl (können nicht mit Aktivitätsnamen kollidieren)
_START = "\x02start"
_END = "\x03end"
Path = tuple[str, str]


def _count(threshold: float | None, total: int, preferred: int) -> int:
    """Anzahl der angezeigten Elemente; ohne Schwellenwert genau die bevorzugten (Variante 1)."""
    if threshold is None:
        return preferred
    return math.ceil(threshold * total - 1e-9)


def select_activities(
    frequencies: dict[str, int], threshold: float | None, preferred: Variant = ()
) -> list[str]:
    """Aktivitäten nach Rang: zuerst die bevorzugten (Variante 1), dann die übrigen nach Häufigkeit.

    Mindestens eine. Bei Gleichstand entscheidet der Name. Ohne Schwellenwert genau die bevorzugten.
    """
    favored = set(preferred) & set(frequencies)
    ordered = sorted(frequencies, key=lambda a: (a not in favored, -frequencies[a], a))
    return ordered[: max(1, _count(threshold, len(ordered), len(favored)))]


def variant_paths(variant: Variant, shown: set[str]) -> set[Path]:
    """Pfade einer Variante, wenn nur die angezeigten Aktivitäten übrig bleiben (Projektion)."""
    sequence = [a for a in variant if a in shown]
    if not sequence:
        return set()
    stops = [_START, *sequence, _END]
    return set(zip(stops, stops[1:]))


def _reachable(selected: set[Path], origin: str, forward: bool) -> set[str]:
    reached = {origin}
    frontier = [origin]
    while frontier:
        node = frontier.pop()
        for source, target in selected:
            here, there = (source, target) if forward else (target, source)
            if here == node and there not in reached:
                reached.add(there)
                frontier.append(there)
    return reached


def _connect(paths: dict[Path, int], selected: set[Path]) -> set[Path]:
    """Ergänzt die häufigsten nötigen Pfade, bis jede Aktivität vom Start erreichbar ist und das Ende erreicht."""
    for forward in (True, False):
        while True:
            reached = _reachable(selected, _START if forward else _END, forward)
            candidates = [
                path
                for path in paths
                if path not in selected
                and ((path[0] in reached) != (path[1] in reached))
                and (path[0] if forward else path[1]) in reached
            ]
            if not candidates:
                break
            selected.add(min(candidates, key=lambda p: (-paths[p], p)))
    return selected


def select_paths(paths: dict[Path, int], threshold: float | None, preferred: set[Path]) -> set[Path]:
    """Pfade nach Rang: zuerst die bevorzugten (Variante 1), dann die übrigen nach Häufigkeit.

    Ohne Schwellenwert genau die bevorzugten. Danach bleibt jede Aktivität vom Start
    erreichbar und erreicht das Ende.
    """
    favored = preferred & paths.keys()
    ordered = sorted(paths, key=lambda p: (p not in favored, -paths[p], p))
    return _connect(paths, set(ordered[: _count(threshold, len(ordered), len(favored))]))


def _filter_dfg(raw: RawDfg, threshold: float | None, preferred: set[Path]) -> RawDfg:
    paths: dict[Path, int] = {
        **{(_START, a): n for a, n in raw.start.items()},
        **raw.edges,
        **{(a, _END): n for a, n in raw.end.items()},
    }
    if threshold is not None and threshold >= 1.0:
        return raw
    keep = select_paths(paths, threshold, preferred)
    return RawDfg(
        edges={e: n for e, n in raw.edges.items() if e in keep},
        start={a: n for a, n in raw.start.items() if (_START, a) in keep},
        end={a: n for a, n in raw.end.items() if (a, _END) in keep},
        durations={e: d for e, d in raw.durations.items() if e in keep},
    )


class DirectlyFollowsDiscovery:
    def discover(self, log: EventLog, params: DiscoveryParams) -> ProcessGraph:
        events = log.events
        if events.empty:
            # z. B. wenn kein Fall den Filtern entspricht
            return ProcessGraph(stats=GraphStats(0, 0, 0, 0, 0, 0))
        total_cases = int(events[CASE_COL].nunique())
        frequencies = events[ACTIVITY_COL].value_counts().to_dict()
        case_counts = events.groupby(ACTIVITY_COL)[CASE_COL].nunique().to_dict()

        # Die Regler blenden zuerst Elemente außerhalb der häufigsten Variante aus;
        # ohne Schwellenwert zeigt der Graph genau Variante 1.
        top_variant = ranked_variants(events)[0][0]

        # Ausgeblendete Aktivitäten werden aus den Fällen entfernt (Projektion), damit
        # die übrigen Aktivitäten weiterhin über Kanten verbunden sind.
        shown = select_activities(frequencies, params.activity_threshold, top_variant)
        projected = events[events[ACTIVITY_COL].isin(shown)]
        raw = discover_dfg(projected)
        paths_total = len(raw.edges) + len(raw.start) + len(raw.end)
        raw = _filter_dfg(raw, params.path_threshold, variant_paths(top_variant, set(shown)))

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
