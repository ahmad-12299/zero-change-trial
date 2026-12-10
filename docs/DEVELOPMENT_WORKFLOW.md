# Development workflow (till project submission)

Read this once, then follow it. Dates match `docs/roadmap.md` (feature freeze: 8 Feb 2027, demo: early March).

## 1. Roles
| Role | Owns |
|---|---|
| Frontend | `apps/web`: pose engine, catalogue UI, Live AR, calibration |
| Backend | `apps/api`: API, database, auth, catalogue endpoints, deployment config |
| Blender / worker | `apps/blender-worker`: suit building, GLB export, sheet reader (stretch) |

Everyone may review everyone's PR. The owner of an area has the final say on its design.

## 2. Git rules
- **Never commit to `main`.** `main` always passes CI and is always demo-able.
- One branch per task, short-lived (target: merged within 3 days): `feature/<topic>`, `fix/<topic>`, `docs/<topic>`.
- Commits follow Conventional Commits: `feat(api): ...`, `fix(web): ...`, `test(api): ...`, `docs: ...`, `ci: ...`, `chore: ...`.
- Start work: `git checkout main && git pull origin main && git checkout -b feature/<topic>`.
- Before opening a PR: `git pull --rebase origin main`, then run the checks in section 5.
- Every PR needs **one approval from someone else and a green CI**. The author merges with **Squash and merge**, then deletes the branch.
- Do not force-push a branch someone else is also working on.
- GitHub setup (repo admin): Settings, Branches, rule for `main`: require a pull request, require status checks `api` and `web`, block force pushes. (Private repos on the free plan may not offer this; then the rule is a team agreement.)

## 3. Planning and tracking
- Every task is a GitHub Issue with: goal, acceptance criteria, owner, phase label (`phase-1` to `phase-4`), priority (`must`, `should`, `could`).
- One GitHub Project board: Backlog, In progress, In review, Done. Move your own cards.
- Weekly 30-minute sync (same day each week): demo what merged, re-plan the next 7 days, raise blockers.
- Short async update in the group chat on days you worked: done, next, blocked.
- Scope changes after 8 Feb need agreement from all three owners.

## 4. Backlog by phase
| Phase | Backend | Frontend | Blender / worker |
|---|---|---|---|
| 1 (to 21 Dec) | Merge API foundation; Docker verified; tunnel + deploy notes for the server PC | Merge pose engine; demo-PC benchmark | Export one rigged suit GLB + bone names (14 Dec) |
| 2 (21 Dec to 18 Jan) | Public catalogue API (published suits only), publish/unpublish, GLB + thumbnail download, admin login (JWT) | Catalogue + suit pages, Live AR button, calibration, garment loader | Worker loop: pop job, call `start`/`complete`/`fail`; 3 suits exported |
| 3 (18 Jan to 8 Feb) | Rate limiting, CORS/headers hardening, backups, internal routes closed to the internet, structured logs | Sleeves follow arms, shalwar, offline demo mode, error states | 5 suits, naming/bone conventions frozen |
| 4 (8 Feb to 1 Mar) | Bug fixes only, load check, deploy rehearsal | Bug fixes only, demo-PC tuning | Bug fixes only |

Stretch (only if ahead of schedule): sheet-reader port (see `docs/architecture/garment-pipeline.md`).

## 5. Definition of done (SQA)
A task is done when all of these are true:
- Behaviour matches the acceptance criteria and was checked manually once.
- Automated tests cover it: unit tests for logic, API tests for endpoints, a regression test for every fixed bug.
- Checks pass locally:
  - API: `cd apps/api && ruff check . && ruff format --check . && mypy app && pytest`
  - Web: `cd apps/web && pnpm typecheck && pnpm lint && pnpm test`
- CI is green. API coverage must stay at or above 85% (CI enforces it).
- Security: no secrets in Git, all input validated, new endpoints have auth, errors do not leak internals.
- Docs updated if setup or behaviour changed.

## 6. Database changes (Alembic)
- Change models, then `alembic revision --autogenerate -m "short description"`, then **read the generated file** and fix it by hand if needed.
- One migration per PR. Never edit a migration that is already on `main`; add a new one.
- Two people adding migrations in parallel creates two heads and a failing test. The second PR rebases on `main`, deletes its migration, and regenerates it.
- Always check: `alembic upgrade head && alembic check && alembic downgrade base`.

## 7. Environments and secrets
- `.env` stays on your machine. `.env.example` lists every variable (names only, safe placeholders).
- Each developer has their own local database. Share schema through migrations and test data through scripts, never through database dumps in Git.
- The server PC has its own `.env` with its own strong tokens. Never reuse them locally.
- Do not commit model files, `.blend` files or GLBs larger than a few MB. Put them in shared storage (Drive) and document the link in the PR.

## 8. Code review checklist
Is it correct and tested? Is it simple? Are errors handled? Is anything secret or unsafe? Is it named and placed where the project's structure expects it? Review within 24 hours; small PRs (under about 400 changed lines) are reviewed faster.

## 9. Releases and the demo
- Tag the end of each phase: `v0.1-phase1`, `v0.2-phase2`, ... Show the university from the tagged build.
- The demo build runs from a tag, never from a feature branch.
- Demo checklist (run on the real demo PC two days before): camera permission, HTTPS link works, offline demo mode works with the server switched off, 24+ fps, three suits load, calibration succeeds.
- Hotfix after a tag: branch from the tag, fix, PR to `main`, new tag.
