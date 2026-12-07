from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def make_client() -> TestClient:
    return TestClient(create_app(Settings()))


def test_health() -> None:
    with make_client() as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_delete_session_is_idempotent() -> None:
    with make_client() as client:
        store = client.app.state.session_store
        session = store.create()
        assert client.delete(f"/api/sessions/{session.id}").status_code == 204
        assert len(store) == 0
        assert client.delete(f"/api/sessions/{session.id}").status_code == 204


def test_default_settings_match_specification() -> None:
    settings = Settings()
    assert settings.session_ttl_minutes == 120
    assert settings.max_upload_bytes == 10 * 1024 * 1024
    assert settings.max_rows == 50_000
