from fastapi import APIRouter
from sqlalchemy import text

from app.core.errors import ServiceUnavailableError
from app.deps import DbDep, QueueDep

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, str]:
    """Liveness: the process is up."""
    return {"status": "ok"}


@router.get("/health/ready")
def ready(db: DbDep, queue: QueueDep) -> dict[str, str]:
    """Readiness: the database and the queue answer."""
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise ServiceUnavailableError("DB_UNAVAILABLE", "Database is not reachable") from exc
    if not queue.ping():
        raise ServiceUnavailableError("QUEUE_UNAVAILABLE", "Queue is not reachable")
    return {"status": "ready"}
