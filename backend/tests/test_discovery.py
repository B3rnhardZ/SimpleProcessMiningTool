import pytest

from app.services.csv_import.event_log_builder import EventMapping, build_event_log
from app.services.discovery import ALGORITHMS, DiscoveryParams, ProcessGraph
from app.services.discovery.dfg import select_activities
from tests.helpers import parse

MAPPING = EventMapping(case_id="Fall", activity="Aktivität", timestamp="Zeit", sorting="Nr")

# 3 Fälle: A→B→C (2×), A→C (1×); B und C mit Zeitabständen von 1 h bzw. 2 h
LINES = (
    "Fall;Aktivität;Zeit;Nr",
    "1;A;01.03.2025 08:00;1",
    "1;B;01.03.2025 09:00;2",
    "1;C;01.03.2025 11:00;3",
    "2;A;01.03.2025 08:00;1",
    "2;B;01.03.2025 09:00;2",
    "2;C;01.03.2025 11:00;3",
    "3;A;01.03.2025 08:00;1",
    "3;C;01.03.2025 08:30;2",
)


def discover(lines=LINES, **params) -> ProcessGraph:
    log, _ = build_event_log(parse(*lines), MAPPING)
    return ALGORITHMS["dfg"].discover(log, DiscoveryParams(**params))


def edges_by_label(graph: ProcessGraph) -> dict[tuple[str, str], object]:
    labels = {n.id: n.label for n in graph.nodes}
    return {(labels[e.source], labels[e.target]): e for e in graph.edges}


def test_nodes_and_frequencies() -> None:
    graph = discover()
    activities = {n.label: n for n in graph.nodes if n.type == "activity"}
    assert set(activities) == {"A", "B", "C"}
    assert activities["B"].frequency == 2
    assert activities["B"].cases == 2
    assert activities["B"].case_share == pytest.approx(2 / 3)
    assert {n.type for n in graph.nodes} == {"start", "end", "activity"}


def test_edges_with_frequency_and_duration() -> None:
    edges = edges_by_label(discover())
    assert set(edges) == {("Start", "A"), ("A", "B"), ("B", "C"), ("A", "C"), ("C", "Ende")}
    assert edges[("Start", "A")].frequency == 3
    assert edges[("Start", "A")].duration is None
    assert edges[("A", "B")].frequency == 2
    assert edges[("B", "C")].duration.median == 7200
    assert edges[("A", "C")].duration.mean == 1800


def test_stats() -> None:
    stats = discover().stats
    assert (stats.cases, stats.events, stats.activities_total, stats.activities_shown) == (3, 8, 3, 3)
    assert stats.paths_total == stats.paths_shown == 5


def test_sorting_column_is_respected_for_equal_timestamps() -> None:
    lines = ("Fall;Aktivität;Zeit;Nr", "1;X;01.03.2025 08:00;2", "1;Y;01.03.2025 08:00;1")
    assert ("Y", "X") in edges_by_label(discover(lines))


def test_select_activities() -> None:
    freq = {"A": 10, "B": 5, "C": 5, "D": 1}
    assert select_activities(freq, 1.0) == ["A", "B", "C", "D"]
    assert select_activities(freq, 0.5) == ["A", "B"]
    assert select_activities(freq, 0.0) == ["A"]


def test_hidden_activities_are_projected_out() -> None:
    graph = discover(activity_threshold=0.5)  # 2 von 3 Aktivitäten: B (seltenste) wird ausgeblendet
    edges = edges_by_label(graph)
    assert "B" not in {n.label for n in graph.nodes}
    # A→B→C wird zu A→C: alle 3 Fälle
    assert edges[("A", "C")].frequency == 3
    assert graph.stats.activities_shown == 2


def test_path_threshold_keeps_graph_connected() -> None:
    graph = discover(path_threshold=0.0)
    edges = edges_by_label(graph)
    assert ("A", "C") not in edges  # seltenster Pfad entfällt
    assert {("Start", "A"), ("A", "B"), ("B", "C"), ("C", "Ende")} <= set(edges)
    assert graph.stats.paths_shown == 4
    assert graph.stats.paths_total == 5
