import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile

from app.core.errors import InvalidUploadError
from app.deps import DbDep, QueueDep, SettingsDep, StorageDep, require_admin
from app.models import AssetKind, GarmentCategory
from app.schemas.garment import GarmentOut, GarmentPage, JobOut
from app.services import garment_service, job_service
from app.services.asset_service import ValidatedPhoto, read_limited, validate_photo

router = APIRouter(tags=["garments"], dependencies=[Depends(require_admin)])

_PHOTO_FIELDS = {
    AssetKind.PHOTO_FRONT: "front",
    AssetKind.PHOTO_BACK: "back",
    AssetKind.PHOTO_LEFT: "left",
    AssetKind.PHOTO_RIGHT: "right",
}
_REQUIRED = (AssetKind.PHOTO_FRONT, AssetKind.PHOTO_BACK)


@router.post("/garments", response_model=GarmentOut, status_code=201)
def upload_garment(
    response: Response,
    db: DbDep,
    queue: QueueDep,
    storage: StorageDep,
    settings: SettingsDep,
    name: Annotated[str, Form(min_length=1, max_length=120)],
    category: Annotated[GarmentCategory, Form()],
    front: Annotated[UploadFile, File()],
    back: Annotated[UploadFile, File()],
    left: Annotated[UploadFile | None, File()] = None,
    right: Annotated[UploadFile | None, File()] = None,
) -> object:
    """Upload front/back (required) and left/right (optional) photos and start processing."""
    uploads = {
        AssetKind.PHOTO_FRONT: front,
        AssetKind.PHOTO_BACK: back,
        AssetKind.PHOTO_LEFT: left,
        AssetKind.PHOTO_RIGHT: right,
    }
    photos: dict[AssetKind, ValidatedPhoto] = {}
    for kind, upload in uploads.items():
        label = _PHOTO_FIELDS[kind]
        if upload is None or not upload.filename:
            if kind in _REQUIRED:
                raise InvalidUploadError("PHOTO_MISSING", f"The {label} photo is required")
            continue
        data = read_limited(upload.file, settings.photo_max_bytes, label)
        photos[kind] = validate_photo(
            data,
            label,
            min_side_px=settings.photo_min_side_px,
            max_pixels=settings.photo_max_pixels,
        )

    garment = garment_service.create_garment(
        db, storage, queue, name=name, category=category, photos=photos
    )
    response.headers["Location"] = f"/api/v1/garments/{garment.id}"
    return garment


@router.get("/garments", response_model=GarmentPage)
def list_garments(
    db: DbDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> object:
    items, total = garment_service.list_garments(db, limit=limit, offset=offset)
    return {"items": items, "total": total, "limit": limit, "offset": offset}


@router.get("/garments/{garment_id}", response_model=GarmentOut)
def get_garment(garment_id: uuid.UUID, db: DbDep) -> object:
    return garment_service.get_garment(db, garment_id)


@router.get("/jobs/{job_id}", response_model=JobOut)
def get_job(job_id: uuid.UUID, db: DbDep) -> object:
    return job_service.get_job(db, job_id)
