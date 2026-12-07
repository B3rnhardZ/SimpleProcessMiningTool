"""Mitgelieferte Beispieldaten (CR-2): werden wie ein Upload behandelt."""

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.examples import EXAMPLES, read_file
from app.main import create_app
from tests.test_import_api import CASE_CSV, configure, upload


@pytest.fixture
def client():
    with TestClient(create_app(Settings())) as c:
        yield c


def from_example(client: TestClient, example_id: str = "pizzeria"):
    return client.post("/api/sessions/from-example", json={"example_id": example_id})


def test_example_files_are_packaged() -> None:
    for example in EXAMPLES.values():
        assert read_file(example.event_file)
        if example.case_file:
            assert read_file(example.case_file)


def test_lists_examples(client: TestClient) -> None:
    response = client.get("/api/examples")
    assert response.status_code == 200
    assert response.json() == [
        {
            "id": "pizzeria",
            "title": "Pizzeria",
            "description": "Bestellungen einer Pizzeria · 1.998 Fälle · 17.297 Ereignisse",
            "has_case_attributes": True,
        }
    ]


def test_example_is_analysed_like_an_upload(client: TestClient) -> None:
    response = from_example(client)
    assert response.status_code == 201
    body = response.json()
    assert body["session_id"]
    assert body["analysis"]["file_name"] == "Pizzeria_Event_DE.csv"
    assert body["analysis"]["format"] == {"encoding": "utf-8", "delimiter": ";", "has_header": True}
    assert body["analysis"]["skipped_empty_rows"] == 21
    # Nur ein Vorschlag – bestätigt wird erst durch den Nutzer
    mapping = body["suggested_mapping"]
    assert mapping["case_id"] and mapping["activity"] and mapping["timestamp"] and mapping["sorting"]
    assert client.get(f"/api/sessions/{body['session_id']}/metadata").status_code == 409


def test_full_example_flow_with_case_attributes(client: TestClient) -> None:
    body = from_example(client).json()
    sid = body["session_id"]
    fmt = body["analysis"]["format"]
    assert client.post(f"/api/sessions/{sid}/preview", json={"format": fmt}).status_code == 200
    summary = configure(client, body).json()["summary"]
    assert summary["cases"] == 1998
    assert summary["events"] == 17297

    case = client.post(f"/api/sessions/{sid}/case-attributes/from-example")
    assert case.status_code == 200
    case_body = case.json()
    assert case_body["analysis"]["file_name"] == "Pizzeria_Case_DE.csv"
    column = case_body["suggested_case_id_column"]
    assert case_body["match_ratios"][column] == 1.0
    applied = client.put(
        f"/api/sessions/{sid}/case-attributes/config",
        json={"format": case_body["analysis"]["format"], "case_id_column": column},
    ).json()
    assert applied["cases_with_attributes"] == 1998


def test_unknown_example(client: TestClient) -> None:
    response = from_example(client, "../../etc/passwd")
    assert response.status_code == 404
    assert response.json()["detail"] == "Dieses Beispiel gibt es nicht."


def test_example_case_attributes_require_example_event_log(client: TestClient) -> None:
    body = upload(client).json()
    configure(client, body)
    response = client.post(f"/api/sessions/{body['session_id']}/case-attributes/from-example")
    assert response.status_code == 409
    assert "nur, wenn auch das Event-Log aus dem Beispiel stammt" in response.json()["detail"]


def test_example_case_attributes_require_confirmed_mapping(client: TestClient) -> None:
    sid = from_example(client).json()["session_id"]
    assert client.post(f"/api/sessions/{sid}/case-attributes/from-example").status_code == 409


def test_own_case_file_still_possible_with_example(client: TestClient) -> None:
    body = from_example(client).json()
    configure(client, body)
    response = client.post(
        f"/api/sessions/{body['session_id']}/case-attributes",
        files={"file": ("eigene.csv", CASE_CSV, "text/csv")},
    )
    assert response.status_code == 200
    assert response.json()["analysis"]["file_name"] == "eigene.csv"
