"""API-Verträge für Variantenübersicht und Soll-/Ist-Vergleich."""

from typing import Literal

from pydantic import BaseModel, Field

from app.services.filters import FilterSpec


class VariantsRequest(BaseModel):
    filters: list[FilterSpec] = Field(default_factory=list)


class VariantModel(BaseModel):
    id: str
    rank: int
    activities: list[str]
    cases: int
    share: float
    cumulative_share: float
    mean_duration: float
    median_duration: float


class VariantsResponse(BaseModel):
    variants: list[VariantModel]
    total_cases: int


class ConformanceRequest(BaseModel):
    filters: list[FilterSpec] = Field(default_factory=list)
    reference_variant_id: str | None = Field(
        default=None, description="Ohne Angabe (oder wenn herausgefiltert): häufigste Variante"
    )


class AlignmentStepModel(BaseModel):
    kind: Literal["match", "missing", "extra", "repeated", "swapped"]
    activity: str


class DeviationsModel(BaseModel):
    missing: list[str]
    extra: list[str]
    repeated: list[str]
    swapped: list[str]


class VariantComparisonModel(BaseModel):
    variant: VariantModel
    similarity: float
    is_reference: bool
    steps: list[AlignmentStepModel]
    deviations: DeviationsModel


class ConformanceResponse(BaseModel):
    reference: VariantModel | None
    comparisons: list[VariantComparisonModel]
    total_cases: int
    conforming_cases: int
    mean_similarity: float
