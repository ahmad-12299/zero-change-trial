import type { PoseLandmarker } from "@mediapipe/tasks-vision";

import { toPoseFrame } from "./pose-frame";
import type { PoseAssets, PoseDelegate, PoseFrame } from "./types";

export type DetectSource = Parameters<PoseLandmarker["detectForVideo"]>[0];

/**
 * Thin wrapper around MediaPipe PoseLandmarker. Runs identically on the main thread or inside
 * pose.worker.ts. Everything stays local: wasm + model are served from our own origin.
 */
export class MediaPipePoseDetector {
  private landmarker: PoseLandmarker | null = null;
  delegate: PoseDelegate | null = null;

  constructor(private readonly assets: PoseAssets) {}

  async init(): Promise<void> {
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(this.assets.wasmBaseUrl);
    const create = (delegate: PoseDelegate) =>
      PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: this.assets.modelUrl, delegate },
        runningMode: "VIDEO",
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    // CPU first: measured on an Intel Pentium it ran 2.6x faster than the browser GPU delegate
    // (87 ms vs 230 ms), and the lite model is fast enough on any modern CPU. GPU is the fallback.
    const order: PoseDelegate[] = this.assets.delegate ? [this.assets.delegate] : ["CPU", "GPU"];
    let lastError: unknown;
    for (const delegate of order) {
      try {
        this.landmarker = await create(delegate);
        this.delegate = delegate;
        return;
      } catch (err) {
        lastError = err;
        console.warn(`[pose] ${delegate} delegate unavailable`, err);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Pose model could not be created");
  }

  detect(source: DetectSource, timestampMs: number): PoseFrame | null {
    if (!this.landmarker) throw new Error("Pose detector is not initialised");
    const result = this.landmarker.detectForVideo(source, timestampMs);
    return toPoseFrame(timestampMs, result.landmarks[0], result.worldLandmarks[0]);
  }

  dispose(): void {
    this.landmarker?.close();
    this.landmarker = null;
  }
}
