"""In-Memory-Speicher für Analyse-Sessions.

Ohne Anmeldung erhält jeder Upload eine zufällige Session-ID. Die Daten liegen nur im
Arbeitsspeicher und werden nach einer festgelegten Inaktivitätszeit automatisch gelöscht.
"""

from __future__ import annotations

import secrets
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any


@dataclass
class Session:
    id: str
    created_at: float
    last_access: float
    # Inhalte (Event-Log, Fallattribute, Import-Einstellungen …) werden in späteren
    # Phasen hier abgelegt. Bewusst generisch gehalten.
    data: dict[str, Any] = field(default_factory=dict)


class SessionNotFoundError(KeyError):
    """Session existiert nicht oder ist abgelaufen."""


class SessionStore:
    """Thread-sicherer Speicher mit Ablauf nach Inaktivität (TTL)."""

    def __init__(self, ttl_seconds: float, clock: Callable[[], float] = time.monotonic) -> None:
        self._ttl = ttl_seconds
        self._clock = clock
        self._sessions: dict[str, Session] = {}
        self._lock = threading.Lock()

    def create(self) -> Session:
        now = self._clock()
        session = Session(id=secrets.token_urlsafe(24), created_at=now, last_access=now)
        with self._lock:
            self._sessions[session.id] = session
        return session

    def get(self, session_id: str) -> Session:
        """Liefert die Session und verlängert ihre Lebensdauer."""
        now = self._clock()
        with self._lock:
            session = self._sessions.get(session_id)
            if session is None or self._is_expired(session, now):
                self._sessions.pop(session_id, None)
                raise SessionNotFoundError(session_id)
            session.last_access = now
            return session

    def delete(self, session_id: str) -> bool:
        with self._lock:
            return self._sessions.pop(session_id, None) is not None

    def cleanup(self) -> int:
        """Entfernt abgelaufene Sessions und gibt deren Anzahl zurück."""
        now = self._clock()
        with self._lock:
            expired = [sid for sid, s in self._sessions.items() if self._is_expired(s, now)]
            for sid in expired:
                del self._sessions[sid]
        return len(expired)

    def __len__(self) -> int:
        with self._lock:
            return len(self._sessions)

    def _is_expired(self, session: Session, now: float) -> bool:
        return now - session.last_access > self._ttl
