"""Liste der mitgelieferten Beispieldatensätze (CR-2)."""

from fastapi import APIRouter

from app.examples import EXAMPLES
from app.models.imports import ExampleInfoModel

router = APIRouter(tags=["Import"])


@router.get("/examples", response_model=list[ExampleInfoModel])
def list_examples() -> list[ExampleInfoModel]:
    """Beispiele, die im Dateiladen-Dialog statt einer eigenen Datei gewählt werden können."""
    return [
        ExampleInfoModel(
            id=e.id,
            title=e.title,
            description=e.description,
            has_case_attributes=e.case_file is not None,
        )
        for e in EXAMPLES.values()
    ]
