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

```
zero-change-trial
├─ .editorconfig
├─ .pre-commit-config.yaml
├─ apps
│  ├─ api
│  │  ├─ .dockerignore
│  │  ├─ alembic
│  │  │  └─ versions
│  │  ├─ app
│  │  │  ├─ core
│  │  │  │  ├─ config.py
│  │  │  │  ├─ logging.py
│  │  │  │  ├─ security.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ db
│  │  │  │  ├─ base.py
│  │  │  │  ├─ session.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ deps.py
│  │  │  ├─ main.py
│  │  │  ├─ models
│  │  │  │  └─ __init__.py
│  │  │  ├─ repositories
│  │  │  │  └─ __init__.py
│  │  │  ├─ routers
│  │  │  │  ├─ admin.py
│  │  │  │  ├─ assets.py
│  │  │  │  ├─ auth.py
│  │  │  │  ├─ garments.py
│  │  │  │  ├─ health.py
│  │  │  │  ├─ outfits.py
│  │  │  │  └─ __init__.py
│  │  │  ├─ schemas
│  │  │  │  └─ __init__.py
│  │  │  ├─ services
│  │  │  │  ├─ asset_service.py
│  │  │  │  ├─ garment_service.py
│  │  │  │  ├─ job_service.py
│  │  │  │  ├─ outfit_service.py
│  │  │  │  └─ __init__.py
│  │  │  └─ __init__.py
│  │  ├─ Dockerfile
│  │  ├─ pyproject.toml
│  │  └─ tests
│  │     ├─ integration
│  │     ├─ test_health.py
│  │     └─ unit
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
│     ├─ e2e
│     ├─ index.html
│     ├─ package.json
│     ├─ public
│     │  └─ models
│     ├─ src
│     │  ├─ app
│     │  │  ├─ providers.tsx
│     │  │  ├─ router.tsx
│     │  │  └─ store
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
│     │  │     │  ├─ frame-pipeline.ts
│     │  │     │  ├─ garment-fitting.ts
│     │  │     │  ├─ garment-loader.ts
│     │  │     │  ├─ material-manager.ts
│     │  │     │  ├─ occlusion.ts
│     │  │     │  ├─ perf-metrics.ts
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
│     │  │     │  ├─ compositor.test.ts
│     │  │     │  ├─ garment-fitting.test.ts
│     │  │     │  └─ pose-tracker.test.ts
│     │  │     └─ workers
│     │  │        ├─ pose.worker.ts
│     │  │        └─ segmentation.worker.ts
│     │  ├─ main.tsx
│     │  ├─ shared
│     │  │  ├─ api
│     │  │  ├─ config
│     │  │  ├─ ui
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
│  ├─ licenses
│  │  └─ THIRD_PARTY_NOTICES.md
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
├─ pnpm-workspace.yaml
├─ README.md
└─ SECURITY.md

```