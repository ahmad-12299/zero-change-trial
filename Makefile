.PHONY: up down test lint
up:
	docker compose -f infra/docker-compose.yml --env-file .env up --build
down:
	docker compose -f infra/docker-compose.yml down
test:
	cd apps/api && pytest -q
	pnpm --filter zct-web test
lint:
	cd apps/api && ruff check . && ruff format --check .
	pnpm --filter zct-web lint
