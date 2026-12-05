import type { PoseAssets, PoseDelegate } from "../../features/tryon/engine/types";

/** Resolves a public asset to an absolute URL (workers cannot resolve relative paths against the page). */
export function resolveAssetUrl(path: string): string {
  const base = import.meta.env.BASE_URL;
  return new URL(`${base}${path}`.replace(/\/{2,}/g, "/"), globalThis.location.href).href;
}

function queryParam(name: string): string | null {
  const search = globalThis.location?.search ?? "";
  return new URLSearchParams(search).get(name)?.toLowerCase() ?? null;
}

/**
 * Diagnosis switches (no rebuild needed):
 *   ?worker=off     force main-thread inference
 *   ?delegate=cpu   force the CPU delegate   (?delegate=gpu forces GPU)
 * VITE_POSE_USE_WORKER=false also disables the worker.
 */
export function isWorkerEnabled(): boolean {
  if (queryParam("worker") === "off") return false;
  return import.meta.env.VITE_POSE_USE_WORKER !== "false";
}

export function getPoseDelegate(): PoseDelegate | undefined {
  const value = queryParam("delegate");
  return value === "cpu" ? "CPU" : value === "gpu" ? "GPU" : undefined;
}

export function getPoseAssets(): PoseAssets {
  const delegate = getPoseDelegate();
  return {
    wasmBaseUrl: resolveAssetUrl("mediapipe/wasm"),
    modelUrl: resolveAssetUrl("models/pose_landmarker_lite.task"),
    ...(delegate ? { delegate } : {}),
  };
}
