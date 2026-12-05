// Copies the MediaPipe WASM runtime next to the app and downloads the pose model.
// Self-hosting both keeps camera-related traffic on our own origin (NFR-03 / privacy).
//   node scripts/setup-assets.mjs            -> warn when the model cannot be downloaded
//   node scripts/setup-assets.mjs --strict   -> fail instead (used by `pnpm build`)
import { access, cp, mkdir, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const strict = process.argv.includes("--strict");
const root = new URL("../", import.meta.url);
const wasmSrc = new URL("node_modules/@mediapipe/tasks-vision/wasm/", root);
const wasmDst = new URL("public/mediapipe/wasm/", root);
const MODEL_NAME = "pose_landmarker_lite.task";
const modelDst = new URL(`public/models/${MODEL_NAME}`, root);
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/" +
  MODEL_NAME;

const exists = (url) => access(url).then(() => true, () => false);

function problem(message) {
  console.error(`[assets] ${message}`);
  if (strict) process.exit(1);
}

async function copyWasm() {
  if (!(await exists(wasmSrc))) {
    return problem("MediaPipe WASM not found. Run `pnpm install` first.");
  }
  await mkdir(wasmDst, { recursive: true });
  await cp(fileURLToPath(wasmSrc), fileURLToPath(wasmDst), { recursive: true });
  console.log("[assets] MediaPipe WASM copied to public/mediapipe/wasm");
}

async function fetchModel() {
  if (await exists(modelDst)) return;
  await mkdir(new URL("public/models/", root), { recursive: true });
  try {
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length < 1_000_000) throw new Error("download is suspiciously small");
    const tmp = new URL(`${modelDst.href}.part`);
    await writeFile(tmp, bytes);
    await rename(tmp, modelDst); // never leave a half-written model behind
    console.log(`[assets] Downloaded ${MODEL_NAME} (${(bytes.length / 1e6).toFixed(1)} MB)`);
  } catch (err) {
    problem(
      `Could not download ${MODEL_NAME} (${err.message}). ` +
        `Download it manually from ${MODEL_URL} into apps/web/public/models/`,
    );
  }
}

await copyWasm();
await fetchModel();
