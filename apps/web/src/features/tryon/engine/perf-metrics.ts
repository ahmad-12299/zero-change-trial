import type { EngineMetrics } from "./types";

const EMA_ALPHA = 0.2;

export class PerfMetrics {
  private stamps: number[] = [];
  private detectMs = 0;
  private renderMs = 0;
  private dropped = 0;

  constructor(
    private readonly windowMs = 1000,
    private readonly now: () => number = () => performance.now(),
  ) {}

  recordFrame(): void {
    this.stamps.push(this.now());
    this.prune();
  }

  recordDetect(ms: number): void {
    this.detectMs = this.detectMs === 0 ? ms : EMA_ALPHA * ms + (1 - EMA_ALPHA) * this.detectMs;
  }

  recordRender(ms: number): void {
    this.renderMs = this.renderMs === 0 ? ms : EMA_ALPHA * ms + (1 - EMA_ALPHA) * this.renderMs;
  }

  recordDropped(): void {
    this.dropped += 1;
  }

  snapshot(): EngineMetrics {
    this.prune();
    const first = this.stamps[0];
    const last = this.stamps[this.stamps.length - 1];
    const fps =
      first !== undefined && last !== undefined && last > first
        ? ((this.stamps.length - 1) * 1000) / (last - first)
        : 0;
    return {
      fps,
      detectMs: this.detectMs,
      renderMs: this.renderMs,
      droppedFrames: this.dropped,
    };
  }

  private prune(): void {
    const cutoff = this.now() - this.windowMs;
    while (this.stamps.length > 0 && (this.stamps[0] ?? Infinity) < cutoff) this.stamps.shift();
  }
}
