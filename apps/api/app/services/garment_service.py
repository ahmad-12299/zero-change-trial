import logging
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.errors import NotFoundError, QueueUnavailableError, ServiceUnavailableError
from app.models import (
    AssetKind,
    Garment,
    GarmentAsset,
    GarmentCategory,
    GarmentStatus,
    Job,
    JobErrorCode,
)
from app.services.asset_service import ValidatedPhoto
from app.services.job_queue import JobQueue
from app.services.job_service import mark_failed
from app.services.storage import Storage

logger = logging.getLogger(__name__)


def create_garment(
    db: Session,
    storage: Storage,
    queue: JobQueue,
    *,
    name: str,
    category: GarmentCategory,
    photos: dict[AssetKind, ValidatedPhoto],
) -> Garment:
    """Store photos, record the garment and enqueue one processing job.

    Order matters: files and rows are committed first, the queue push comes last, so a worker
    can never receive a job id that is not in the database yet.
    """
    garment = Garment(name=name.strip(), category=category, status=GarmentStatus.UPLOADED)
    db.add(garment)
    db.flush()
    garment_id = garment.id

    try:
        for kind, photo in photos.items():
            relative_path = f"{garment_id}/{kind.value}.{photo.extension}"
            storage.save(relative_path, photo.data)
            garment.assets.append(
                GarmentAsset(
                    kind=kind,
                    storage_path=relative_path,
                    content_type=photo.content_type,
                    size_bytes=len(photo.data),
                    sha256=photo.sha256,
                    width=photo.width,
                    height=photo.height,
                )
            )
        job = Job(garment=garment)
        db.add(job)
        db.commit()
    except Exception:
        db.rollback()
        storage.delete_tree(str(garment_id))
        raise

    try:
        queue.push(job.id)
    except QueueUnavailableError as exc:
        logger.error("Could not enqueue job %s: %s", job.id, exc)
        mark_failed(job, JobErrorCode.QUEUE_UNAVAILABLE, "The job queue is unavailable")
        db.commit()
        raise ServiceUnavailableError(
            "QUEUE_UNAVAILABLE", "Upload saved but processing could not be queued"
        ) from exc
    return garment


def get_garment(db: Session, garment_id: uuid.UUID) -> Garment:
    garment = db.execute(
        select(Garment)
        .where(Garment.id == garment_id)
        .options(selectinload(Garment.assets), selectinload(Garment.jobs))
    ).scalar_one_or_none()
    if garment is None:
        raise NotFoundError("Garment")
    return garment


def list_garments(db: Session, *, limit: int, offset: int) -> tuple[list[Garment], int]:
    total = db.execute(select(func.count()).select_from(Garment)).scalar_one()
    items = (
        db.execute(
            select(Garment)
            .options(selectinload(Garment.assets), selectinload(Garment.jobs))
            .order_by(Garment.created_at.desc(), Garment.id)
            .limit(limit)
            .offset(offset)
        )
        .scalars()
        .all()
    )
    return list(items), total
