import uuid
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, PositiveFloat, model_validator

from app.models import (
    AssetKind,
    GarmentCategory,
    GarmentStatus,
    JobErrorCode,
    JobStatus,
)

Confidence = Annotated[float, Field(ge=0.0, le=1.0)]


class AssetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    kind: AssetKind
    content_type: str
    size_bytes: int
    sha256: str
    width: int | None
    height: int | None


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    garment_id: uuid.UUID
    status: JobStatus
    attempts: int
    error_code: JobErrorCode | None
    error_message: str | None
    result: dict[str, object] | None
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


class GarmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    category: GarmentCategory
    status: GarmentStatus
    created_at: datetime
    updated_at: datetime
    assets: list[AssetOut]
    latest_job: JobOut | None


class GarmentPage(BaseModel):
    items: list[GarmentOut]
    total: int
    limit: int
    offset: int


class GarmentResult(BaseModel):
    """What the Blender worker reports for a finished garment (draft contract v0.1)."""

    measurements_cm: dict[str, PositiveFloat]
    confidence: dict[str, Confidence]
    overall_confidence: Confidence
    lowest_confidence_region: str | None = None
    warnings: list[Annotated[str, Field(max_length=200)]] = Field(
        default_factory=list, max_length=50
    )

    @model_validator(mode="after")
    def _lowest_region_is_known(self) -> "GarmentResult":
        if self.lowest_confidence_region and self.lowest_confidence_region not in self.confidence:
            msg = "lowest_confidence_region must be one of the keys in confidence"
            raise ValueError(msg)
        return self


class JobStartOut(BaseModel):
    job_id: uuid.UUID
    garment_id: uuid.UUID
    category: GarmentCategory
    photos: dict[AssetKind, str]


class JobCompleteIn(BaseModel):
    glb_path: Annotated[str, Field(max_length=255)]
    result: GarmentResult


class JobFailIn(BaseModel):
    error_code: JobErrorCode
    message: Annotated[str, Field(min_length=1, max_length=500)]
