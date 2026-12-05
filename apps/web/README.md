# zct-web: try-on frontend

React 19 + Vite + TypeScript, Three.js overlay, MediaPipe Pose (runs fully in the browser).

## Run (native Node, recommended for frontend work)
    corepack enable
    pnpm install
    pnpm dev            # downloads the pose model + copies the WASM on first run
Open http://localhost:5173 and press "Start camera". Run only the backend in Docker:
`docker compose -f infra/docker-compose.yml --env-file .env up --build db redis api`

## Commands
| Command | What it does |
|---|---|
| `pnpm dev` | Vite dev server (runs `scripts/setup-assets.mjs` first) |
| `pnpm test` | Unit tests (Vitest, pure logic, no browser needed) |
| `pnpm typecheck` / `pnpm lint` | tsc strict / ESLint |
| `pnpm build` | Strict asset check, type check, production bundle |

## Pipeline (`src/features/tryon/engine`)
camera-manager -> pose-tracker (worker, main-thread fallback) -> pose-quality gate ->
smoothing (One Euro) -> skeleton-driver (scene space) -> garment-fitting -> renderer (Three.js).
`frame-pipeline.ts` wires it together: one detection in flight, extra frames dropped.
All tunables: `engine/config.ts`.

## Status
Done: camera, pose, smoothing, quality gating, skeleton, placeholder torso fit, debug skeleton, metrics.
Not done (stubs): garment-loader, material-manager, occlusion, segmentation, calibration, compositor.

## Known gaps
- Renderer and the worker path are not unit-tested (need a real browser). Verify manually, then add Playwright e2e.
- Yaw sign and the `maxYawRad` clamp must be checked visually with a real person turning left/right.
- Model + WASM are self-hosted (`public/mediapipe`, `public/models`) and git-ignored; CI/deploy runs `pnpm build`, which downloads them.
