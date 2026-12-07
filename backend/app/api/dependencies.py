"""Gemeinsame Abhängigkeiten für die Endpunkte."""

from fastapi import HTTPException, Request, status

from app.session_store import Session, SessionNotFoundError, SessionStore


def get_store(request: Request) -> SessionStore:
    return request.app.state.session_store


def require_session(session_id: str, request: Request) -> Session:
    try:
        return get_store(request).get(session_id)
    except SessionNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Die Sitzung wurde nicht gefunden oder ist abgelaufen. "
            "Bitte lade deine Datei erneut hoch.",
        ) from None
