import { ENGINE_CONFIG } from "./config";
import type { Landmark, PoseFrame } from "./types";

export interface OneEuroConfig {
  minCutoff: number;
  beta: number;
  dCutoff: number;
}

function smoothingFactor(cutoffHz: number, dtSec: number): number {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / dtSec);
}

/** One Euro filter (Casiez et al., CHI 2012): low jitter at rest, low lag in motion. */
export class OneEuroFilter {
  private x: number | null = null;
  private dx = 0;
  private tPrev = 0;

  constructor(private readonly cfg: OneEuroConfig) {}

  filter(value: number, tSec: number): number {
    if (this.x === null) {
      this.x = value;
      this.tPrev = tSec;
      return value;
    }
    const dt = tSec - this.tPrev;
    if (!(dt > 0)) return this.x; // duplicate/out-of-order timestamp: keep last output
    this.tPrev = tSec;

    const aD = smoothingFactor(this.cfg.dCutoff, dt);
    this.dx = aD * ((value - this.x) / dt) + (1 - aD) * this.dx;

    const cutoff = this.cfg.minCutoff + this.cfg.beta * Math.abs(this.dx);
    const a = smoothingFactor(cutoff, dt);
    this.x = a * value + (1 - a) * this.x;
    return this.x;
  }
}

class LandmarkFilter {
  private readonly fx: OneEuroFilter;
  private readonly fy: OneEuroFilter;
  private readonly fz: OneEuroFilter;

  constructor(cfg: OneEuroConfig) {
    this.fx = new OneEuroFilter(cfg);
    this.fy = new OneEuroFilter(cfg);
    this.fz = new OneEuroFilter(cfg);
  }

  filter(l: Landmark, tSec: number): Landmark {
    return {
      x: this.fx.filter(l.x, tSec),
      y: this.fy.filter(l.y, tSec),
      z: this.fz.filter(l.z, tSec),
      visibility: l.visibility,
    };
  }
}

export class LandmarkSmoother {
  private image: LandmarkFilter[] = [];
  private world: LandmarkFilter[] = [];

  constructor(private readonly cfg: OneEuroConfig = ENGINE_CONFIG.smoothing) {}

  smooth(frame: PoseFrame): PoseFrame {
    const t = frame.timestampMs / 1000;
    return {
      timestampMs: frame.timestampMs,
      landmarks: this.run(this.image, frame.landmarks, t),
      worldLandmarks: this.run(this.world, frame.worldLandmarks, t),
    };
  }

  /** Forget history, e.g. after the person left the frame. */
  reset(): void {
    this.image = [];
    this.world = [];
  }

  private run(filters: LandmarkFilter[], input: Landmark[], t: number): Landmark[] {
    return input.map((l, i) => {
      const f = filters[i] ?? (filters[i] = new LandmarkFilter(this.cfg));
      return f.filter(l, t);
    });
  }
}
