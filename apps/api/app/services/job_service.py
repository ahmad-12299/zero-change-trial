import uuid
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.core.errors import AppError, ConflictError, NotFoundError
from app.models import (
    AssetKind,
    GarmentAsset,
    GarmentStatus,
    Job,
    JobErrorCode,
    JobStatus,
)
from app.schemas.garment import GarmentResult
from app.services.storage import Storage, is_safe_relative_path


def _now() -> datetime:
    return datetime.now(UTC)


def get_job(db: Session, job_id: uuid.UUID) -> Job:
    job = db.get(Job, job_id)
    if job is None:
        raise NotFoundError("Job")
    return job


def _require_status(job: Job, expected: JobStatus) -> None:
    if job.status != expected:
        raise ConflictError(
            "INVALID_JOB_STATE",
            f"Job is {job.status.value}; this action needs a {expected.value} job",
        )


def start_job(db: Session, job_id: uuid.UUID) -> Job:
    """QUEUED -> RUNNING. Called by the worker right after it pops the job from the queue."""
    job = get_job(db, job_id)
    _require_status(job, JobStatus.QUEUED)
    job.status = JobStatus.RUNNING
    job.attempts += 1
    job.started_at = _now()
    job.garment.status = GarmentStatus.PROCESSING
    db.commit()
    return job


def complete_job(
    db: Session, storage: Storage, job_id: uuid.UUID, glb_path: str, result: GarmentResult
) -> Job:
    """RUNNING -> SUCCEEDED. The worker has already written the GLB to the shared volume."""
    job = get_job(db, job_id)
    _require_status(job, JobStatus.RUNNING)
    garment = job.garment

    if (
        not is_safe_relative_path(glb_path)
        or not glb_path.startswith(f"{garment.id}/")
        or not glb_path.endswith(".glb")
    ):
        raise AppError("INVALID_GLB_PATH", "glb_path must be '<garment_id>/<name>.glb'")
    if not storage.exists(glb_path):
        raise AppError("GLB_NOT_FOUND", "The GLB file is not on the shared volume")

    size, sha256 = storage.describe(glb_path)
    existing = next((a for a in garment.assets if a.kind == AssetKind.GLB), None)
    if existing is not None:
        garment.assets.remove(existing)
        db.flush()
    garment.assets.append(
        GarmentAsset(
            kind=AssetKind.GLB,
            storage_path=glb_path,
            content_type="model/gltf-binary",
            size_bytes=size,
            sha256=sha256,
        )
    )
    job.status = JobStatus.SUCCEEDED
    job.result = result.model_dump(mode="json")
    job.finished_at = _now()
    garment.status = GarmentStatus.READY_FOR_REVIEW
    db.commit()
    return job


def fail_job(db: Session, job_id: uuid.UUID, code: JobErrorCode, message: str) -> Job:
    """QUEUED or RUNNING -> FAILED."""
    job = get_job(db, job_id)
    if job.status not in (JobStatus.QUEUED, JobStatus.RUNNING):
        raise ConflictError("INVALID_JOB_STATE", f"Job is already {job.status.value}")
    mark_failed(job, code, message)
    db.commit()
    return job


def mark_failed(job: Job, code: JobErrorCode, message: str) -> None:
    job.status = JobStatus.FAILED
    job.error_code = code
    job.error_message = message[:500]
    job.finished_at = _now()
    job.garment.status = GarmentStatus.FAILED
