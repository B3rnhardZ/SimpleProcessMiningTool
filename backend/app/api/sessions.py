"""Session-Endpunkte. Das Anlegen einer Session erfolgt beim Upload (siehe imports.py)."""

from fastapi import APIRouter, Depends, Response, status

from app.api.dependencies import get_store
from app.session_store import SessionStore

router = APIRouter(prefix="/sessions", tags=["Sessions"])


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(session_id: str, store: SessionStore = Depends(get_store)) -> Response:
    """Löscht alle Daten einer Session sofort (idempotent)."""
    store.delete(session_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
