import io
import os
import tempfile
import uuid
from collections.abc import Iterator
from pathlib import Path

# Settings are read lazily, but `app.main` builds the app at import time: set env first.
os.environ.update(
    {
        "DATABASE_URL": "sqlite://",
        "REDIS_URL": "redis://localhost:6399/0",
        "JWT_SECRET": "test-jwt-secret-not-used-here",
        "GARMENT_STORAGE_DIR": tempfile.mkdtemp(prefix="zct-test-"),
        "ADMIN_API_TOKEN": "a" * 32,
        "WORKER_API_TOKEN": "w" * 32,
    }
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402
from sqlalchemy import Engine, create_engine, event  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.core.errors import QueueUnavailableError  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import get_db, make_session_factory  # noqa: E402
from app.deps import get_queue, get_storage  # noqa: E402
from app.main import app  # noqa: E402
from app.services.storage import LocalStorage  # noqa: E402

ADMIN = {"Authorization": f"Bearer {'a' * 32}"}
WORKER = {"Authorization": f"Bearer {'w' * 32}"}


class FakeQueue:
    def __init__(self) -> None:
        self.pushed: list[uuid.UUID] = []
        self.down = False

    def push(self, job_id: uuid.UUID) -> None:
        if self.down:
            raise QueueUnavailableError("broker is down")
        self.pushed.append(job_id)

    def ping(self) -> bool:
        return not self.down


def image_bytes(width: int = 800, height: int = 1000, fmt: str = "JPEG") -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (width, height), (120, 40, 160)).save(buffer, format=fmt)
    return buffer.getvalue()


@pytest.fixture
def engine() -> Iterator[Engine]:
    """In-memory SQLite by default; set TEST_DATABASE_URL to run the suite on PostgreSQL."""
    url = os.environ.get("TEST_DATABASE_URL")
    if url:
        eng = create_engine(url)
        Base.metadata.drop_all(eng)
    else:
        eng = create_engine(
            "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
        )

        @event.listens_for(eng, "connect")
        def _fk(dbapi_connection, _record) -> None:  # type: ignore[no-untyped-def]
            dbapi_connection.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(eng)
    yield eng
    if url:
        Base.metadata.drop_all(eng)
    eng.dispose()


@pytest.fixture
def session_factory(engine: Engine) -> sessionmaker[Session]:
    return make_session_factory(engine)


@pytest.fixture
def db(session_factory: sessionmaker[Session]) -> Iterator[Session]:
    with session_factory() as session:
        yield session


@pytest.fixture
def queue() -> FakeQueue:
    return FakeQueue()


@pytest.fixture
def storage(tmp_path: Path) -> LocalStorage:
    return LocalStorage(tmp_path / "garments")


@pytest.fixture
def client(
    session_factory: sessionmaker[Session], queue: FakeQueue, storage: LocalStorage
) -> Iterator[TestClient]:
    def _db() -> Iterator[Session]:
        with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_queue] = lambda: queue
    app.dependency_overrides[get_storage] = lambda: storage
    yield TestClient(app)
    app.dependency_overrides.clear()
