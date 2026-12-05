import { ENGINE_CONFIG } from "./config";
import { MediaPipePoseDetector } from "./pose-detector";
import type {
  PoseAssets,
  PoseBackendKind,
  PoseDelegate,
  PoseDiagnostics,
  PoseFrame,
  WorkerRequest,
  WorkerResponse,
} from "./types";

export interface PoseBackend {
  readonly kind: PoseBackendKind;
  readonly delegate: PoseDelegate | null;
  init(): Promise<void>;
  detect(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null>;
  dispose(): void;
}

/** Inference on the main thread. Simple and robust; costs some main-thread time per frame. */
export class MainThreadBackend implements PoseBackend {
  readonly kind = "main" as const;
  private readonly detector: MediaPipePoseDetector;

  constructor(assets: PoseAssets) {
    this.detector = new MediaPipePoseDetector(assets);
  }

  get delegate(): PoseDelegate | null {
    return this.detector.delegate;
  }

  init(): Promise<void> {
    return this.detector.init();
  }

  detect(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null> {
    return Promise.resolve(this.detector.detect(video, timestampMs));
  }

  dispose(): void {
    this.detector.dispose();
  }
}

interface Pending {
  resolve: (frame: PoseFrame | null) => void;
  reject: (err: Error) => void;
}

/** Inference in a dedicated worker, so the UI thread stays free for rendering. */
export class WorkerBackend implements PoseBackend {
  readonly kind = "worker" as const;
  delegate: PoseDelegate | null = null;
  private worker: Worker | null = null;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;

  constructor(
    private readonly assets: PoseAssets,
    private readonly initTimeoutMs: number,
    private readonly createWorker: () => Worker = () =>
      new Worker(new URL("../workers/pose.worker.ts", import.meta.url), { type: "module" }),
  ) {}

  init(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const worker = this.createWorker();
      this.worker = worker;
      const timer = setTimeout(
        () => reject(new Error(`Pose worker did not start within ${this.initTimeoutMs} ms`)),
        this.initTimeoutMs,
      );
      const fail = (err: Error) => {
        clearTimeout(timer);
        this.rejectAll(err);
        reject(err);
      };
      worker.onerror = (e) => fail(new Error(e.message || "Pose worker crashed"));
      worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const msg = e.data;
        if (msg.type === "ready") {
          clearTimeout(timer);
          this.delegate = msg.delegate;
          worker.onmessage = (ev: MessageEvent<WorkerResponse>) => this.onMessage(ev.data);
          worker.onerror = (ev) => this.rejectAll(new Error(ev.message || "Pose worker crashed"));
          resolve();
        } else if (msg.type === "error") {
          fail(new Error(msg.message));
        }
      };
      const request: WorkerRequest = { type: "init", assets: this.assets };
      worker.postMessage(request);
    });
  }

  async detect(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null> {
    const worker = this.worker;
    if (!worker) throw new Error("Pose worker is not running");
    const bitmap = await createImageBitmap(video);
    const id = this.nextId++;
    return new Promise<PoseFrame | null>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      const request: WorkerRequest = { type: "detect", id, bitmap, timestampMs };
      worker.postMessage(request, [bitmap]);
    });
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.rejectAll(new Error("Pose worker disposed"));
  }

  private onMessage(msg: WorkerResponse): void {
    if (msg.type === "result") {
      this.pending.get(msg.id)?.resolve(msg.frame);
      this.pending.delete(msg.id);
    } else if (msg.type === "error" && msg.id !== undefined) {
      this.pending.get(msg.id)?.reject(new Error(msg.message));
      this.pending.delete(msg.id);
    }
  }

  private rejectAll(err: Error): void {
    for (const p of this.pending.values()) p.reject(err);
    this.pending.clear();
  }
}

export interface PoseTrackerOptions {
  assets: PoseAssets;
  preferWorker?: boolean;
  workerInitTimeoutMs?: number;
  /** Injection points for tests. */
  factories?: { worker: () => PoseBackend; main: () => PoseBackend };
}

/**
 * Picks the inference backend: worker first, main thread if the worker cannot start.
 * (MediaPipe's loader is not guaranteed to work in every module-worker setup, so we never hard-fail on it.)
 */
export class PoseTracker {
  private backend: PoseBackend | null = null;
  private disposed = false;
  private readonly factories: { worker: () => PoseBackend; main: () => PoseBackend };
  fallbackReason: string | null = null;

  constructor(private readonly opts: PoseTrackerOptions) {
    const timeout = opts.workerInitTimeoutMs ?? ENGINE_CONFIG.tracker.workerInitTimeoutMs;
    this.factories = opts.factories ?? {
      worker: () => new WorkerBackend(opts.assets, timeout),
      main: () => new MainThreadBackend(opts.assets),
    };
  }

  get mode(): PoseBackendKind | null {
    return this.backend?.kind ?? null;
  }

  get diagnostics(): PoseDiagnostics | null {
    if (!this.backend) return null;
    return {
      mode: this.backend.kind,
      delegate: this.backend.delegate,
      fallbackReason: this.fallbackReason,
    };
  }

  async init(): Promise<PoseBackendKind> {
    if (this.opts.preferWorker ?? true) {
      const candidate = this.factories.worker();
      try {
        await candidate.init();
        return this.adopt(candidate);
      } catch (err) {
        candidate.dispose();
        this.fallbackReason = err instanceof Error ? err.message : String(err);
        console.warn("[pose] worker backend failed, using main thread:", this.fallbackReason);
      }
    }
    const main = this.factories.main();
    try {
      await main.init();
    } catch (err) {
      main.dispose();
      throw err;
    }
    return this.adopt(main);
  }

  async detect(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null> {
    if (!this.backend) throw new Error("PoseTracker.init() has not completed");
    return this.backend.detect(video, timestampMs);
  }

  dispose(): void {
    this.disposed = true;
    this.backend?.dispose();
    this.backend = null;
  }

  private adopt(backend: PoseBackend): PoseBackendKind {
    if (this.disposed) {
      backend.dispose();
      throw new Error("PoseTracker was disposed during init");
    }
    this.backend = backend;
    return backend.kind;
  }
}
