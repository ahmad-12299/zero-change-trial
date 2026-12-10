import uuid
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import JSON, Enum, ForeignKey, Index, Integer, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.types import UTCDateTime


def _now() -> datetime:
    return datetime.now(UTC)


def _enum(cls: type[StrEnum], length: int = 32) -> Enum:
    # VARCHAR + app-level validation: avoids painful native PostgreSQL ENUM migrations.
    return Enum(
        cls,
        native_enum=False,
        length=length,
        values_callable=lambda e: [m.value for m in e],
        validate_strings=True,
    )


class GarmentCategory(StrEnum):
    FEMALE_KAMEEZ = "female_kameez"
    FEMALE_SHALWAR = "female_shalwar"
    FEMALE_DUPATTA = "female_dupatta"
    MALE_KAMEEZ = "male_kameez"
    MALE_SHALWAR = "male_shalwar"


class GarmentStatus(StrEnum):
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    READY_FOR_REVIEW = "ready_for_review"
    PUBLISHED = "published"
    FAILED = "failed"


class AssetKind(StrEnum):
    PHOTO_FRONT = "photo_front"
    PHOTO_BACK = "photo_back"
    PHOTO_LEFT = "photo_left"
    PHOTO_RIGHT = "photo_right"
    GLB = "glb"


class JobStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"


class JobErrorCode(StrEnum):
    """Proposed error vocabulary; the Blender-worker contract must confirm or extend it."""

    BACKGROUND_UNCLEAR = "background_unclear"
    GARMENT_NOT_FULLY_VISIBLE = "garment_not_fully_visible"
    PHOTO_TOO_SMALL = "photo_too_small"
    TEMPLATE_MISSING = "template_missing"
    TIMEOUT = "timeout"
    QUEUE_UNAVAILABLE = "queue_unavailable"
    INTERNAL = "internal"


class Garment(Base):
    __tablename__ = "garments"
    __table_args__ = (Index("ix_garments_created_at", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(120))
    category: Mapped[GarmentCategory] = mapped_column(_enum(GarmentCategory))
    status: Mapped[GarmentStatus] = mapped_column(
        _enum(GarmentStatus), default=GarmentStatus.UPLOADED
    )
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now, onupdate=_now)

    assets: Mapped[list["GarmentAsset"]] = relationship(
        back_populates="garment", cascade="all, delete-orphan", order_by="GarmentAsset.kind"
    )
    jobs: Mapped[list["Job"]] = relationship(
        back_populates="garment",
        cascade="all, delete-orphan",
        order_by="Job.created_at.desc()",
    )

    @property
    def latest_job(self) -> "Job | None":
        return self.jobs[0] if self.jobs else None


class GarmentAsset(Base):
    __tablename__ = "garment_assets"
    __table_args__ = (
        UniqueConstraint("garment_id", "kind", name="uq_garment_assets_garment_kind"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    garment_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("garments.id", ondelete="CASCADE"), index=True
    )
    kind: Mapped[AssetKind] = mapped_column(_enum(AssetKind))
    storage_path: Mapped[str] = mapped_column(String(255))
    content_type: Mapped[str] = mapped_column(String(64))
    size_bytes: Mapped[int] = mapped_column(Integer)
    sha256: Mapped[str] = mapped_column(String(64))
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now)

    garment: Mapped[Garment] = relationship(back_populates="assets")


class Job(Base):
    __tablename__ = "jobs"
    __table_args__ = (Index("ix_jobs_status", "status"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    garment_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("garments.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[JobStatus] = mapped_column(_enum(JobStatus), default=JobStatus.QUEUED)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    error_code: Mapped[JobErrorCode | None] = mapped_column(_enum(JobErrorCode), nullable=True)
    error_message: Mapped[str | None] = mapped_column(String(500), nullable=True)
    result: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=_now)
    started_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)

    garment: Mapped[Garment] = relationship(back_populates="jobs")
