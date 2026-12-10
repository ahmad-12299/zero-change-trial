# zct-api

FastAPI + SQLAlchemy 2 + PostgreSQL + Redis. Pipeline contract: `docs/architecture/garment-pipeline.md`.

## Run with Docker (from the repo root)
    docker compose -f infra/docker-compose.yml --env-file .env up --build db redis api
API: http://localhost:8000/docs (use "Authorize" with `ADMIN_API_TOKEN`). Migrations run on start.

## Run tests
    cd apps/api
    pip install -e ".[dev]"
    ruff check . && ruff format --check . && mypy app && pytest
Tests use in-memory SQLite. To test on PostgreSQL: set `TEST_DATABASE_URL` (the schema is dropped and recreated).

## Migrations
    alembic revision --autogenerate -m "describe change"   # review the generated file!
    alembic upgrade head
    alembic check                                           # fails if models and migrations drifted

## Endpoints (`/api/v1`)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | /health, /health/ready | none | liveness / DB + queue readiness |
| POST | /garments | admin | upload photos, start a job |
| GET | /garments, /garments/{id}, /jobs/{id} | admin | read |
| POST | /internal/jobs/{id}/start, /complete, /fail | worker | worker callbacks |

## Known gaps
No user accounts/RBAC yet (interim bearer tokens), no rate limiting, no automatic job retry,
no asset download endpoint, request body size must also be capped at the reverse proxy.
