"""Beschreibung der Filter. Dient zugleich als API-Vertrag (Unterscheidung über das Feld `type`)."""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal, Union

from pydantic import BaseModel, Field, model_validator


class TimeframeFilter(BaseModel):
    """Fälle im Zeitraum: vollständig enthalten, darin begonnen, darin beendet oder überschneidend."""

    type: Literal["timeframe"] = "timeframe"
    start: datetime
    end: datetime
    mode: Literal["contained", "started", "completed", "intersecting"] = "contained"

    @model_validator(mode="after")
    def _check(self) -> TimeframeFilter:
        if self.start > self.end:
            raise ValueError("Der Beginn des Zeitraums liegt nach dem Ende.")
        return self


class VariantFilter(BaseModel):
    """Nur die häufigsten N Varianten oder ausgewählte Varianten (per Varianten-ID)."""

    type: Literal["variants"] = "variants"
    top_n: int | None = Field(default=None, ge=1)
    variant_ids: list[str] | None = None

    @model_validator(mode="after")
    def _check(self) -> VariantFilter:
        if (self.top_n is None) == (self.variant_ids is None):
            raise ValueError("Bitte entweder die Anzahl der Varianten oder ausgewählte Varianten angeben.")
        return self


class ActivityFilter(BaseModel):
    """Fälle mit/ohne bestimmte Aktivitäten behalten oder die Ereignisse dieser Aktivitäten ausblenden."""

    type: Literal["activities"] = "activities"
    activities: list[str] = Field(min_length=1)
    mode: Literal["contains_any", "contains_none", "remove_events"] = "contains_any"


class EndpointFilter(BaseModel):
    """Nur Fälle, die mit einer der Aktivitäten beginnen bzw. enden. Leere Liste = keine Einschränkung."""

    type: Literal["endpoints"] = "endpoints"
    start_activities: list[str] = []
    end_activities: list[str] = []

    @model_validator(mode="after")
    def _check(self) -> EndpointFilter:
        if not self.start_activities and not self.end_activities:
            raise ValueError("Bitte mindestens eine Start- oder Endaktivität wählen.")
        return self


class CaseDurationFilter(BaseModel):
    """Nur Fälle mit einer Durchlaufzeit (erstes bis letztes Ereignis) im angegebenen Bereich."""

    type: Literal["case_duration"] = "case_duration"
    min_seconds: float | None = Field(default=None, ge=0)
    max_seconds: float | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def _check(self) -> CaseDurationFilter:
        if self.min_seconds is None and self.max_seconds is None:
            raise ValueError("Bitte eine minimale oder maximale Falldauer angeben.")
        if self.min_seconds is not None and self.max_seconds is not None and self.min_seconds > self.max_seconds:
            raise ValueError("Die minimale Falldauer ist größer als die maximale.")
        return self


class AttributeFilter(BaseModel):
    """Filter auf ein Ereignis- oder Fallattribut: Textwerte auswählen oder Zahlenbereich angeben."""

    type: Literal["attribute"] = "attribute"
    attribute: str
    level: Literal["event", "case"]
    values: list[str] | None = None
    min: float | None = None
    max: float | None = None
    # Nur für Ereignisattribute: ganze Fälle behalten oder nur die passenden Ereignisse
    scope: Literal["cases", "events"] = "cases"

    @model_validator(mode="after")
    def _check(self) -> AttributeFilter:
        has_values = bool(self.values)
        has_range = self.min is not None or self.max is not None
        if has_values == has_range:
            raise ValueError("Bitte entweder Werte auswählen oder einen Zahlenbereich angeben.")
        return self


FilterSpec = Annotated[
    Union[TimeframeFilter, VariantFilter, ActivityFilter, EndpointFilter, CaseDurationFilter, AttributeFilter],
    Field(discriminator="type"),
]
