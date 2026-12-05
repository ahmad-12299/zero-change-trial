import { MediaPipePoseDetector } from "../engine/pose-detector";
import type { WorkerRequest, WorkerResponse } from "../engine/types";

// The DOM lib types `self` as Window, so describe the tiny worker surface we actually use.
interface WorkerScope {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
}
const scope = self as unknown as WorkerScope;

let detector: MediaPipePoseDetector | null = null;

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

scope.onmessage = async (event) => {
  const msg = event.data;
  if (msg.type === "init") {
    try {
      detector = new MediaPipePoseDetector(msg.assets);
      await detector.init();
      scope.postMessage({ type: "ready", delegate: detector.delegate ?? "CPU" });
    } catch (err) {
      scope.postMessage({ type: "error", message: messageOf(err) });
    }
    return;
  }

  // type === "detect"
  try {
    if (!detector) throw new Error("Worker received a frame before init");
    const frame = detector.detect(msg.bitmap, msg.timestampMs);
    scope.postMessage({ type: "result", id: msg.id, frame });
  } catch (err) {
    scope.postMessage({ type: "error", id: msg.id, message: messageOf(err) });
  } finally {
    msg.bitmap.close(); // always release the GPU-backed frame
  }
};
