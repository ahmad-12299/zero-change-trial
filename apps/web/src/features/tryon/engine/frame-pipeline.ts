import { ENGINE_CONFIG } from "./config";
import { createMonotonicClock, mirrorPoseFrame } from "./pose-frame";
import { assessPoseQuality } from "./pose-quality";
import type { PerfMetrics } from "./perf-metrics";
import { driveSkeleton } from "./skeleton-driver";
import type { LandmarkSmoother } from "./smoothing";
import type {
  EngineMetrics,
  PoseFrame,
  PoseQualityStatus,
  SceneSize,
  SkeletonState,
} from "./types";

export interface PoseSource {
  detect(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null>;
}

export interface FrameRenderer {
  setSceneSize(size: SceneSize): void;
  render(skeleton: SkeletonState | null, opts: { debug: boolean }): void;
}

export type PipelineVideo = Pick<
  HTMLVideoElement,
  "videoWidth" | "videoHeight" | "readyState" | "currentTime"
>;

export interface FrameScheduler {
  request(callback: () => void): void;
  cancel(): void;
}

export interface PipelineUpdate {
  quality: PoseQualityStatus;
  metrics: EngineMetrics;
}

export interface PipelineDeps {
  video: PipelineVideo;
  source: PoseSource;
  renderer: FrameRenderer;
  smoother: Pick<LandmarkSmoother, "smooth" | "reset">;
  metrics: PerfMetrics;
  scheduler: FrameScheduler;
  /** Mirror landmarks so they match the CSS-mirrored selfie video. */
  mirror: boolean;
  isDebug: () => boolean;
  onUpdate: (update: PipelineUpdate) => void;
  onError: (error: Error) => void;
  now?: () => number;
}

/** Uses requestVideoFrameCallback (one callback per new camera frame) with rAF as a fallback. */
export function createVideoScheduler(video: HTMLVideoElement): FrameScheduler {
  let handle: number | null = null;
  let useVfc = typeof video.requestVideoFrameCallback === "function";
  return {
    request(callback) {
      handle = useVfc
        ? video.requestVideoFrameCallback(() => callback())
        : requestAnimationFrame(() => callback());
    },
    cancel() {
      if (handle === null) return;
      if (useVfc) video.cancelVideoFrameCallback(handle);
      else cancelAnimationFrame(handle);
      handle = null;
      useVfc = typeof video.requestVideoFrameCallback === "function";
    },
  };
}

/**
 * camera frame -> pose -> quality gate -> smoothing -> skeleton -> render.
 * Only one detection is ever in flight: frames arriving meanwhile are dropped, so latency never builds up.
 */
export class FramePipeline {
  private running = false;
  private busy = false;
  private lastVideoTime = -1;
  private lastGoodAt = Number.NEGATIVE_INFINITY;
  private lastEmitAt = Number.NEGATIVE_INFINITY;
  private lastQuality: PoseQualityStatus | null = null;
  private sceneSize: SceneSize = { width: 0, height: 0 };
  private readonly clock = createMonotonicClock();
  private readonly now: () => number;

  constructor(private readonly d: PipelineDeps) {
    this.now = d.now ?? (() => performance.now());
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.schedule();
  }

  stop(): void {
    this.running = false;
    this.d.scheduler.cancel();
  }

  private schedule(): void {
    this.d.scheduler.request(() => {
      if (!this.running) return;
      void this.processFrame();
      this.schedule();
    });
  }

  /** Public for tests. Processes the current video frame. */
  async processFrame(): Promise<void> {
    const { video, metrics } = this.d;
    if (video.readyState < 2 || video.videoWidth === 0 || video.currentTime === this.lastVideoTime) return;
    if (this.busy) {
      metrics.recordDropped();
      return;
    }
    this.busy = true;
    this.lastVideoTime = video.currentTime;
    try {
      this.syncSceneSize(video);
      const t0 = this.now();
      const raw = await this.d.source.detect(video as HTMLVideoElement, this.clock(t0));
      const t1 = this.now();
      metrics.recordDetect(t1 - t0);
      if (!this.running) return;

      const frame = raw && this.d.mirror ? mirrorPoseFrame(raw) : raw;
      const quality = assessPoseQuality(frame);
      let skeleton: SkeletonState | null = null;
      if (quality === "ok" && frame) {
        skeleton = driveSkeleton(this.d.smoother.smooth(frame), this.sceneSize);
        this.lastGoodAt = t1;
      } else if (t1 - this.lastGoodAt > ENGINE_CONFIG.trackingLossResetMs) {
        this.d.smoother.reset();
      }

      const r0 = this.now();
      this.d.renderer.render(skeleton, { debug: this.d.isDebug() });
      metrics.recordRender(this.now() - r0);
      metrics.recordFrame();
      this.emit(quality, r0);
    } catch (err) {
      this.stop();
      this.d.onError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      this.busy = false;
    }
  }

  private syncSceneSize(video: PipelineVideo): void {
    if (video.videoWidth === this.sceneSize.width && video.videoHeight === this.sceneSize.height) return;
    this.sceneSize = { width: video.videoWidth, height: video.videoHeight };
    this.d.renderer.setSceneSize(this.sceneSize);
  }

  private emit(quality: PoseQualityStatus, at: number): void {
    const changed = quality !== this.lastQuality;
    if (!changed && at - this.lastEmitAt < ENGINE_CONFIG.pipeline.uiEmitIntervalMs) return;
    this.lastQuality = quality;
    this.lastEmitAt = at;
    this.d.onUpdate({ quality, metrics: this.d.metrics.snapshot() });
  }
}
