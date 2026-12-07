from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from tests.helpers import csv_bytes
from tests.test_filters import CASES, LINES


def session_with_case_attributes(client: TestClient) -> str:
    body = client.post("/api/sessions", files={"file": ("log.csv", csv_bytes(*LINES))}).json()
    sid = body["session_id"]
    client.put(f"/api/sessions/{sid}/config", json={"format": body["analysis"]["format"], "mapping": body["suggested_mapping"]})
    case_body = client.post(f"/api/sessions/{sid}/case-attributes", files={"file": ("c.csv", csv_bytes(*CASES))}).json()
    client.put(
        f"/api/sessions/{sid}/case-attributes/config",
        json={"format": case_body["analysis"]["format"], "case_id_column": "Fall"},
    )
    return sid


def test_metadata() -> None:
    with TestClient(create_app(Settings())) as client:
        sid = session_with_case_attributes(client)
        meta = client.get(f"/api/sessions/{sid}/metadata").json()
    assert meta["activities"] == [{"value": "C", "count": 4}, {"value": "A", "count": 3}, {"value": "B", "count": 3}]
    assert meta["start_activities"] == [{"value": "A", "count": 3}, {"value": "B", "count": 1}]
    assert meta["end_activities"] == [{"value": "C", "count": 4}]
    assert (meta["min_case_duration"], meta["max_case_duration"]) == (1800, 86400)
    assert meta["variants"] == 3
    attrs = {a["name"]: a for a in meta["attributes"]}
    assert attrs["Ressource"]["level"] == "event"
    assert [v["value"] for v in attrs["Ressource"]["values"]] == ["Anna", "Ben", "Chris"]
    assert (attrs["Umsatz"]["min"], attrs["Umsatz"]["max"], attrs["Umsatz"]["values"]) == (15, 30, [])
    assert attrs["Kundentyp"]["level"] == "case"


def test_graph_with_filters_reports_filtered_and_total_cases() -> None:
    with TestClient(create_app(Settings())) as client:
        sid = session_with_case_attributes(client)
        response = client.post(
            f"/api/sessions/{sid}/graph",
            json={"filters": [{"type": "attribute", "attribute": "Kundentyp", "level": "case", "values": ["Student"]}]},
        )
    stats = response.json()["stats"]
    assert (stats["cases"], stats["cases_unfiltered"], stats["events_unfiltered"]) == (2, 4, 10)


def test_graph_with_no_matching_case_is_empty() -> None:
    with TestClient(create_app(Settings())) as client:
        sid = session_with_case_attributes(client)
        response = client.post(
            f"/api/sessions/{sid}/graph",
            json={"filters": [{"type": "endpoints", "start_activities": ["Z"]}]},
        )
    body = response.json()
    assert response.status_code == 200
    assert (body["nodes"], body["edges"], body["stats"]["cases"]) == ([], [], 0)


def test_invalid_filter_gives_readable_message() -> None:
    with TestClient(create_app(Settings())) as client:
        sid = session_with_case_attributes(client)
        response = client.post(f"/api/sessions/{sid}/graph", json={"filters": [{"type": "case_duration"}]})
    assert response.status_code == 422
    assert response.json()["detail"] == "Bitte eine minimale oder maximale Falldauer angeben."


def test_filter_error_gives_readable_message() -> None:
    with TestClient(create_app(Settings())) as client:
        sid = session_with_case_attributes(client)
        response = client.post(
            f"/api/sessions/{sid}/graph",
            json={"filters": [{"type": "attribute", "attribute": "Farbe", "level": "case", "values": ["rot"]}]},
        )
    assert response.status_code == 422
    assert "Farbe" in response.json()["detail"]
