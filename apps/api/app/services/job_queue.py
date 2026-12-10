import uuid
from typing import Protocol

import redis

from app.core.errors import QueueUnavailableError

QUEUE_KEY = "zct:jobs"


class JobQueue(Protocol):
    def push(self, job_id: uuid.UUID) -> None: ...
    def ping(self) -> bool: ...


class RedisJobQueue:
    """Producer side. The worker consumes with BRPOP on the same key (FIFO)."""

    def __init__(self, url: str) -> None:
        self._client = redis.Redis.from_url(
            url, socket_connect_timeout=2, socket_timeout=2, decode_responses=True
        )

    def push(self, job_id: uuid.UUID) -> None:
        try:
            self._client.lpush(QUEUE_KEY, str(job_id))
        except redis.RedisError as exc:
            raise QueueUnavailableError(str(exc)) from exc

    def ping(self) -> bool:
        try:
            return bool(self._client.ping())
        except redis.RedisError:
            return False
