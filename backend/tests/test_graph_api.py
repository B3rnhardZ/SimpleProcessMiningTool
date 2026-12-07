from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from tests.helpers import EVENT_LOG_LINES, csv_bytes


def configured_session(client: TestClient) -> str:
    body = client.post("/api/sessions", files={"file": ("log.csv", csv_bytes(*EVENT_LOG_LINES))}).json()
    client.put(
        f"/api/sessions/{body['session_id']}/config",
        json={"format": body["analysis"]["format"], "mapping": body["suggested_mapping"]},
    )
    return body["session_id"]


def test_graph_endpoint() -> None:
    with TestClient(create_app(Settings())) as client:
        sid = configured_session(client)
        response = client.post(f"/api/sessions/{sid}/graph", json={})
    assert response.status_code == 200
    graph = response.json()
    assert {n["label"] for n in graph["nodes"]} == {"Start", "Ende", "Bestellung", "Prüfung", "Versand"}
    edge = next(e for e in graph["edges"] if e["duration"])
    assert set(edge["duration"]) == {"mean", "median", "min", "max"}
    assert graph["stats"]["cases"] == 2


def test_graph_without_thresholds_shows_top_variant() -> None:
    with TestClient(create_app(Settings())) as client:
        sid = configured_session(client)
        response = client.post(
            f"/api/sessions/{sid}/graph", json={"params": {"activity_threshold": None, "path_threshold": None}}
        )
    assert response.status_code == 200
    graph = response.json()
    labels = {n["id"]: n["label"] for n in graph["nodes"]}
    # Gleichstand (je 1 Fall): Variante 1 ist alphabetisch Bestellung → Prüfung → Versand
    assert {(labels[e["source"]], labels[e["target"]]) for e in graph["edges"]} == {
        ("Start", "Bestellung"),
        ("Bestellung", "Prüfung"),
        ("Prüfung", "Versand"),
        ("Versand", "Ende"),
    }
    assert (graph["stats"]["paths_shown"], graph["stats"]["paths_total"]) == (4, 5)


def test_graph_params_are_validated() -> None:
    with TestClient(create_app(Settings())) as client:
        sid = configured_session(client)
        response = client.post(f"/api/sessions/{sid}/graph", json={"params": {"path_threshold": 1.5}})
    assert response.status_code == 422


def test_graph_requires_configured_event_log() -> None:
    with TestClient(create_app(Settings())) as client:
        body = client.post("/api/sessions", files={"file": ("log.csv", csv_bytes(*EVENT_LOG_LINES))}).json()
        response = client.post(f"/api/sessions/{body['session_id']}/graph", json={})
    assert response.status_code == 409
