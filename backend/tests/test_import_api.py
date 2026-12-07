from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from tests.helpers import EVENT_LOG_LINES, csv_bytes

SAMPLE_DIR = Path(__file__).resolve().parents[2] / "Beispieldaten"
EVENT_CSV = csv_bytes(*EVENT_LOG_LINES)
CASE_CSV = csv_bytes("Fall;Umsatz;Kundentyp", "1;22,8;Student", "2;17,7;Senior")


@pytest.fixture
def client():
    with TestClient(create_app(Settings(max_upload_bytes=50_000, max_rows=100))) as c:
        yield c


def upload(client: TestClient, content: bytes = EVENT_CSV, name: str = "log.csv"):
    return client.post("/api/sessions", files={"file": (name, content, "text/csv")})


def configure(client: TestClient, upload_json: dict, **overrides):
    mapping = {**upload_json["suggested_mapping"], **overrides}
    return client.put(
        f"/api/sessions/{upload_json['session_id']}/config",
        json={"format": upload_json["analysis"]["format"], "mapping": mapping},
    )


def test_upload_returns_analysis_and_suggestion(client: TestClient) -> None:
    response = upload(client)
    assert response.status_code == 201
    body = response.json()
    assert body["session_id"]
    analysis = body["analysis"]
    assert analysis["file_name"] == "log.csv"
    assert analysis["format"] == {"encoding": "utf-8", "delimiter": ";", "has_header": True}
    assert analysis["row_count"] == 5
    assert len(analysis["preview"]) == 5
    zeit = next(c for c in analysis["columns"] if c["name"] == "Zeit")
    assert zeit["type"] == "datetime"
    assert zeit["datetime_formats"][0] == {"code": "%d.%m.%Y %H:%M", "label": "TT.MM.JJJJ hh:mm"}
    assert body["suggested_mapping"] == {
        "case_id": "Fall", "activity": "Aktivität", "timestamp": "Zeit", "sorting": None,
    }


def test_preview_with_changed_format(client: TestClient) -> None:
    body = upload(client).json()
    fmt = {**body["analysis"]["format"], "has_header": False}
    response = client.post(f"/api/sessions/{body['session_id']}/preview", json={"format": fmt})
    assert response.status_code == 200
    assert response.json()["analysis"]["row_count"] == 6


def test_full_flow_with_case_attributes(client: TestClient) -> None:
    body = upload(client).json()
    sid = body["session_id"]

    response = configure(client, body)
    assert response.status_code == 200
    summary = response.json()["summary"]
    assert (summary["cases"], summary["events"], summary["variants"]) == (2, 5, 2)

    response = client.post(f"/api/sessions/{sid}/case-attributes", files={"file": ("f.csv", CASE_CSV)})
    assert response.status_code == 200
    case_body = response.json()
    assert case_body["suggested_case_id_column"] == "Fall"
    assert case_body["match_ratios"]["Fall"] == 1.0

    response = client.put(
        f"/api/sessions/{sid}/case-attributes/config",
        json={"format": case_body["analysis"]["format"], "case_id_column": "Fall"},
    )
    assert response.status_code == 200
    result = response.json()
    assert result["cases_with_attributes"] == 2
    levels = {a["name"]: a["level"] for a in result["summary"]["attributes"]}
    assert levels == {"Ressource": "event", "Umsatz": "case", "Kundentyp": "case"}

    assert client.delete(f"/api/sessions/{sid}/case-attributes").status_code == 204
    response = configure(client, body)
    names = [a["name"] for a in response.json()["summary"]["attributes"]]
    assert names == ["Ressource"]


def test_reconfiguring_event_log_removes_case_attributes(client: TestClient) -> None:
    body = upload(client).json()
    sid = body["session_id"]
    configure(client, body)
    client.post(f"/api/sessions/{sid}/case-attributes", files={"file": ("f.csv", CASE_CSV)})
    response = configure(client, body)
    assert "case_attributes_removed" in {n["code"] for n in response.json()["notices"]}
    response = client.put(
        f"/api/sessions/{sid}/case-attributes/config",
        json={"format": {"encoding": "utf-8", "delimiter": ";", "has_header": True}, "case_id_column": "Fall"},
    )
    assert response.status_code == 409


def test_case_attributes_require_configured_event_log(client: TestClient) -> None:
    sid = upload(client).json()["session_id"]
    response = client.post(f"/api/sessions/{sid}/case-attributes", files={"file": ("f.csv", CASE_CSV)})
    assert response.status_code == 409


def test_import_errors_are_returned_as_readable_message(client: TestClient) -> None:
    response = upload(client, b"nur;kopfzeile\n")
    assert response.status_code == 422
    assert "keine Datenzeilen" in response.json()["detail"]


def test_invalid_mapping_returns_422(client: TestClient) -> None:
    body = upload(client).json()
    response = configure(client, body, activity="Fall")
    assert response.status_code == 422
    assert "nur einmal" in response.json()["detail"]


def test_rejects_non_csv_extension(client: TestClient) -> None:
    assert upload(client, name="log.xlsx").status_code == 415


def test_rejects_too_large_file(client: TestClient) -> None:
    response = upload(client, b"a;b\n" + b"1;2\n" * 20_000)
    assert response.status_code == 413
    assert "zu groß" in response.json()["detail"]


def test_rejects_too_many_rows(client: TestClient) -> None:
    response = upload(client, csv_bytes("a;b", *[f"{i};x" for i in range(101)]))
    assert response.status_code == 422
    assert "höchstens 100" in response.json()["detail"]


def test_unknown_session_returns_404(client: TestClient) -> None:
    response = client.post("/api/sessions/unbekannt/preview", json={
        "format": {"encoding": "utf-8", "delimiter": ";", "has_header": True},
    })
    assert response.status_code == 404


@pytest.mark.skipif(not SAMPLE_DIR.exists(), reason="Beispieldaten liegen nur lokal vor")
@pytest.mark.parametrize(
    ("event_file", "case_file"),
    [("Pizzeria_Event.csv", "Pizzeria_Case.csv"), ("Pizzeria_Event_DE.csv", "Pizzeria_Case_DE.csv")],
)
def test_pizzeria_sample(event_file: str, case_file: str) -> None:
    with TestClient(create_app(Settings())) as client:
        body = upload(client, (SAMPLE_DIR / event_file).read_bytes(), event_file).json()
        assert body["analysis"]["skipped_empty_rows"] == 21
        assert body["suggested_mapping"]["sorting"] is not None
        summary = configure(client, body).json()["summary"]
        assert (summary["cases"], summary["events"], summary["activities"]) == (1998, 17297, 15)

        sid = body["session_id"]
        files = {"file": (case_file, (SAMPLE_DIR / case_file).read_bytes())}
        case_body = client.post(f"/api/sessions/{sid}/case-attributes", files=files).json()
        result = client.put(
            f"/api/sessions/{sid}/case-attributes/config",
            json={"format": case_body["analysis"]["format"], "case_id_column": case_body["suggested_case_id_column"]},
        ).json()
        assert result["cases_with_attributes"] == 1998
        assert len(result["attributes"]) == 13
