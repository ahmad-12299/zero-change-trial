import uuid

from fastapi import APIRouter, Depends

from app.deps import DbDep, StorageDep, require_worker
from app.models import AssetKind, JobStatus
from app.schemas.garment import JobCompleteIn, JobFailIn, JobOut, JobStartOut
from app.services import job_service

router = APIRouter(prefix="/internal", tags=["internal"], dependencies=[Depends(require_worker)])


@router.post("/jobs/{job_id}/start", response_model=JobStartOut)
def start_job(job_id: uuid.UUID, db: DbDep) -> JobStartOut:
    """The worker calls this after popping the id from the queue; returns what to process."""
    job = job_service.start_job(db, job_id)
    photos = {a.kind: a.storage_path for a in job.garment.assets if a.kind != AssetKind.GLB}
    return JobStartOut(
        job_id=job.id, garment_id=job.garment_id, category=job.garment.category, photos=photos
    )


@router.post("/jobs/{job_id}/complete", response_model=JobOut)
def complete_job(job_id: uuid.UUID, body: JobCompleteIn, db: DbDep, storage: StorageDep) -> object:
    return job_service.complete_job(db, storage, job_id, body.glb_path, body.result)


@router.post("/jobs/{job_id}/fail", response_model=JobOut)
def fail_job(job_id: uuid.UUID, body: JobFailIn, db: DbDep) -> object:
    job = job_service.fail_job(db, job_id, body.error_code, body.message)
    assert job.status == JobStatus.FAILED  # noqa: S101  (state-machine invariant)
    return job
