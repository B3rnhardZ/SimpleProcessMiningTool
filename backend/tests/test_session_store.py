import pytest

from app.session_store import SessionNotFoundError, SessionStore


class FakeClock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock()


@pytest.fixture
def store(clock: FakeClock) -> SessionStore:
    return SessionStore(ttl_seconds=100, clock=clock)


def test_create_and_get(store: SessionStore) -> None:
    session = store.create()
    assert store.get(session.id) is session
    assert len(session.id) >= 32


def test_ids_are_unique(store: SessionStore) -> None:
    assert len({store.create().id for _ in range(100)}) == 100


def test_unknown_session_raises(store: SessionStore) -> None:
    with pytest.raises(SessionNotFoundError):
        store.get("gibt-es-nicht")


def test_session_expires_after_inactivity(store: SessionStore, clock: FakeClock) -> None:
    session = store.create()
    clock.now = 101
    with pytest.raises(SessionNotFoundError):
        store.get(session.id)
    assert len(store) == 0


def test_access_extends_lifetime(store: SessionStore, clock: FakeClock) -> None:
    session = store.create()
    clock.now = 90
    store.get(session.id)
    clock.now = 180
    assert store.get(session.id) is session


def test_cleanup_removes_only_expired(store: SessionStore, clock: FakeClock) -> None:
    old = store.create()
    clock.now = 60
    fresh = store.create()
    clock.now = 120
    assert store.cleanup() == 1
    assert store.get(fresh.id) is fresh
    with pytest.raises(SessionNotFoundError):
        store.get(old.id)


def test_delete(store: SessionStore) -> None:
    session = store.create()
    assert store.delete(session.id) is True
    assert store.delete(session.id) is False
    with pytest.raises(SessionNotFoundError):
        store.get(session.id)
