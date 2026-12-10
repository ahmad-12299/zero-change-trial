from pathlib import Path

from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect

import app.models  # noqa: F401
from alembic import command
from app.db.base import Base
from tests.conftest import FakeQueue


def test_liveness_and_readiness(client: TestClient, queue: FakeQueue) -> None:
    assert client.get("/api/v1/health").json() == {"status": "ok"}
    assert client.get("/api/v1/health/ready").json() == {"status": "ready"}
    queue.down = True
    response = client.get("/api/v1/health/ready")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "QUEUE_UNAVAILABLE"


def _config(url: str) -> Config:
    cfg = Config(str(Path(__file__).parents[2] / "alembic.ini"))
    cfg.set_main_option("script_location", str(Path(__file__).parents[2] / "alembic"))
    cfg.set_main_option("sqlalchemy.url", url)
    return cfg


def test_migrations_match_the_models_and_downgrade_cleanly(tmp_path: Path) -> None:
    url = f"sqlite:///{tmp_path / 'migrated.db'}"
    command.upgrade(_config(url), "head")
    engine = create_engine(url)
    try:
        assert {"garments", "garment_assets", "jobs"} <= set(inspect(engine).get_table_names())
        with engine.connect() as connection:
            diff = compare_metadata(MigrationContext.configure(connection), Base.metadata)
        assert diff == [], f"models and migrations drifted apart: {diff}"
    finally:
        engine.dispose()
    command.downgrade(_config(url), "base")
    check = create_engine(url)
    try:
        assert set(inspect(check).get_table_names()) <= {"alembic_version"}
    finally:
        check.dispose()


def test_migration_history_has_a_single_head() -> None:
    heads = ScriptDirectory.from_config(_config("sqlite://")).get_heads()
    assert len(heads) == 1, f"parallel migrations must be merged: {heads}"
