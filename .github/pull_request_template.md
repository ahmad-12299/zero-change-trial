## What and why
<!-- One or two sentences. Link the issue: Closes #123 -->

## How to verify
<!-- Exact commands or clicks a reviewer can follow -->

## Checklist
- [ ] Branch is up to date with `main` and CI is green
- [ ] Tests added or updated for the change (bug fix = a test that failed before)
- [ ] `ruff`, `mypy` (api) / `pnpm lint` and `pnpm typecheck` (web) pass locally
- [ ] Database change? One new Alembic migration, `alembic check` clean, existing migrations untouched
- [ ] No secrets, `.env` files, models or large binaries committed
- [ ] Docs updated (`docs/`, README, `.env.example`) if behaviour or setup changed
