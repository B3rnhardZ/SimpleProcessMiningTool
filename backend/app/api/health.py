from fastapi import APIRouter

router = APIRouter(tags=["System"])


@router.get("/health")
def health() -> dict[str, str]:
    """Einfache Erreichbarkeitsprüfung (auch für Docker-Healthchecks)."""
    return {"status": "ok"}
