# Zero Change Trial
AR virtual try-on for Eastern wear (ladies + gents: kameez, shalwar, dupatta).

| App | Stack |
|---|---|
| apps/web | React, Vite, TypeScript, three.js, MediaPipe (browser) |
| apps/api | FastAPI, SQLAlchemy 2.0, PostgreSQL 16, Alembic |
| apps/blender-worker | Headless Blender job consumer (Redis queue) |

## Quick start (pnpm 9, Docker)
    cp .env.example .env
    make up        # postgres, redis, api, worker, web
    make test      # api + web tests
Camera frames NEVER leave the browser (NFR-03).

More: [web](apps/web/README.md) | [api](apps/api/README.md) | [roadmap](docs/roadmap.md) | [workflow](docs/DEVELOPMENT_WORKFLOW.md) | [garment pipeline](docs/architecture/garment-pipeline.md)

```
zero-change-trial
├─ .editorconfig
├─ .env.example
├─ .github
│  ├─ pull_request_template.md
│  └─ workflows
│     ├─ ci.yml
│     └─ deploy.yml
├─ .gitignore
├─ .pre-commit-config.yaml
├─ apps
│  ├─ api
│  │  ├─ .dockerignore
│  │  ├─ alembic
│  │  │  ├─ env.py
│  │  │  ├─ script.py.mako
│  │  │  └─ versions
│  │  │     └─ 0001_initial_schema.py
│  │  ├─ alembic.ini
│  │  ├─ app
│  │  │  ├─ core
│  │  │  │  ├─ config.py
│  │  │  │  ├─ errors.py
│  │  │  │  ├─ logging.py
│  │  │  │  ├─ security.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ db
│  │  │  │  ├─ base.py
│  │  │  │  ├─ session.py
│  │  │  │  ├─ types.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ deps.py
│  │  │  ├─ main.py
│  │  │  ├─ models
│  │  │  │  ├─ garment.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ repositories
│  │  │  │  └─ __init__.py
│  │  │  ├─ routers
│  │  │  │  ├─ admin.py
│  │  │  │  ├─ assets.py
│  │  │  │  ├─ auth.py
│  │  │  │  ├─ garments.py
│  │  │  │  ├─ health.py
│  │  │  │  ├─ internal.py
│  │  │  │  ├─ outfits.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ schemas
│  │  │  │  ├─ garment.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ services
│  │  │  │  ├─ asset_service.py
│  │  │  │  ├─ garment_service.py
│  │  │  │  ├─ job_queue.py
│  │  │  │  ├─ job_service.py
│  │  │  │  ├─ outfit_service.py
│  │  │  │  ├─ storage.py
│  │  │  │  └─ __init__.py
│  │  │  └─ __init__.py
│  │  ├─ Dockerfile
│  │  ├─ pyproject.toml
│  │  ├─ README.md
│  │  └─ tests
│  │     ├─ conftest.py
│  │     ├─ integration
│  │     │  ├─ test_garment_api.py
│  │     │  ├─ test_health_and_migrations.py
│  │     │  ├─ test_worker_flow.py
│  │     │  └─ __init__.py
│  │     ├─ test_health.py
│  │     ├─ unit
│  │     │  ├─ test_asset_service.py
│  │     │  ├─ test_config_and_schemas.py
│  │     │  ├─ test_storage.py
│  │     │  └─ __init__.py
│  │     └─ __init__.py
│  ├─ blender-worker
│  │  ├─ .dockerignore
│  │  ├─ blender_scripts
│  │  │  ├─ export_glb.py
│  │  │  ├─ import_garment.py
│  │  │  ├─ rig_garment.py
│  │  │  └─ validate_asset.py
│  │  ├─ Dockerfile
│  │  ├─ pyproject.toml
│  │  ├─ templates
│  │  │  ├─ gents
│  │  │  │  ├─ kameez
│  │  │  │  ├─ shalwar
│  │  │  │  └─ waistcoat
│  │  │  └─ ladies
│  │  │     ├─ dupatta
│  │  │     ├─ kameez
│  │  │     └─ shalwar
│  │  ├─ tests
│  │  └─ worker.py
│  └─ web
│     ├─ .gitignore
│     ├─ e2e
│     ├─ eslint.config.js
│     ├─ index.html
│     ├─ package.json
│     ├─ public
│     │  └─ models
│     ├─ README.md
│     ├─ scripts
│     │  └─ setup-assets.mjs
│     ├─ src
│     │  ├─ app
│     │  │  ├─ providers.tsx
│     │  │  ├─ router.tsx
│     │  │  ├─ store
│     │  │  └─ styles.css
│     │  ├─ features
│     │  │  ├─ admin
│     │  │  │  ├─ components
│     │  │  │  ├─ hooks
│     │  │  │  └─ services
│     │  │  ├─ auth
│     │  │  ├─ catalogue
│     │  │  │  ├─ components
│     │  │  │  ├─ hooks
│     │  │  │  └─ services
│     │  │  ├─ outfit
│     │  │  │  ├─ components
│     │  │  │  ├─ hooks
│     │  │  │  └─ services
│     │  │  └─ tryon
│     │  │     ├─ components
│     │  │     │  ├─ CameraView.tsx
│     │  │     │  ├─ LoadingOverlay.tsx
│     │  │     │  ├─ TryOnCanvas.tsx
│     │  │     │  └─ TryOnControls.tsx
│     │  │     ├─ engine
│     │  │     │  ├─ calibration.ts
│     │  │     │  ├─ camera-manager.ts
│     │  │     │  ├─ compositor.ts
│     │  │     │  ├─ config.ts
│     │  │     │  ├─ frame-pipeline.ts
│     │  │     │  ├─ garment-fitting.ts
│     │  │     │  ├─ garment-loader.ts
│     │  │     │  ├─ material-manager.ts
│     │  │     │  ├─ occlusion.ts
│     │  │     │  ├─ perf-metrics.ts
│     │  │     │  ├─ pose-detector.ts
│     │  │     │  ├─ pose-frame.ts
│     │  │     │  ├─ pose-quality.ts
│     │  │     │  ├─ pose-tracker.ts
│     │  │     │  ├─ renderer.ts
│     │  │     │  ├─ segmentation.ts
│     │  │     │  ├─ skeleton-driver.ts
│     │  │     │  ├─ smoothing.ts
│     │  │     │  └─ types.ts
│     │  │     ├─ hooks
│     │  │     │  ├─ useCamera.ts
│     │  │     │  ├─ usePoseTracking.ts
│     │  │     │  └─ useTryOnEngine.ts
│     │  │     ├─ tests
│     │  │     │  ├─ camera-manager.test.ts
│     │  │     │  ├─ compositor.test.ts
│     │  │     │  ├─ fixtures.ts
│     │  │     │  ├─ frame-pipeline.test.ts
│     │  │     │  ├─ garment-fitting.test.ts
│     │  │     │  ├─ perf-metrics.test.ts
│     │  │     │  ├─ pose-quality.test.ts
│     │  │     │  ├─ pose-tracker.test.ts
│     │  │     │  ├─ skeleton-driver.test.ts
│     │  │     │  └─ smoothing.test.ts
│     │  │     ├─ TryOnPage.tsx
│     │  │     └─ workers
│     │  │        ├─ pose.worker.ts
│     │  │        └─ segmentation.worker.ts
│     │  ├─ main.tsx
│     │  ├─ shared
│     │  │  ├─ api
│     │  │  ├─ config
│     │  │  │  └─ env.ts
│     │  │  ├─ ui
│     │  │  │  └─ ErrorBoundary.tsx
│     │  │  └─ utils
│     │  └─ smoke.test.ts
│     ├─ tsconfig.json
│     └─ vite.config.ts
├─ docs
│  ├─ adr
│  │  ├─ 0001-plain-threejs-render-engine.md
│  │  └─ 0002-scope-eastern-gents-and-ladies.md
│  ├─ api
│  ├─ architecture
│  │  └─ garment-pipeline.md
│  ├─ DEVELOPMENT_WORKFLOW.md
│  ├─ licenses
│  │  └─ THIRD_PARTY_NOTICES.md
│  ├─ roadmap.md
│  ├─ srs
│  └─ testing
├─ infra
│  ├─ docker-compose.prod.yml
│  ├─ docker-compose.yml
│  ├─ nginx
│  └─ scripts
│     ├─ backup.sh
│     └─ restore.sh
├─ Makefile
├─ package.json
├─ packages
│  └─ api-types
│     ├─ package.json
│     └─ src
│        └─ index.ts
├─ pnpm-lock.yaml
├─ pnpm-workspace.yaml
├─ README.md
└─ SECURITY.md
```

Generated at runtime and not committed: `apps/web/public/mediapipe/` (copied WASM) and
`apps/web/public/models/*.task` (pose model), both created by `pnpm dev` / `pnpm assets`.