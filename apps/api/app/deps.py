import hmac
from collections.abc import Callable
from functools import lru_cache
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import ServiceUnavailableError
from app.db.session import get_db
from app.services.job_queue import JobQueue, RedisJobQueue
from app.services.storage import LocalStorage, Storage

SettingsDep = Annotated[Settings, Depends(get_settings)]
DbDep = Annotated[Session, Depends(get_db)]


@lru_cache
def _redis_queue(url: str) -> RedisJobQueue:
    return RedisJobQueue(url)


@lru_cache
def _local_storage(root: str) -> LocalStorage:
    return LocalStorage(root)


def get_queue(settings: SettingsDep) -> JobQueue:
    return _redis_queue(settings.redis_url)


def get_storage(settings: SettingsDep) -> Storage:
    return _local_storage(settings.garment_storage_dir)


QueueDep = Annotated[JobQueue, Depends(get_queue)]
StorageDep = Annotated[Storage, Depends(get_storage)]


def _bearer_guard(token_attr: str, scheme_name: str) -> Callable[..., None]:
    """Fail closed: an unconfigured token disables the endpoint instead of leaving it open."""
    # Declaring a real security scheme makes the "Authorize" button appear in /docs.
    bearer = HTTPBearer(auto_error=False, scheme_name=scheme_name)

    def guard(
        settings: SettingsDep,
        credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)] = None,
    ) -> None:
        expected: str | None = getattr(settings, token_attr)
        if expected is None:
            raise ServiceUnavailableError(
                "AUTH_NOT_CONFIGURED", f"{token_attr.upper()} is not configured on the server"
            )
        presented = credentials.credentials if credentials else ""
        if not hmac.compare_digest(presented.encode(), expected.encode()):
            raise HTTPException(
                status_code=401,
                detail="Invalid or missing bearer token",
                headers={"WWW-Authenticate": "Bearer"},
            )

    return guard


require_admin = _bearer_guard("admin_api_token", "AdminToken")
require_worker = _bearer_guard("worker_api_token", "WorkerToken")
