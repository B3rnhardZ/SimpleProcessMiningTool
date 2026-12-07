import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.services.variants import variant_id
from tests.helpers import csv_bytes
from tests.test_filters import LINES


@pytest.fixture
def client_and_session():
    with TestClient(create_app(Settings())) as client:
        body = client.post("/api/sessions", files={"file": ("log.csv", csv_bytes(*LINES))}).json()
        sid = body["session_id"]
        client.put(f"/api/sessions/{sid}/config", json={"format": body["analysis"]["format"], "mapping": body["suggested_mapping"]})
        yield client, sid


def test_variants(client_and_session) -> None:
    client, sid = client_and_session
    body = client.post(f"/api/sessions/{sid}/variants", json={}).json()
    assert body["total_cases"] == 4
    first, second, third = body["variants"]
    assert first["activities"] == ["A", "B", "C"]
    assert (first["rank"], first["cases"], first["share"], first["cumulative_share"]) == (1, 2, 0.5, 0.5)
    assert first["id"] == variant_id(("A", "B", "C"))
    assert first["median_duration"] == 3 * 3600
    assert second["cumulative_share"] == 0.75
    assert third["cumulative_share"] == 1.0


def test_variants_respect_filters(client_and_session) -> None:
    client, sid = client_and_session
    body = client.post(
        f"/api/sessions/{sid}/variants",
        json={"filters": [{"type": "endpoints", "start_activities": ["B"]}]},
    ).json()
    assert [v["activities"] for v in body["variants"]] == [["B", "C"]]
    assert body["variants"][0]["share"] == 1.0


def test_conformance_default_reference(client_and_session) -> None:
    client, sid = client_and_session
    body = client.post(f"/api/sessions/{sid}/conformance", json={}).json()
    assert body["reference"]["activities"] == ["A", "B", "C"]
    assert (body["conforming_cases"], body["total_cases"]) == (2, 4)
    by_acts = {tuple(c["variant"]["activities"]): c for c in body["comparisons"]}
    assert by_acts[("A", "C")]["deviations"]["missing"] == ["B"]
    assert by_acts[("B", "C")]["deviations"]["missing"] == ["A"]
    assert by_acts[("A", "B", "C")]["is_reference"] is True


def test_conformance_chosen_reference(client_and_session) -> None:
    client, sid = client_and_session
    ref = variant_id(("A", "C"))
    body = client.post(f"/api/sessions/{sid}/conformance", json={"reference_variant_id": ref}).json()
    assert body["reference"]["activities"] == ["A", "C"]
    by_acts = {tuple(c["variant"]["activities"]): c for c in body["comparisons"]}
    assert by_acts[("A", "B", "C")]["deviations"]["extra"] == ["B"]


def test_conformance_with_no_matching_case(client_and_session) -> None:
    client, sid = client_and_session
    body = client.post(
        f"/api/sessions/{sid}/conformance",
        json={"filters": [{"type": "endpoints", "start_activities": ["Z"]}]},
    ).json()
    assert body == {"reference": None, "comparisons": [], "total_cases": 0, "conforming_cases": 0, "mean_similarity": 0}
