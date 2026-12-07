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
